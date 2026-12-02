import uuid
import datetime
from typing import Optional, Dict, Any
from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.database import Database

def claim_job(db: Database, job_id_str: str, worker_id: str, max_attempts: int = 3, lease_seconds: int = 120) -> Optional[Dict[str, Any]]:
    try:
        oid = ObjectId(job_id_str)
    except Exception:
        return None

    now = datetime.datetime.now(datetime.timezone.utc)
    lease_expires = now + datetime.timedelta(seconds=lease_seconds)
    claim_token = str(uuid.uuid4())

    job = db.jobs.find_one_and_update(
        {
            "_id": oid,
            "status": {"$in": ["queued", "retrying"]},
            "attempts": {"$lt": max_attempts}
        },
        {
            "$set": {
                "status": "processing",
                "startedAt": now,
                "leaseExpiresAt": lease_expires,
                "claimToken": claim_token,
                "workerId": worker_id
            },
            "$inc": {"attempts": 1}
        },
        return_document=ReturnDocument.AFTER
    )
    return job

def extend_lease(db: Database, job_id_str: str, claim_token: str, extension_seconds: int = 60) -> bool:
    try:
        oid = ObjectId(job_id_str)
    except Exception:
        return False
    now = datetime.datetime.now(datetime.timezone.utc)
    lease_expires = now + datetime.timedelta(seconds=extension_seconds)

    res = db.jobs.update_one(
        {"_id": oid, "claimToken": claim_token, "status": "processing"},
        {"$set": {"leaseExpiresAt": lease_expires}}
    )
    return res.matched_count == 1

def complete_job(
    db: Database,
    job_id_str: str,
    claim_token: str,
    result: Dict[str, Any],
    language: str,
    processing_ms: int,
    model_version: str
) -> bool:
    try:
        oid = ObjectId(job_id_str)
    except Exception:
        return False

    now = datetime.datetime.now(datetime.timezone.utc)
    job = db.jobs.find_one({"_id": oid})
    total_ms = None
    if job and job.get("createdAt"):
        created_at = job["createdAt"]
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=datetime.timezone.utc)
        total_ms = int((now - created_at).total_seconds() * 1000)

    res = db.jobs.update_one(
        {"_id": oid, "claimToken": claim_token, "status": "processing"},
        {
            "$set": {
                "status": "completed",
                "result": result,
                "language": language,
                "completedAt": now,
                "processingMs": processing_ms,
                "totalMs": total_ms,
                "modelVersion": model_version
            }
        }
    )
    return res.matched_count == 1

def fail_or_retry_job(
    db: Database,
    job_id_str: str,
    claim_token: str,
    error_message: str,
    max_attempts: int = 3
) -> str:
    """
    Returns 'retrying' if attempts < max_attempts, else 'failed'.
    """
    try:
        oid = ObjectId(job_id_str)
    except Exception:
        return "failed"

    job = db.jobs.find_one({"_id": oid, "claimToken": claim_token})
    if not job:
        # Fallback without token if lost
        job = db.jobs.find_one({"_id": oid})
        if not job:
            return "failed"

    attempts = job.get("attempts", 1)
    now = datetime.datetime.now(datetime.timezone.utc)

    if attempts < max_attempts:
        db.jobs.update_one(
            {"_id": oid},
            {
                "$set": {
                    "status": "retrying",
                    "error": {"code": "PROCESSING_RETRY", "message": "Job encountered a temporary error and is retrying."}
                }
            }
        )
        return "retrying"
    else:
        user_safe_msg = "An error occurred while analyzing this email. Maximum processing attempts reached."
        db.jobs.update_one(
            {"_id": oid},
            {
                "$set": {
                    "status": "failed",
                    "completedAt": now,
                    "error": {"code": "PROCESSING_FAILED", "message": user_safe_msg}
                }
            }
        )
        return "failed"
