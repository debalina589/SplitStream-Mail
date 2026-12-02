import json
import logging
from typing import Callable, Any

logger = logging.getLogger("worker.control")

class ControlHandler:
    def __init__(
        self,
        worker_id: str,
        on_prepare: Callable[[str], None],
        on_activate: Callable[[str], None],
        on_abort: Callable[[], None],
        on_stop_when_idle: Callable[[], None]
    ):
        self.worker_id = worker_id
        self.on_prepare = on_prepare
        self.on_activate = on_activate
        self.on_abort = on_abort
        self.on_stop_when_idle = on_stop_when_idle

    def handle_model_control(self, ch, method, properties, body):
        try:
            msg = json.loads(body.decode("utf-8"))
            cmd = msg.get("cmd")
            version = msg.get("version")
            logger.info("Received model control message: %s", cmd)

            if cmd == "prepare" and version:
                self.on_prepare(version)
            elif cmd == "activate" and version:
                self.on_activate(version)
            elif cmd == "abort":
                self.on_abort()
            else:
                logger.warning("Unknown model control command: %s", cmd)
            ch.basic_ack(method.delivery_tag)
        except Exception as e:
            logger.error("Error processing model control message: %s", e)
            ch.basic_ack(method.delivery_tag)

    def handle_worker_control(self, ch, method, properties, body):
        try:
            msg = json.loads(body.decode("utf-8"))
            cmd = msg.get("cmd")
            logger.info("Received worker control message: %s", cmd)

            if cmd == "stop_when_idle":
                self.on_stop_when_idle()
            else:
                logger.warning("Unknown worker control command: %s", cmd)
            ch.basic_ack(method.delivery_tag)
        except Exception as e:
            logger.error("Error processing worker control message: %s", e)
            ch.basic_ack(method.delivery_tag)
