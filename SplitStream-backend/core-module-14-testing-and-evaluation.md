# Core Module 14 — Testing and Evaluation (System Level)

## 1. Purpose
Verify the backend and produce the **measured evidence** the proposal promises for the system: functional correctness, response time, throughput, one vs multiple workers, worker-failure recovery, access control and scaling behaviour. Targets are acceptance checks, not claims.

Out of scope here: classification quality metrics (precision, recall, F1, false-positive rate by language). Those are produced and reported by the ML team; this module only checks that the backend **stores and displays whatever metrics the model metadata contains** and that the contract tests pass (module 07 §9).

## 2. Test layers
| Layer | Tools | What |
|---|---|---|
| Unit (Node) | Jest | validators, language detection, CSV parsing, crypto, rate-limit logic |
| API integration | Jest + supertest + mongodb-memory-server (broker mocked or real in Docker) | every endpoint, auth, ownership |
| Python unit | pytest | link checker, claim logic, worker loop, scaling decisions |
| Contract | schema and predictor contract tests | job/worker field agreement (module 12), predictor interface (module 07) |
| System | Docker Compose + scripts | real broker, DB, workers |
| Failure injection | scripts | kill worker, stop broker/DB, freeze worker |
| Load/performance | k6 or a Node/Python script | throughput and latency |
| Security | manual + automated | access control, injection, uploads |
| Usability | with the frontend | five-user tasks |

Run everything with the **stub predictor**; repeat key suites with the real predictor after hand-over.

## 3. Functional correctness matrix
Every input path × outcome: text, `.eml`, CSV, Gmail (mocked, plus one real run) → job created, queued, processed, result stored, visible in history, link results present, explanation field present (from the predictor), feedback possible. Use English, Bengali and Hindi fixtures for every path. Pass: all agreed cases pass.

## 4. Performance benchmarks (`benchmarks/`)
### 4.1 Workload
A fixed set of N emails (e.g. 1,000; mixed languages, short and long) submitted through the real API as CSV batches and as single requests (concurrency 10). With the stub predictor add an artificial per-email delay setting so results are meaningful; repeat with the real predictor.

### 4.2 Scenarios (each run **three times** with the same workload)
| # | Setup |
|---|---|
| A | 1 worker |
| B | 2 workers on one machine |
| C | 4 workers on one machine (if memory allows) |
| D | workers on two machines (if available) |
| E | auto-scaling, min 1, max 4 |

### 4.3 Metrics
Throughput (jobs/min), end-to-end latency (median, p95), processing time (median, p95), CPU % and RAM (per worker and host), queue length over time, failures, retries. Save raw CSVs and a summary table. **Report what happens**: extra workers on one laptop may not help; say so with data.

## 5. Reliability and failure tests
| ID | Scenario | Pass condition |
|---|---|---|
| F1 | `kill -9` a worker mid-batch | all jobs complete, none lost, no duplicate visible results; affected jobs show `attempts = 2` |
| F2 | Stop RabbitMQ for 20–30 s during submissions | 503 or sweeper republishes; nothing lost; resumes after restart |
| F3 | Restart API after insert, before publish | sweeper publishes pending jobs |
| F4 | Stop MongoDB for 10 s | workers retry; jobs complete or fail clearly; no corruption |
| F5 | Predictor raises on every job (`__fail__`) | 3 attempts then `failed`; dead-letter record |
| F6 | Freeze a worker (SIGSTOP) | lease expires, job retried elsewhere, stale write rejected |
| F7 | Duplicate delivery | one result |
| F8 | Kill the controller | workers keep running; controller restarts and reconciles |
| F9 | Kill a worker during a version switch | deploy completes or fails cleanly; old version stays active |
Invariants: `submitted = completed + failed (explained)`, `duplicates = 0`, `lost = 0`.

## 6. Security tests
| Area | Checks |
|---|---|
| Access control | A cannot read or delete B's job, batch or feedback; normal user blocked from review/admin; reviewer blocked from admin |
| Auth | lockout, CSRF, session fixation, cookie flags |
| Injection | NoSQL operators in query/body, regex abuse in `q`, CSV formula injection in export |
| Uploads | wrong type, oversize, malformed MIME, huge attachment metadata, renamed archives |
| HTML | `<script>` in email content is never executed or returned as HTML |
| Links | no outbound request to email URLs ever (verify with a network monitor in tests) |
| Gmail | read-only scope; tokens encrypted; revoked handling |
| Secrets | none in git (gitleaks), none in logs |
| Dependencies | `npm audit`, `pip-audit` |

## 7. Version switch and scaling tests
- Switch from stub version A to B with several workers: all report B, in-flight jobs finish on A, rollback works, failing candidate is rejected (module 07 §10).
- Queue growth and cooldown: worker count stays within bounds; active jobs are preserved on scale-down (module 10 §10).

## 8. CI pipeline
Every push: lint → Node unit and integration → Python unit → contract tests → dependency audit → build images. Before demos or nightly: system tests (Compose) and failure injection. Builds fail on test failure.

## 9. Evidence package (`docs/evidence/`)
Test plan, result tables, benchmark CSVs and charts, failure-test logs, security checklist with outcomes, limitations list. Mapping to the proposal's evaluation table:

| Proposal parameter | Backend evidence |
|---|---|
| Functional correctness | endpoint and path test results |
| Performance and accuracy | model metrics shown from the ML team's metadata (not computed here) |
| Efficiency and response time | benchmark scenarios A–E |
| Usability | frontend study |
| Security and reliability | security and failure-test results |
| Model updates and scaling | version switch, rollback, scaling-bound tests |
| Baseline comparison | fixed vs adjusted workers (system side); NB vs LR is the ML team's report |

## 10. Done checklist
- [ ] Automated tests in CI
- [ ] Failure scenarios F1–F9 scripted and passing
- [ ] Benchmarks run three times per scenario, raw data saved
- [ ] Security checklist completed
- [ ] Evidence folder complete and honest about limits
