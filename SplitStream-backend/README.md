# SplitStream Mail — Backend Core

This directory contains the complete backend implementation for **SplitStream Mail** as specified in the Final Year Project Proposal (SEACOM Skill University, CSE).

## Architecture Overview
- **Express API (`api/`):** Node.js 20+ service providing authentication, CSRF double-submit protection, session management via connect-mongo, input ingestion (text, .eml, CSV batch, read-only Gmail), job lifecycle management, and admin/reviewer endpoints.
- **Python Worker (`worker/`):** Python 3.11+ worker service with atomic MongoDB job claim/lease protocol, rule-based zero-network link analysis, and modular model prediction contract (using the stub predictor or real ML model).
- **Scaling Controller (`controller/`):** Bounded auto-scaler adjusting worker counts based on RabbitMQ queue depth and host memory within configured `[min, max, hardCap]` limits.
- **Shared Resources (`shared/`):** Indicator rule definitions and domain warning lists.

---

## Directory Structure
```
SplitStream-backend/
├─ api/                      Node.js Express API service
│  ├─ src/
│  │  ├─ app.js server.js config.js
│  │  ├─ db/                 Mongoose models, connect, and startup indexes
│  │  ├─ middleware/         auth, roles, csrf, rateLimit, error, upload, validate
│  │  ├─ modules/            auth, jobs, batches, gmail, feedback, review, models, admin, account, misc
│  │  ├─ queue/              connection, publisher, topology, sweeper
│  │  └─ utils/              errors, logger, crypto, language
│  ├─ scripts/               seed-users.js
│  ├─ tests/                 Jest integration & unit tests
│  └─ package.json Dockerfile
├─ worker/                   Python Worker runtime
│  ├─ worker.py config.py consumer.py claim.py heartbeat.py control.py
│  ├─ links.py               Rule-based link checker (zero outbound HTTP/DNS requests)
│  ├─ language.py            Rule-based script language detection (en, bn, hi)
│  ├─ predictor_api.py       Predictor contract & loader
│  ├─ predictors/            stub_predictor.py
│  ├─ tests/                 pytest unit and contract tests
│  └─ requirements.txt Dockerfile
├─ controller/               Scaling Controller
│  └─ controller.py
├─ benchmarks/               Load testing & benchmark scripts
├─ shared/                   link_indicators.json
├─ docs/                     privacy.md
├─ docker-compose.yml        Multi-container deployment
└─ .env.example              Configuration template
```

---

## Running Locally

### 1. Requirements
- Node.js 20+
- Python 3.11+
- MongoDB 7
- RabbitMQ 3.13 (with Management Plugin)

### 2. Setup
1. Copy `.env.example` to `.env` and adjust secrets:
   ```bash
   cp .env.example .env
   ```
2. Install API dependencies:
   ```bash
   cd api && npm install
   ```
3. Install Worker dependencies:
   ```bash
   cd ../worker && python -m pip install -r requirements.txt
   ```
4. Seed privileged development accounts (`admin`, `reviewer`, `user`, stub model registry entry):
   ```bash
   cd ../api && node scripts/seed-users.js
   ```

### 3. Running Services
- Start Express API:
  ```bash
  cd api && npm run dev
  ```
- Start Worker:
  ```bash
  cd worker && python -m worker.worker
  ```
- Start Controller:
  ```bash
  python controller/controller.py
  ```

---

## Running Tests
- **Node.js (Jest) API Tests:**
  ```bash
  cd api && npm test
  ```
- **Python (pytest) Worker Tests:**
  ```bash
  python -m pytest worker/tests
  ```
