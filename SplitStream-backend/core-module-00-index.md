# Backend Core Modules — Index (Without ML)

Read `08-backend-core-build-guide.md` first. Every module doc uses the same template: purpose, responsibilities and non-goals, interfaces, data and flow, implementation notes, errors, security and privacy, tests, done checklist.

| # | Module | File | Language |
|---|---|---|---|
| 01 | Auth, sessions and security | core-module-01-auth-and-security.md | Node |
| 02 | Jobs and input ingestion (text, .eml) | core-module-02-jobs-and-ingestion.md | Node |
| 03 | Bulk CSV batches | core-module-03-batches-csv.md | Node |
| 04 | Gmail integration (read-only) | core-module-04-gmail-integration.md | Node |
| 05 | Queue and reliability (RabbitMQ) | core-module-05-queue-and-reliability.md | Node + Python |
| 06 | Worker runtime | core-module-06-worker-runtime.md | Python |
| 07 | Model integration contract (stub first) | core-module-07-model-integration-contract.md | Node + Python |
| 08 | Link checker (rule-based) | core-module-08-link-checker.md | Python |
| 09 | Feedback and review | core-module-09-feedback-and-review.md | Node |
| 10 | Scaling controller | core-module-10-scaling-controller.md | Python |
| 11 | Admin monitoring and events | core-module-11-admin-monitoring-and-events.md | Node |
| 12 | Database schema | core-module-12-database-schema.md | MongoDB |
| 13 | Account and privacy | core-module-13-account-and-privacy.md | Node |
| 14 | Testing and evaluation (system level) | core-module-14-testing-and-evaluation.md | All |
| 15 | Deployment and DevOps | core-module-15-deployment-and-devops.md | Docker |

## Dependency picture

```
12 DB ─┬─► 01 Auth ─► 02 Jobs ─┬─► 03 Batches ─► 04 Gmail
       │                       └─► 09 Feedback ──► (export for ML team)
       └─► 05 Queue ─► 06 Worker ◄─ 07 Model contract (stub → real ML)
                          ▲  ▲        08 Link checker
                          │  └─ 10 Scaling ─► 11 Admin
13 Account (after 02)   14 Testing (all)   15 DevOps (all)
```

## What is deliberately outside these documents (ML team)
Dataset selection and cleaning, text normalisation used for training, TF-IDF and classifier training/tuning, evaluation metric computation, explanation algorithm internals, retraining code. The backend only needs what is in module 07: a `Predictor` interface, an artifact folder layout, a `metadata.json`, a training-queue message, and an approved-feedback export.

## Suggested ownership for a team of four
| Person | Modules |
|---|---|
| A (API) | 01, 02, 03, 13, 11 |
| B (Queue and systems) | 05, 06, 10, 15 |
| C (Integration) | 04, 09, 07 |
| D (Quality) | 08, 12, 14 |

Agree these shared contracts in week 1: job document (module 12), queue messages (module 05), predictor interface and metadata (module 07).
