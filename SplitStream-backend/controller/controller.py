import os
import sys
import time
import json
import logging
import datetime
import subprocess
import requests
import psutil
import pika
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/splitstream")
RABBIT_URL = os.getenv("RABBIT_URL", "amqp://guest:guest@localhost:5672")
RABBIT_MGMT_URL = os.getenv("RABBIT_MGMT_URL", "http://localhost:15672")
RABBIT_MGMT_USER = os.getenv("RABBIT_MGMT_USER", "guest")
RABBIT_MGMT_PASS = os.getenv("RABBIT_MGMT_PASS", "guest")

WORKER_MIN = int(os.getenv("WORKER_MIN", "1"))
WORKER_MAX = int(os.getenv("WORKER_MAX", "4"))
WORKER_HARD_CAP = int(os.getenv("WORKER_HARD_CAP", "6"))
SCALE_UP_QUEUE_THRESHOLD = int(os.getenv("SCALE_UP_QUEUE_THRESHOLD", "20"))
SCALE_COOLDOWN_SECONDS = int(os.getenv("SCALE_COOLDOWN_SECONDS", "60"))
LAUNCHER = os.getenv("LAUNCHER", "subprocess")

logging.basicConfig(
    level=logging.INFO,
    format='{"time":"%(asctime)s","level":"%(levelname)s","name":"%(name)s","message":"%(message)s"}'
)
logger = logging.getLogger("controller")

class ScalingController:
    def __init__(self):
        self.client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
        self.db = self.client.get_default_database()
        self.cooldown_until = datetime.datetime.now(datetime.timezone.utc)
        self.queue_empty_since = None
        self.managed_processes = {}  # pid -> popen
        self.init_config()

    def init_config(self):
        self.db.scaling_config.update_one(
            {"_id": "scaling"},
            {
                "$setOnInsert": {
                    "min": WORKER_MIN,
                    "max": WORKER_MAX,
                    "scaleUpQueueThreshold": SCALE_UP_QUEUE_THRESHOLD,
                    "cooldownSeconds": SCALE_COOLDOWN_SECONDS,
                    "updatedAt": datetime.datetime.now(datetime.timezone.utc)
                }
            },
            upsert=True
        )

    def get_config(self):
        doc = self.db.scaling_config.find_one({"_id": "scaling"})
        if not doc:
            return {
                "min": WORKER_MIN,
                "max": WORKER_MAX,
                "scaleUpQueueThreshold": SCALE_UP_QUEUE_THRESHOLD,
                "cooldownSeconds": SCALE_COOLDOWN_SECONDS
            }
        return {
            "min": int(doc.get("min", WORKER_MIN)),
            "max": int(doc.get("max", WORKER_MAX)),
            "scaleUpQueueThreshold": int(doc.get("scaleUpQueueThreshold", SCALE_UP_QUEUE_THRESHOLD)),
            "cooldownSeconds": int(doc.get("cooldownSeconds", SCALE_COOLDOWN_SECONDS))
        }

    def emit_event(self, event_type: str, details: dict, level: str = "info"):
        try:
            self.db.events.insert_one({
                "type": event_type,
                "at": datetime.datetime.now(datetime.timezone.utc),
                "level": level,
                "actor": "system",
                "details": details
            })
        except Exception as e:
            logger.warning("Failed to emit event %s: %s", event_type, e)

    def get_queue_metrics(self):
        url = f"{RABBIT_MGMT_URL.rstrip('/')}/api/queues/%2F/jobs.check"
        try:
            resp = requests.get(url, auth=(RABBIT_MGMT_USER, RABBIT_MGMT_PASS), timeout=3.0)
            if resp.status_code == 200:
                data = resp.json()
                return {
                    "ready": data.get("messages_ready", 0),
                    "unack": data.get("messages_unacknowledged", 0),
                    "consumers": data.get("consumers", 0)
                }
            elif resp.status_code == 404:
                return {"ready": 0, "unack": 0, "consumers": 0}
        except Exception as e:
            logger.warning("Could not reach RabbitMQ management API: %s", e)
        return None

    def get_live_workers(self):
        threshold = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(seconds=15)
        workers = list(self.db.workers.find({"lastSeenAt": {"$gte": threshold}}))
        return workers

    def is_memory_ok(self, live_workers):
        free_ram_mb = psutil.virtual_memory().available / (1024 * 1024)
        avg_worker_ram = 150.0
        if live_workers:
            rams = [w.get("ramMB", 150.0) for w in live_workers if w.get("ramMB")]
            if rams:
                avg_worker_ram = sum(rams) / len(rams)
        needed = (avg_worker_ram * 1.5) + 500.0
        return free_ram_mb >= needed

    def launch_worker(self):
        if LAUNCHER == "subprocess":
            worker_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "worker"))
            env = os.environ.copy()
            proc = subprocess.Popen([sys.executable, "-m", "worker.worker"], cwd=os.path.join(worker_dir, ".."), env=env)
            self.managed_processes[proc.pid] = proc
            logger.info("Launched worker subprocess PID %d", proc.pid)
            return True
        elif LAUNCHER == "docker":
            subprocess.Popen(["docker", "compose", "up", "-d", "--scale", f"worker={len(self.managed_processes) + 1}"])
            return True
        else:
            logger.info("External launcher mode: please start a worker manually.")
            return False

    def stop_worker(self, worker_id: str):
        try:
            params = pika.URLParameters(RABBIT_URL)
            conn = pika.BlockingConnection(params)
            ch = conn.channel()
            queue_name = f"worker.{worker_id}.control"
            ch.basic_publish(
                exchange="",
                routing_key=queue_name,
                body=json.dumps({"cmd": "stop_when_idle"}),
                properties=pika.BasicProperties(content_type="application/json")
            )
            conn.close()
            logger.info("Sent stop_when_idle command to worker %s", worker_id)
            return True
        except Exception as e:
            logger.error("Failed to send stop command to %s: %s", worker_id, e)
            return False

    def tick(self):
        now = datetime.datetime.now(datetime.timezone.utc)
        cfg = self.get_config()
        hard_max = min(cfg["max"], WORKER_HARD_CAP)
        min_workers = cfg["min"]
        threshold = cfg["scaleUpQueueThreshold"]
        cooldown_sec = cfg["cooldownSeconds"]

        q_metrics = self.get_queue_metrics()
        if q_metrics is None:
            return

        waiting = q_metrics["ready"]
        live_workers = self.get_live_workers()
        count = len(live_workers)

        # Track queue empty duration
        if waiting == 0:
            if self.queue_empty_since is None:
                self.queue_empty_since = now
        else:
            self.queue_empty_since = None

        # Check deploy in progress
        system_doc = self.db.system.find_one({"_id": "system"})
        deploy_active = system_doc and system_doc.get("deploy", {}).get("state") in ("draining", "switching")

        # Update controller state in DB
        self.db.scaling_config.update_one(
            {"_id": "controller"},
            {
                "$set": {
                    "current": count,
                    "cooldownUntil": self.cooldown_until,
                    "updatedAt": now
                }
            },
            upsert=True
        )

        if now < self.cooldown_until:
            return

        # 1. Recovery if count < min
        if count < min_workers:
            needed = min_workers - count
            logger.info("Worker count (%d) below minimum (%d). Starting %d worker(s).", count, min_workers, needed)
            for _ in range(needed):
                self.launch_worker()
            self.cooldown_until = now + datetime.timedelta(seconds=15)
            self.emit_event("scale_up", {"countBefore": count, "countAfter": count + needed, "reason": "below_min"})
            return

        # 2. Scale Up
        if waiting > threshold:
            if count >= hard_max:
                self.emit_event("scale_blocked_cap", {"count": count, "hardMax": hard_max, "waiting": waiting}, level="warn")
                return
            if not self.is_memory_ok(live_workers):
                self.emit_event("scale_blocked_memory", {"count": count, "waiting": waiting}, level="warn")
                return

            logger.info("Queue waiting (%d) exceeds threshold (%d). Scaling up 1 worker.", waiting, threshold)
            if self.launch_worker():
                self.cooldown_until = now + datetime.timedelta(seconds=cooldown_sec)
                self.emit_event("scale_up", {"countBefore": count, "countAfter": count + 1, "waiting": waiting, "reason": "queue_threshold"})
            return

        # 3. Scale Down
        if (
            not deploy_active and
            waiting == 0 and
            count > min_workers and
            self.queue_empty_since and
            (now - self.queue_empty_since).total_seconds() >= cooldown_sec
        ):
            # Find an idle managed worker with the shortest uptime
            idle_managed = [
                w for w in live_workers
                if w.get("managed", True) and w.get("status") == "idle" and w.get("currentJobs", 0) == 0
            ]
            if idle_managed:
                # Sort by startedAt descending (shortest uptime first)
                idle_managed.sort(key=lambda w: w.get("startedAt", datetime.datetime.min), reverse=True)
                victim = idle_managed[0]
                victim_id = victim["_id"]
                logger.info("Queue empty for cooldown period. Scaling down idle worker %s.", victim_id)
                if self.stop_worker(victim_id):
                    self.cooldown_until = now + datetime.timedelta(seconds=cooldown_sec)
                    self.emit_event("scale_down", {"countBefore": count, "countAfter": count - 1, "workerId": victim_id})

    def run(self):
        logger.info("Scaling Controller started. (Min: %d, Max: %d, Hard Cap: %d)", WORKER_MIN, WORKER_MAX, WORKER_HARD_CAP)
        self.emit_event("controller_started", {"min": WORKER_MIN, "max": WORKER_MAX, "hardCap": WORKER_HARD_CAP})
        while True:
            try:
                self.tick()
            except Exception as e:
                logger.error("Error in scaling controller tick: %s", e)
            time.sleep(5.0)

if __name__ == "__main__":
    controller = ScalingController()
    controller.run()
