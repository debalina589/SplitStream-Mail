import os
import sys
import time
import uuid
import signal
import json
import logging
import threading
import pika
from pymongo import MongoClient

from . import config
from .heartbeat import WorkerHeartbeat
from .predictor_api import load_predictor
from .control import ControlHandler
from .consumer import process_message

logging.basicConfig(
    level=logging.INFO,
    format='{"time":"%(asctime)s","level":"%(levelname)s","name":"%(name)s","message":"%(message)s"}'
)
logger = logging.getLogger("worker")

def declare_topology(channel: pika.channel.Channel):
    # 1. Main exchange
    channel.exchange_declare(exchange="jobs.exchange", exchange_type="direct", durable=True)

    # 2. Main check queue
    channel.queue_declare(queue="jobs.check", durable=True)
    channel.queue_bind(queue="jobs.check", exchange="jobs.exchange", routing_key="check")

    # 3. Retry queue with 30s TTL, dead-lettering back to jobs.exchange key check
    retry_args = {
        "x-message-ttl": 30000,
        "x-dead-letter-exchange": "jobs.exchange",
        "x-dead-letter-routing-key": "check"
    }
    channel.queue_declare(queue="jobs.retry", durable=True, arguments=retry_args)

    # 4. Dead letter queue
    channel.queue_declare(queue="jobs.dead", durable=True)

    # 5. Model control fanout exchange
    channel.exchange_declare(exchange="model.control", exchange_type="fanout", durable=False)

    # 6. Training queue
    channel.queue_declare(queue="training.queue", durable=True)

class WorkerState:
    def __init__(self, worker_id: str, max_attempts: int, lease_seconds: int):
        self.worker_id = worker_id
        self.max_attempts = max_attempts
        self.lease_seconds = lease_seconds
        self.predictor = None
        self.prepared_predictor = None
        self.heartbeat = None
        self.should_stop_when_idle = False
        self.is_running = True
        self.connection = None
        self.channel = None
        self.consumer_tag = None

    def stop(self):
        self.is_running = False
        if self.heartbeat:
            self.heartbeat.status = "stopping"
            self.heartbeat.stop()
        if self.channel and self.channel.is_open:
            try:
                if self.consumer_tag:
                    self.channel.basic_cancel(self.consumer_tag)
                self.channel.close()
            except Exception:
                pass
        if self.connection and self.connection.is_open:
            try:
                self.connection.close()
            except Exception:
                pass

def main():
    short_id = str(uuid.uuid4())[:8]
    worker_id = f"{config.HOSTNAME}-{config.PID}-{short_id}"
    logger.info("Initializing worker %s", worker_id)

    # Connect MongoDB
    mongo_client = MongoClient(config.MONGO_URI, serverSelectionTimeoutMS=5000)
    db = mongo_client.get_default_database()

    # Read active model version from system document
    system_doc = db.system.find_one({"_id": "system"})
    active_version = system_doc.get("activeModel", "stub-1") if system_doc else "stub-1"

    # Load initial predictor
    predictor = load_predictor(config.PREDICTOR, config.MODEL_DIR, active_version)
    logger.info("Loaded predictor %s (version=%s)", config.PREDICTOR, predictor.version)

    state = WorkerState(worker_id, config.MAX_ATTEMPTS, config.JOB_LEASE_SECONDS)
    state.predictor = predictor

    # Connect RabbitMQ
    parameters = pika.URLParameters(config.RABBIT_URL)
    connection = pika.BlockingConnection(parameters)
    channel = connection.channel()
    declare_topology(channel)
    channel.basic_qos(prefetch_count=1)

    state.connection = connection
    state.channel = channel

    # Setup heartbeat
    heartbeat = WorkerHeartbeat(
        db=db,
        worker_id=worker_id,
        host=config.HOSTNAME,
        pid=config.PID,
        model_version=predictor.version,
        managed=True
    )
    state.heartbeat = heartbeat
    heartbeat.start()

    # Control callbacks
    def on_prepare(version: str):
        try:
            logger.info("Preparing model version %s", version)
            prep_pred = load_predictor(config.PREDICTOR, config.MODEL_DIR, version)
            state.prepared_predictor = prep_pred
            heartbeat.ready_for = version
            logger.info("Worker ready for model version %s", version)
        except Exception as e:
            logger.error("Failed to prepare model version %s: %s", version, e)

    def on_activate(version: str):
        logger.info("Activating model version %s", version)
        if state.prepared_predictor and state.prepared_predictor.version == version:
            state.predictor = state.prepared_predictor
            state.prepared_predictor = None
        else:
            state.predictor = load_predictor(config.PREDICTOR, config.MODEL_DIR, version)
        heartbeat.model_version = version
        heartbeat.ready_for = None
        logger.info("Activated model version %s", version)

    def on_abort():
        logger.info("Aborting model update")
        state.prepared_predictor = None
        heartbeat.ready_for = None

    def on_stop_when_idle():
        logger.info("Received stop_when_idle command")
        state.should_stop_when_idle = True
        if heartbeat.current_jobs == 0:
            state.stop()

    control_handler = ControlHandler(
        worker_id=worker_id,
        on_prepare=on_prepare,
        on_activate=on_activate,
        on_abort=on_abort,
        on_stop_when_idle=on_stop_when_idle
    )

    # 1. Listen on model.control fanout exchange
    model_ctrl_q = channel.queue_declare(queue="", exclusive=True).method.queue
    channel.queue_bind(queue=model_ctrl_q, exchange="model.control")
    channel.basic_consume(queue=model_ctrl_q, on_message_callback=control_handler.handle_model_control)

    # 2. Listen on worker.<id>.control exclusive queue
    worker_ctrl_q = f"worker.{worker_id}.control"
    channel.queue_declare(queue=worker_ctrl_q, exclusive=True, auto_delete=True)
    channel.basic_consume(queue=worker_ctrl_q, on_message_callback=control_handler.handle_worker_control)

    # 3. Main work consumer on jobs.check
    def main_message_callback(ch, method, props, body):
        process_message(ch, method, props, body, db, state)

    consumer_tag = channel.basic_consume(queue="jobs.check", on_message_callback=main_message_callback)
    state.consumer_tag = consumer_tag

    # Signal handlers
    def handle_signal(sig, frame):
        logger.info("Signal received, stopping worker...")
        state.stop()
        sys.exit(0)

    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    logger.info("Worker %s listening for jobs on jobs.check...", worker_id)
    try:
        channel.start_consuming()
    except Exception as e:
        if state.is_running:
            logger.error("Consumer terminated unexpectedly: %s", e)
    finally:
        state.stop()
        logger.info("Worker %s stopped.", worker_id)

if __name__ == "__main__":
    main()
