# Core Module 10 — Scaling Controller

## 1. Purpose
Start and stop worker processes automatically from queue length and worker load, **within a configured minimum, maximum and absolute hard cap**.

## 2. Responsibilities / Non-goals
**Does:** sample metrics, decide scale-up/down, launch workers, ask idle workers to stop, enforce cooldown and limits, log events and metrics.
**Does not:** guarantee speed-ups (extra workers on one laptop share CPU and RAM), allow unlimited scaling, or kill busy workers.

## 3. Inputs
| Source | Data |
|---|---|
| RabbitMQ management API `GET /api/queues/%2F/jobs.check` | `messages_ready`, `messages_unacknowledged`, consumers |
| `workers` collection (heartbeats) | status, current jobs, CPU %, RAM MB, model version, `managed` flag |
| Host (psutil) | free RAM, CPU |
| `scaling_config` document | min, max, threshold, cooldown (changed through `PUT /admin/scaling`) |
| Env `WORKER_HARD_CAP` | cannot be exceeded even by admin settings |
| `system.deploy` | deploy state (module 07) |

## 4. Decision algorithm (every 5 s)
```
waiting = messages_ready; count = live workers; hard_max = min(config.max, HARD_CAP)

if now < cooldownUntil:                       log "cooldown"; return
if deploy in progress:                        no scale-down; scale-up only if count < min

if count < config.min:                        start (config.min - count) workers          # recovery
elif waiting > config.scaleUpQueueThreshold
     and count < hard_max and memory_ok():    start 1 worker; cooldownUntil = now + cooldown
elif waiting == 0 and an idle managed worker exists
     and count > config.min
     and queue empty for >= cooldown:         request ONE idle worker to stop; cooldownUntil = now + cooldown
```
- **Hysteresis:** scale down only after the queue has been empty for a full cooldown; scale up one worker per cooldown (an optional proportional step is still capped).
- `memory_ok()`: free RAM ≥ (measured worker RSS × 1.5) + margin (e.g. 500 MB), preventing swapping on 8 GB laptops.
- Thresholds are **tested values**: derive them from load tests (module 14) and record them in the report.

## 5. Starting workers (`LAUNCHER` env)
| Launcher | How |
|---|---|
| `subprocess` (laptop, recommended for demo) | `subprocess.Popen([python, "worker.py"], env=…)`; PIDs remembered; after a controller restart state is rebuilt from heartbeats |
| `docker` | `docker compose up -d --scale worker=N` or the Docker SDK |
| `external` | only reports "would scale to N" (humans start workers, e.g. on a second laptop) |
A worker started manually on another laptop registers itself with `managed:false`. The controller counts it but never starts or stops it.

## 6. Stopping workers
Send `{"cmd":"stop_when_idle"}` to `worker.<id>.control` for a **managed idle** worker (choose the one with the shortest uptime; document the rule). Never SIGKILL a busy worker. If it has not exited 60 s after becoming idle, escalate with SIGTERM (graceful shutdown handles the in-flight job).

## 7. Failure handling
- Heartbeat missing for over 15 s → mark `lost`, emit `worker_failed` (the sweeper recovers its job, module 05); if `count < min`, start a replacement.
- Launch fails (process exits within 10 s, memory error) → back off 30 s, emit `scale_failed`; after 3 consecutive failures stop trying until the configuration changes (prevents crash loops).
- Controller restart → rebuild from the `workers` collection; no assumptions.
- RabbitMQ management API unreachable → take no scaling action, emit a warning; never scale blindly.

## 8. Configuration
`scaling_config`: `{min, max, scaleUpQueueThreshold, cooldownSeconds, updatedBy, updatedAt}`; controller state document `{cooldownUntil, lastAction, lastActionAt, current}`. `PUT /admin/scaling` (module 11) validates `1 ≤ min ≤ max ≤ HARD_CAP`, `cooldown ≥ 10`, `threshold ≥ 1`; the controller reloads every 10 s.

## 9. Events and metrics
Events: `scale_up`, `scale_down`, `scale_blocked_memory`, `scale_blocked_cap`, `worker_failed`, `scale_failed`, `controller_started` — each with `{countBefore, countAfter, waiting, reason}`. Per tick, append a CSV row (timestamp, waiting, in-flight, worker count, CPU, RAM) for the "fixed vs adjusted worker count" comparison.

## 10. Tests
| Test | Expected |
|---|---|
| Queue 100, threshold 20, count 1, max 4 | grows one at a time to 4, never 5 |
| `max` 4 but hard cap 3 | stops at 3 |
| Queue empty, count 3, min 1 | scales down only after cooldown, idle workers only |
| All workers busy, queue empty | no stop command |
| Queue flaps every 10 s | no oscillation within the cooldown |
| Kill a managed worker when at min | replacement started |
| Low free RAM | `scale_blocked_memory`, nothing started |
| Deploy in progress | no scale-down |
| Management API down | no actions, warning event |
Unit tests use a fake clock and a fake launcher; one integration test uses real subprocess workers (stub predictor with the `__slow__` mode to create load).

## 11. Done checklist
- [ ] Decision loop with cooldown, min/max, hard cap and memory guard
- [ ] Launchers: subprocess, docker, external
- [ ] Idle-only graceful stop through the control queue
- [ ] Events and CSV metrics
- [ ] Verified under load and during worker failure
