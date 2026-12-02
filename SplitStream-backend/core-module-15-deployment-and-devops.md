# Core Module 15 — Deployment and DevOps

## 1. Purpose
Run the whole system (frontend, API, MongoDB, RabbitMQ, workers, controller) reproducibly with one command, demonstrate bounded worker scaling, and keep secrets and data safe. The ML trainer is an optional extra service owned by the ML team.

## 2. Targets
| Environment | How |
|---|---|
| Developer laptop | native processes + Docker for MongoDB and RabbitMQ |
| Demo / controlled deployment | Docker Compose on one machine (+ optional second laptop running extra workers) |
| Minimum hardware | Core i3, 8 GB RAM (small setup); 16 GB or two laptops preferred; ~10 GB free disk; no GPU |

## 3. Docker images
### API (`backend/api/Dockerfile`)
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
USER node
EXPOSE 4000
CMD ["node", "src/server.js"]
```
### Worker and controller (`backend/worker/Dockerfile`, different commands)
```dockerfile
FROM python:3.11-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd -m app && chown -R app /app
USER app
CMD ["python", "worker.py"]
```
When the real predictor is added, its dependencies (and **exact library versions**) go into the worker image; model files must be loaded by the version that created them.

## 3.1 `docker-compose.yml` (outline)
```yaml
services:
  mongo:
    image: mongo:7
    volumes: [mongo_data:/data/db]
    healthcheck: { test: ["CMD","mongosh","--eval","db.adminCommand('ping')"], interval: 10s, retries: 5 }
  rabbitmq:
    image: rabbitmq:3.13-management
    ports: ["127.0.0.1:15672:15672"]      # management UI on the host only
    volumes: [rabbit_data:/var/lib/rabbitmq]
    healthcheck: { test: ["CMD","rabbitmq-diagnostics","-q","ping"], interval: 15s, retries: 5 }
  api:
    build: ./backend/api
    env_file: .env
    depends_on: { mongo: { condition: service_healthy }, rabbitmq: { condition: service_healthy } }
    ports: ["4000:4000"]
    volumes: [models:/models:ro]
  worker:
    build: ./backend/worker
    env_file: .env
    depends_on: [mongo, rabbitmq, api]
    volumes: [models:/models:ro]
    deploy: { replicas: 1, resources: { limits: { memory: 1g, cpus: "1.0" } } }
    restart: unless-stopped
  controller:
    build: ./backend/worker
    command: python ../controller/controller.py
    env_file: .env
    environment: { LAUNCHER: external }     # see security note
    depends_on: [mongo, rabbitmq]
  frontend:
    build: ./frontend
    ports: ["8080:80"]
    depends_on: [api]
volumes: { mongo_data: {}, rabbit_data: {}, models: {} }
```
Manual scaling: `docker compose up -d --scale worker=3`.
**Security note:** giving the controller the Docker socket is root-equivalent on the host. For the demo prefer `LAUNCHER=subprocess` run on the host, or `external`, and document the risk if you do use the socket.
ML trainer (when the ML team delivers it): add a `trainer` service reading `training.queue` with write access to `models`.

## 4. Networking and TLS
- Nginx serves the SPA and proxies `/api/` to the API so cookies are same-origin.
- Terminate TLS at Nginx or Caddy for any non-localhost demo (`Secure` cookies need it).
- Never publish MongoDB or RabbitMQ beyond localhost; change default RabbitMQ credentials; expose `/internal/*` routes only on the internal network, not through the proxy.

## 5. Configuration and secrets
- `.env.example` committed; real `.env` never.
- Generate secrets: `openssl rand -base64 32` for `SESSION_SECRET`, `CSRF_SECRET`, `TOKEN_ENC_KEY`, `INTERNAL_TOKEN`.
- Different values for dev and demo; rotate after the demo.
- Gmail redirect URIs must match each environment.
- gitleaks/git-secrets in pre-commit and CI.

## 6. Model artifacts
Shared volume `models`, read-only for the API and workers, read-write only for the ML trainer. Artifacts are versioned directories; never accept model files from user or admin uploads. Back up the folder before a deploy.

## 7. Startup order and readiness
1. mongo and rabbitmq healthy → 2. API (creates indexes and topology, `/health` ok) → 3. controller → 4. workers (load active model, register heartbeat) → 5. frontend.
`/health` reports `queue:"down"` until the broker is ready, so the UI shows its pause banner correctly.

## 8. Observability
Structured JSON logs from every service (no email content); RabbitMQ management UI for queue depth; `/admin/workers` for the app view; controller CSV metrics (module 10) for report charts; log level via `LOG_LEVEL`. Optional: Prometheus metrics and Grafana.

## 9. Backup and recovery
`scripts/backup.sh` (`mongodump` + copy of `models/`) and `scripts/restore.sh`. Run before each demo rehearsal. Test a restore once on a clean machine.

## 10. Demo checklist
| Item | Done |
|---|---|
| One command start: `docker compose up -d` | ☐ |
| Seeded users (user, reviewer, admin) and sample data | ☐ |
| Active model registered (stub or real) | ☐ |
| Sample files: `.eml`, CSV (200–1,000 rows), Bengali and Hindi texts | ☐ |
| Gmail test account connected (tokens fresh; testing-mode tokens expire) | ☐ |
| Worker-kill script (`scripts/kill-worker.sh`) | ☐ |
| Second-laptop worker command prepared | ☐ |
| Recorded backup video of the full flow | ☐ |
| Limits understood: single broker/DB, shared CPU, small datasets | ☐ |

## 11. Second-laptop worker (multi-machine demo)
On laptop 2: install Python dependencies, copy the model artifacts, set `.env` with the host's IP for `RABBIT_URL` and `MONGO_URI`, run `python worker.py`. Open ports 5672 and 27017 to the LAN only for the demo, with non-default credentials and a firewall rule, and close them afterwards.

## 12. CI/CD (optional)
GitHub Actions: lint, test, build images, Compose smoke test (`/health` ok, submit one job, receive a result). Tag releases (`v1.0.0`).

## 13. Troubleshooting
| Symptom | Likely cause / fix |
|---|---|
| API 503 `QUEUE_UNAVAILABLE` | RabbitMQ not ready or wrong credentials; check its logs |
| Jobs stay queued | no workers, or workers failed the model hash check; check `/admin/workers` and worker logs |
| Worker exits immediately | missing artifact for the active version, or library version mismatch |
| Job stuck `processing` | lease not yet expired; wait for the sweeper; check events |
| Memory exhaustion | too many workers; lower `WORKER_MAX` |
| Gmail `invalid_grant` | testing-mode token expired or access revoked; reconnect |
| CSRF errors in the browser | frontend not same-origin; use the Nginx proxy or set `APP_ORIGIN` |
| Cookies not set | `Secure` cookie over http; use TLS or `NODE_ENV=development` locally |

## 14. Done checklist
- [ ] Compose starts every service; healthchecks pass
- [ ] Secrets externalised; ports restricted
- [ ] Backup and restore tested
- [ ] Demo and multi-machine steps rehearsed
- [ ] README with run, test, build and troubleshooting
