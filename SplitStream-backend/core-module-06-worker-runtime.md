# Core Module 06 — Worker Runtime

## 1. Purpose
A long-running Python program (`worker.py`) that takes a job ID from the queue, loads the text from MongoDB, asks the **Predictor** (module 07) for a label and explanation, runs the **link checker** (module 08), saves the result and acknowledges. Several copies can run at once and share work using the same model version.

## 2. Responsibilities / Non-goals
**Does:** consume, claim, prepare input, call the predictor, call the link checker, save, retry/fail per module 05, heartbeat, obey control messages (drain, switch version, stop when idle), graceful shutdown.
**Does not:** train models or contain ML logic. The model is loaded **once at startup**, never trained per email.

## 3. Files
```
worker/
├─ worker.py          entry: config → connect → load predictor → start consumers
├─ config.py          env, worker id
├─ consumer.py        pika loop, ack/nack, retry publishing
├─ claim.py           claim/complete DB operations (module 05 protocol)
├─ predictor_api.py   Predictor protocol + loader (module 07)
├─ predictors/        stub_predictor.py (development), ml_predictor.py (from the ML team)
├─ links.py           link checker (module 08)
├─ language.py        script-based detection (same rules as the API)
├─ heartbeat.py       periodic status to the workers collection
├─ control.py         model.control and worker.<id>.control listeners
└─ tests/
```

## 4. Startup sequence
1. Read config; `worker_id = f"{hostname}-{pid}-{short_uuid}"`.
2. Connect MongoDB and RabbitMQ with retry and backoff.
3. Declare topology (idempotent).
4. Read the active model version from the `system` document; call `load_predictor(PREDICTOR, MODEL_DIR, version)` (module 07). The loader verifies file hashes from `metadata.json`; mismatch → refuse to start.
5. Register in `workers` (`status:"idle"`, `modelVersion`, `host`, `pid`, `managed`, `startedAt`) and start the heartbeat thread (every 5 s: status, current jobs, CPU %, RAM MB, model version). The collection has a TTL on `lastSeenAt`, so dead workers disappear.
6. Start the main consumer (`prefetch_count=1`) and the control consumers.

## 5. Processing a job
```python
def on_message(ch, method, props, body):
    try:
        job_id = json.loads(body)["jobId"]
    except Exception:
        ch.basic_ack(method.delivery_tag); emit_event("job_discarded"); return

    job = claim_job(job_id, worker_id)               # atomic (module 05)
    if job is None:
        ch.basic_ack(method.delivery_tag); return    # already done or owned elsewhere

    try:
        t0 = time.perf_counter()
        language = detect_language(job["subject"], job["body"])
        pred = predictor.predict(job["subject"], job["body"], job.get("classifier"))   # contract, module 07
        links = analyse_links(job.get("links") or [], job.get("anchorTexts") or [])    # module 08
        result = {"label": pred.label, "probability": pred.probability,
                  "lowInformation": pred.low_information,
                  "explanation": pred.explanation,
                  "links": links["items"], "linkSummary": links["summary"]}
        done = complete_job(job_id, job["claimToken"], result, language,
                            int((time.perf_counter() - t0) * 1000), predictor.version)
        ch.basic_ack(method.delivery_tag)            # ack AFTER the result is saved
    except Exception as e:
        handle_failure(ch, method, job, e)           # retry or fail per module 05
```
`handle_failure`: if `attempts < max` → set `retrying`, publish to `jobs.retry`; else set `failed` (user-safe message), publish to `jobs.dead`. Always ack the original after the DB state change.

## 6. Rules around the predictor
- Validate what the predictor returns (label in `{spam, not_spam}`, probability in 0–1, explanation shape) before saving; invalid output counts as a failed attempt.
- Cap input length (first 50,000 chars). Empty text is handled by the predictor via `low_information`, never by crashing.
- Run the predictor under a time limit (e.g. 10 s per email); a timeout is a transient failure.
- Link results are stored separately and never alter the label.

## 7. Version switching (drain then switch)
Listens on `model.control`:
| Message | Action |
|---|---|
| `{"cmd":"prepare","version":"v4"}` | finish the current job, cancel the main consumer, load v4 into memory, report `ready` for v4 in the heartbeat |
| `{"cmd":"activate","version":"v4"}` | swap the active predictor, restart the consumer |
| `{"cmd":"abort"}` | discard the prepared model, resume with the current version |
The API (module 07) declares the switch complete when every live worker reports the new version.

## 8. Per-worker control queue
`{"cmd":"stop_when_idle"}` → set a flag; after the current job, cancel the consumer, set `status:"stopping"`, deregister, exit 0. A busy worker is never killed voluntarily.

## 9. Graceful shutdown
SIGTERM/SIGINT: stop consuming, finish the current job if it will complete within 30 s, otherwise leave the message unacked (it returns to the queue), deregister, close connections.

## 10. Resource notes
One process per worker. Set `OMP_NUM_THREADS=1` and `OPENBLAS_NUM_THREADS=1` so workers sharing a laptop do not oversubscribe the CPU. Record RSS after the model loads and publish it in the heartbeat (the controller uses it for memory checks). JSON logs: `jobId`, `workerId`, `durationMs`, `status`; never text.

## 11. Tests (pytest)
| Test | Expected |
|---|---|
| Valid message with stub predictor | job completed, ack after DB write |
| Invalid JSON | acked and discarded |
| Job already completed | acked, nothing rewritten |
| Tampered model file | worker refuses to start |
| Predictor raises | retry published, attempts incremented |
| Third failure | job `failed`, dead-letter entry |
| Invalid predictor output | counted as failure |
| `stop_when_idle` while busy | finishes job then exits |
| `prepare` message | stops consuming, loads, reports ready |
| Bengali, Hindi, English fixtures | correct language and a saved result |
| Same job on two workers | exactly one result |

## 12. Done checklist
- [ ] `python worker.py` runs; two copies run together
- [ ] Ack-after-save, claim token and retry rules proven by failure injection
- [ ] Heartbeats visible in `workers`
- [ ] Drain/switch and stop-when-idle implemented
- [ ] No text content in logs
