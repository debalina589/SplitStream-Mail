import json
import time
import logging
from typing import Any
import pika
from pymongo.database import Database

from .claim import claim_job, complete_job, fail_or_retry_job
from .language import detect_language
from .links import analyse_links

logger = logging.getLogger("worker.consumer")

def emit_event(db: Database, event_type: str, details: dict, worker_id: str, job_id: str = None, level: str = "info"):
    try:
        import datetime
        now = datetime.datetime.now(datetime.timezone.utc)
        db.events.insert_one({
            "type": event_type,
            "at": now,
            "level": level,
            "actor": "system",
            "workerId": worker_id,
            "jobId": job_id,
            "details": details
        })
    except Exception as e:
        logger.warning("Failed to emit event %s: %s", event_type, e)

def process_message(
    ch: pika.channel.Channel,
    method: Any,
    properties: Any,
    body: bytes,
    db: Database,
    worker_state: Any
):
    worker_id = worker_state.worker_id
    try:
        data = json.loads(body.decode("utf-8"))
        job_id = data.get("jobId")
        if not job_id:
            ch.basic_ack(method.delivery_tag)
            emit_event(db, "job_discarded", {"reason": "missing_jobId"}, worker_id, level="warn")
            return
    except Exception:
        ch.basic_ack(method.delivery_tag)
        emit_event(db, "job_discarded", {"reason": "invalid_json"}, worker_id, level="warn")
        return

    # Claim job atomically
    job = claim_job(db, job_id, worker_id, max_attempts=worker_state.max_attempts, lease_seconds=worker_state.lease_seconds)
    if job is None:
        # Job already claimed or completed or max attempts reached
        ch.basic_ack(method.delivery_tag)
        return

    worker_state.heartbeat.status = "busy"
    worker_state.heartbeat.current_jobs = 1

    try:
        t0 = time.perf_counter()
        subject = job.get("subject") or ""
        body_text = job.get("body") or ""

        # Enforce max body chars
        if len(body_text) > 50000:
            body_text = body_text[:50000]

        # Language detection
        language = detect_language(subject, body_text)

        # Run predictor
        pred = worker_state.predictor.predict(subject, body_text, job.get("classifier"))

        # Link checker
        links_res = analyse_links(
            job.get("links") or [],
            job.get("anchorTexts") or [],
            body_text=body_text
        )

        result = {
            "label": pred.label,
            "probability": pred.probability,
            "lowInformation": pred.low_information,
            "explanation": pred.explanation,
            "links": links_res["items"],
            "linkSummary": links_res["summary"]
        }

        processing_ms = int((time.perf_counter() - t0) * 1000)

        # Save result BEFORE ack
        completed = complete_job(
            db,
            job_id,
            job["claimToken"],
            result,
            language,
            processing_ms,
            worker_state.predictor.version
        )

        # Ack message only after DB write
        ch.basic_ack(method.delivery_tag)
        logger.info("Completed job %s in %d ms (label=%s)", job_id, processing_ms, pred.label)

    except Exception as e:
        logger.error("Error processing job %s: %s", job_id, e)
        action = fail_or_retry_job(db, job_id, job.get("claimToken"), str(e), max_attempts=worker_state.max_attempts)

        if action == "retrying":
            # Publish to jobs.retry queue with 30s TTL
            try:
                ch.basic_publish(
                    exchange="",
                    routing_key="jobs.retry",
                    body=json.dumps({"jobId": job_id, "v": 1}),
                    properties=pika.BasicProperties(delivery_mode=2, content_type="application/json")
                )
                emit_event(db, "job_retried", {"error": str(e)}, worker_id, job_id=job_id, level="warn")
            except Exception as pub_err:
                logger.error("Failed to republish retry for %s: %s", job_id, pub_err)
        else:
            # Publish to dead letter
            try:
                ch.basic_publish(
                    exchange="",
                    routing_key="jobs.dead",
                    body=json.dumps({"jobId": job_id, "v": 1, "error": str(e)}),
                    properties=pika.BasicProperties(delivery_mode=2, content_type="application/json")
                )
                emit_event(db, "job_failed", {"error": str(e)}, worker_id, job_id=job_id, level="error")
            except Exception as dead_err:
                logger.error("Failed to publish dead letter for %s: %s", job_id, dead_err)

        ch.basic_ack(method.delivery_tag)

    finally:
        worker_state.heartbeat.status = "idle"
        worker_state.heartbeat.current_jobs = 0

        if worker_state.should_stop_when_idle:
            logger.info("Worker marked to stop when idle. Initiating shutdown.")
            worker_state.stop()
