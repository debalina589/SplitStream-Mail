# SplitStream Mail — Backend Build Guide (Core, Without the ML Part)

Source: Final Year Project Proposal, SEACOM Skill University (CSE).

**Scope of this guide:** everything the backend must do **except** the Machine Learning work. The ML part (datasets, TF-IDF, Naive Bayes, Logistic Regression, training, evaluation metrics, feature-contribution algorithms) is owned by the ML team. The backend talks to it only through a small, fixed contract (`core-module-07-model-integration-contract.md`). Until real models exist, a **stub predictor** lets you build and test every backend feature.

Per-module documents: `core-module-XX-*.md`. The frontend contract is `02-api-reference.md`; this guide implements it.

---

## 1. What the Backend (Core) Must Do

1. Authenticate users; keep each user's records private; roles `user`, `reviewer`, `admin`.
2. Accept emails by typed text, `.eml` upload, CSV batch, and a read-only Gmail connection.
3. Save each check as a job, put the job ID on RabbitMQ, and let multiple Python workers process jobs using the same saved model.
4. Run the **rule-based link checker** (no ML) and store its result separately from the spam label.
5. Retry interrupted jobs (max 3 attempts), recover expired jobs, never lose a job or show duplicate results.
6. Automatically adjust the number of workers within configured minimum and maximum limits.
7. Collect user feedback, let reviewers approve or reject it, export approved labels for the ML team's retraining, and run the **version switch** (drain → switch → rollback) for approved models.
8. Provide admin monitoring (queue, workers, throughput, latency, events), account/privacy controls, health and config endpoints.
9. Measure and report **system** quality: response time, throughput, worker-failure recovery, access control.

**Not in this guide (ML team):** dataset collection, text normalisation spec for training, TF-IDF, classifier training and tuning, precision/recall/F1 computation, explanation algorithm internals, retraining code.

## 2. Non-Negotiable Rules (from the proposal)

| Rule | Backend consequence |
|---|---|
| No automatic email deletion, sending or modification | Gmail scope is **read-only**; no write calls exist in code |
| No attachment execution; no full malware scanning | `.eml` attachments recorded by name/size only |
| Links are never opened | Link checker only parses text; no HTTP/DNS requests to email URLs |
| Uploaded HTML is content, not executed | HTML converted to plain text; never rendered or served |
| Not Spam ≠ safe | API never returns a "safe" field; link results are separate |
| Corrections need review before retraining | Only `approved` feedback is exported |
| Tokens protected, secrets not in repo | Gmail tokens encrypted; `.env` gitignored |
| Each user sees only own records | Every query scoped by `userId`; cross-user access → 404 |
| Targets are not achieved results | Report measured values with sample counts only |
| No unlimited scaling | Controller enforces min, max and a hard cap |

## 3. Architecture

```
React frontend
   │ HTTPS, session cookie
   ▼
Express API (Node.js) ─────────► MongoDB (users, jobs, batches, feedback, models registry, workers, events)
   │ confirmed publish of job IDs        ▲
   ▼                                     │ claim job, save result
RabbitMQ ──► Python Worker 1..N ─────────┘
   ▲            │ calls  Predictor (ML team's model through the contract)  +  Link checker (rules)
   │ queue depth
Scaling Controller ──► starts / stops workers (bounded)

Gmail API ◄── Express (read-only OAuth)
ML trainer service (ML team) ◄── training queue ◄── Express (admin: retrain)
```
Shared failure points (state them honestly): one broker and one database.

### Request lifecycle (single email)
1. `POST /jobs` → validate, authenticate, size-check.
2. Insert job (`queued`, `publishState: pending`).
3. Publish `{jobId}` (persistent + publisher confirm) → set `publishState: published`. If publish fails → `503 QUEUE_UNAVAILABLE`, job not left behind.
4. Worker claims the job atomically (`queued|retrying → processing`, `attempts+1`, lease).
5. Worker: prepare text → `predictor.predict()` → link checker → save result → **then ack**.
6. Frontend polls `GET /jobs/:id`.

## 4. Technology Stack

| Area | Choice |
|---|---|
| API | Node.js 20 LTS, Express 4, ES modules |
| Validation | Zod |
| Database | MongoDB 7 + Mongoose |
| Sessions | express-session + connect-mongo; cookie `HttpOnly; Secure; SameSite=Lax` |
| Passwords | argon2 |
| CSRF | double-submit token (`csrf-csrf`) |
| Security | helmet, express-rate-limit |
| Uploads | multer (memory storage, hard limits) |
| Email parsing | mailparser, html-to-text |
| CSV | csv-parse (streaming) |
| Queue | RabbitMQ 3.13; amqplib (API), Pika (Python) |
| Gmail | googleapis (`gmail.readonly`) |
| Logging | pino (no email content) |
| Worker | Python 3.11, pika, pymongo, psutil (no ML libraries needed for backend work) |
| Tests | Jest + supertest + mongodb-memory-server; pytest |
| Containers | Docker Compose |

## 5. Repository Layout

```
splitstream/
├─ frontend/
├─ backend/
│  ├─ api/                         Node.js Express service
│  │  └─ src/
│  │     ├─ server.js app.js config.js
│  │     ├─ middleware/   auth.js roles.js csrf.js rateLimit.js error.js validate.js upload.js
│  │     ├─ modules/      auth/ jobs/ batches/ gmail/ feedback/ review/ models/ admin/ account/
│  │     ├─ queue/        connection.js publisher.js topology.js sweeper.js
│  │     ├─ db/           connect.js models/*.js indexes.js
│  │     └─ utils/        errors.js logger.js
│  ├─ worker/                      Python worker shell (no ML code)
│  │  ├─ worker.py config.py consumer.py claim.py heartbeat.py control.py
│  │  ├─ links.py                  rule-based link checker
│  │  ├─ predictor_api.py          the contract (Protocol + loader)
│  │  ├─ predictors/stub_predictor.py   development stub
│  │  └─ tests/
│  ├─ controller/                  scaling controller
│  ├─ benchmarks/                  load + failure-injection scripts
│  └─ shared/                      link_indicators.json, contract JSON schemas
├─ ml/                             owned by the ML team (not documented here)
├─ docker-compose.yml  .env.example  docs/
```

## 6. Environment Variables (`.env.example`)

```
NODE_ENV=development
PORT=4000
SESSION_SECRET=change-me
CSRF_SECRET=change-me
APP_ORIGIN=http://localhost:5173
MONGO_URI=mongodb://localhost:27017/splitstream
RABBIT_URL=amqp://guest:guest@localhost:5672
RABBIT_MGMT_URL=http://localhost:15672
RABBIT_MGMT_USER=guest
RABBIT_MGMT_PASS=guest

MAX_EML_MB=5
MAX_CSV_MB=10
MAX_CSV_ROWS=5000
MAX_BODY_CHARS=50000
MAX_ATTEMPTS=3
JOB_LEASE_SECONDS=120

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:4000/api/v1/gmail/callback
TOKEN_ENC_KEY=base64-32-bytes

WORKER_MIN=1
WORKER_MAX=4
WORKER_HARD_CAP=6
SCALE_UP_QUEUE_THRESHOLD=20
SCALE_COOLDOWN_SECONDS=60

PREDICTOR=stub            # stub | ml   (ml = real model from the ML team)
MODEL_DIR=./ml/artifacts
```
Never commit `.env`.

## 7. Module Map and Build Order

| # | Module | Doc | Depends on |
|---|---|---|---|
| 12 | Database schema | `core-module-12-database-schema.md` | — |
| 01 | Auth and security | `core-module-01-auth-and-security.md` | 12 |
| 05 | Queue and reliability | `core-module-05-queue-and-reliability.md` | 12 |
| 07 | Model integration contract (stub first) | `core-module-07-model-integration-contract.md` | — |
| 08 | Link checker | `core-module-08-link-checker.md` | — |
| 06 | Worker runtime | `core-module-06-worker-runtime.md` | 05, 07, 08 |
| 02 | Jobs and ingestion | `core-module-02-jobs-and-ingestion.md` | 01, 05 |
| 03 | Bulk CSV batches | `core-module-03-batches-csv.md` | 02 |
| 04 | Gmail integration | `core-module-04-gmail-integration.md` | 01, 03 |
| 09 | Feedback and review | `core-module-09-feedback-and-review.md` | 02 |
| 10 | Scaling controller | `core-module-10-scaling-controller.md` | 05, 06 |
| 11 | Admin monitoring and events | `core-module-11-admin-monitoring-and-events.md` | 10 |
| 13 | Account and privacy | `core-module-13-account-and-privacy.md` | 02 |
| 14 | Testing and evaluation (system) | `core-module-14-testing-and-evaluation.md` | all |
| 15 | Deployment and DevOps | `core-module-15-deployment-and-devops.md` | all |

### Suggested schedule (backend only)
| Week | Work |
|---|---|
| 1 | Setup, DB schema, auth and security; start Gmail Google Cloud setup (slow external step) |
| 2 | Queue topology, confirmed publish, sweeper; worker shell with **stub predictor**; link checker |
| 3 | Jobs API (text) → **first end-to-end path with the frontend** |
| 4 | `.eml`, CSV batches, history, feedback endpoint |
| 5 | Retries, failure recovery, multiple workers, scaling controller |
| 6 | Gmail, review workflow, model version switch (with stub models), admin monitoring |
| 7 | Account/privacy, security review, benchmarks, failure tests |
| 8 | Integrate the ML team's real predictor, Docker Compose, demo hardening, docs |

## 8. Cross-Cutting Conventions

- **Envelope:** `{data, meta}` on success; `{error:{code,message,details}}` on failure (API reference §1, §3).
- **Validation:** Zod on every route before services run.
- **Authorisation:** `requireAuth` → `requireRole(...)`; every user-owned query includes `userId`; not-owned = `404`.
- **Timestamps:** ISO 8601 UTC. **IDs:** ObjectId strings; invalid → 404 not 500.
- **Logging:** pino JSON with job IDs, user IDs, durations. **Never log email text, tokens or passwords.**
- **Idempotency:** `Idempotency-Key` header on `POST /jobs` and `POST /batches` (unique sparse index).
- **Config:** one `config.js` reads env and validates at startup (fail fast).
- **Errors:** `AppError(code, status, message, details)`; hide stack traces in production.

## 9. Setup (first day)

```bash
mkdir -p backend/{api,worker,controller,benchmarks,shared}
cd backend/api && npm init -y
npm i express mongoose zod argon2 express-session connect-mongo helmet csrf-csrf express-rate-limit \
      multer mailparser html-to-text csv-parse amqplib googleapis pino pino-http dotenv uuid cookie-parser
npm i -D jest supertest mongodb-memory-server nodemon eslint prettier
# package.json: "type":"module"; scripts: dev=nodemon src/server.js, start, test, lint

cd ../worker && python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install pika pymongo psutil python-dotenv pytest requests
pip freeze > requirements.txt

docker run -d --name mongo  -p 27017:27017 mongo:7
docker run -d --name rabbit -p 5672:5672 -p 15672:15672 rabbitmq:3.13-management
```
Smoke test: `GET /api/v1/health` → `{api:"ok", db:"ok", queue:"ok"}`; RabbitMQ UI at http://localhost:15672.

## 10. Definition of Done (backend core)

- Every endpoint in `02-api-reference.md` implemented and tested (model endpoints work with stub models).
- A job survives worker kill, broker restart and API restart without silent loss or visible duplicates.
- Retry stops at 3 attempts; failed jobs show a user-safe error.
- Links are analysed and reported separately from the spam label; no outbound request to email URLs ever.
- Version switch (drain → switch → rollback) verified with multiple workers.
- Scaling stays within configured bounds; only idle workers are stopped after the cooldown.
- Access control, CSRF, rate-limit, upload and injection tests pass.
- No email content or tokens in logs; secrets not in git.
- One-command start with Docker Compose; README and setup guide complete.
- Real ML predictor integrated through the contract with no backend code changes beyond config (`PREDICTOR=ml`).

## 11. Known Limitations to State Honestly

- One broker and one database are shared failure points.
- Extra workers on one laptop share CPU and RAM; speed gains are measured, not assumed.
- Language detection is script-based; romanised Bengali/Hindi is not detected.
- Link indicators and Not Spam labels are not guarantees of safety.
- Gmail production use may require Google verification; testing mode tokens can expire.
- Model quality depends on the ML team's data; the backend reports whatever metrics the model metadata contains.
