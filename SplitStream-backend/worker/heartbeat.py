import os
import time
import threading
import datetime
import psutil
from typing import Optional
from pymongo.database import Database

class WorkerHeartbeat:
    def __init__(
        self,
        db: Database,
        worker_id: str,
        host: str,
        pid: int,
        model_version: str,
        managed: bool = True,
        interval_seconds: float = 5.0
    ):
        self.db = db
        self.worker_id = worker_id
        self.host = host
        self.pid = pid
        self.model_version = model_version
        self.managed = managed
        self.interval_seconds = interval_seconds
        self.status = "idle"
        self.ready_for: Optional[str] = None
        self.current_jobs = 0
        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._process = psutil.Process(pid)

    def register(self):
        now = datetime.datetime.now(datetime.timezone.utc)
        self.db.workers.update_one(
            {"_id": self.worker_id},
            {
                "$set": {
                    "host": self.host,
                    "pid": self.pid,
                    "managed": self.managed,
                    "status": self.status,
                    "modelVersion": self.model_version,
                    "readyFor": self.ready_for,
                    "currentJobs": self.current_jobs,
                    "cpuPct": 0.0,
                    "ramMB": round(self._process.memory_info().rss / (1024 * 1024), 2),
                    "startedAt": now,
                    "lastSeenAt": now
                }
            },
            upsert=True
        )

    def deregister(self):
        try:
            self.db.workers.delete_one({"_id": self.worker_id})
        except Exception:
            pass

    def start(self):
        self.register()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def stop(self):
        self._stop_event.set()
        if self._thread:
            self._thread.join(timeout=2.0)
        self.deregister()

    def _run(self):
        while not self._stop_event.is_set():
            try:
                now = datetime.datetime.now(datetime.timezone.utc)
                cpu_pct = psutil.cpu_percent(interval=None)
                ram_mb = round(self._process.memory_info().rss / (1024 * 1024), 2)
                update_fields = {
                    "status": self.status,
                    "modelVersion": self.model_version,
                    "currentJobs": self.current_jobs,
                    "cpuPct": cpu_pct,
                    "ramMB": ram_mb,
                    "lastSeenAt": now
                }
                if self.ready_for is not None:
                    update_fields["readyFor"] = self.ready_for

                self.db.workers.update_one(
                    {"_id": self.worker_id},
                    {"$set": update_fields}
                )
            except Exception:
                pass
            time.sleep(self.interval_seconds)
