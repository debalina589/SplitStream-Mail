# Core Module 07 — Model Integration Contract (Stub First)

## 1. Purpose
Define the **only** points where the backend touches the ML work, so backend and ML teams can build in parallel. The backend ships with a **stub predictor**; the ML team later supplies the real one. Switching is a config change (`PREDICTOR=ml`).

## 2. Responsibilities / Non-goals
**Backend does:** load a predictor through the interface, store and serve results, keep a model registry, run the version switch (drain → switch → rollback), publish retrain requests, export approved feedback, display metrics it is given.
**Backend does not:** collect data, train, tune, compute precision/recall/F1, or implement explanation algorithms. Those belong to the ML team.

## 3. The Predictor interface (`predictor_api.py`)
```python
from dataclasses import dataclass, field
from typing import Protocol, Optional

@dataclass
class Prediction:
    label: str                      # "spam" | "not_spam"
    probability: float              # probability of SPAM, 0.0–1.0
    explanation: dict               # {"method": str, "features": [{"term": str, "contribution": float, "kind"?: "word"|"char"}]}
    low_information: bool = False   # True when text was too short/empty to judge

class Predictor(Protocol):
    version: str
    classifiers: list[str]          # e.g. ["logistic_regression", "naive_bayes"]
    default_classifier: str
    def predict(self, subject: str, body: str, classifier: Optional[str] = None) -> Prediction: ...

def load_predictor(kind: str, model_dir: str, version: str) -> Predictor:
    """kind = 'stub' or 'ml'. 'ml' loads artifacts from model_dir/version using the ML team's package."""
```
Rules both sides must respect:
- `predict` is a **pure inference call**: no training, no network access, no writes.
- Normalisation of text (the ML team's spec) happens **inside** `predict`, so the backend passes raw `subject` and `body`.
- Explanation: positive `contribution` pushes toward Spam, negative toward Not Spam; top 10 terms; terms keep their original script. `method` is a short string (e.g. `lr_coefficient`, `nb_loglikelihood`).
- Never raise for empty text; return `low_information=True`.
- Thread/process safe; loaded once per worker.

## 4. Stub predictor (for development and tests)
`predictors/stub_predictor.py` — deterministic and instant:
```python
SPAM_WORDS = {"prize","winner","free","click","urgent","lottery","offer","বিজয়ী","পুরস্কার","इनाम","मुफ्त"}
class StubPredictor:
    version = "stub-1"; classifiers = ["logistic_regression","naive_bayes"]; default_classifier = "logistic_regression"
    def predict(self, subject, body, classifier=None):
        text = f"{subject} {body}".lower()
        hits = [w for w in SPAM_WORDS if w in text]
        prob = min(0.98, 0.15 + 0.25 * len(hits))
        feats = [{"term": w, "contribution": 1.0} for w in hits[:10]]
        return Prediction("spam" if prob >= 0.5 else "not_spam", prob,
                          {"method": "stub_keywords", "features": feats},
                          low_information=len(text.strip()) < 3)
```
It lets every backend feature (jobs, batches, retries, scaling, review, version switch) be built and tested before any real model exists. Add a failure mode for tests: if the body contains `__fail__` raise an exception; if `__slow__` sleep 3 s (for scaling tests).

## 4.1 Real predictor hand-over
The ML team provides `predictors/ml_predictor.py` (or an installable package) implementing the interface. Backend acceptance test for hand-over: run the contract test-suite (section 9) against it; no other backend change is allowed.

## 5. Artifact layout and metadata (what the backend reads)
```
MODEL_DIR/<version>/
   metadata.json
   (model files — opaque to the backend)
```
`metadata.json` — required fields (the ML team may add others; the backend ignores unknown ones):
```json
{
  "version": "v3",
  "createdAt": "2026-11-20T10:00:00Z",
  "classifiers": ["logistic_regression","naive_bayes"],
  "defaultClassifier": "logistic_regression",
  "files": { "model_lr.joblib": "<sha256>", "vectorizer.joblib": "<sha256>" },
  "libraryVersions": { "python": "3.11", "scikit-learn": "1.x" },
  "trainingSamples": { "en": 0, "bn": 0, "hi": 0 },
  "metrics": { "en": { "precision":0, "recall":0, "f1":0, "accuracy":0, "fpr":0, "n":0 }, "bn": {}, "hi": {}, "overall": {} },
  "evaluation": { "passed": true, "rules": [ { "name":"...", "ok":true, "detail":"..." } ] },
  "fixedTestSetId": "split-v1"
}
```
The backend **does not compute or judge** metrics; it stores them as given and shows them (with `n`) in the admin screen. `evaluation.passed` is set by the ML pipeline and is the gate for deployment.
Security: artifacts come only from the trusted trainer/file system, never from user or admin uploads (pickle-based files can execute code when loaded). Verify SHA-256 hashes from `metadata.json` before loading.

## 6. Model registry (`models` collection) and `system` document
Registry document (created when the trainer reports a candidate, or by a seed script for the first version):
```
{ version, status:"candidate"|"active"|"retired"|"rejected", parent, createdAt, artifactPath,
  classifiers, defaultClassifier, trainingSamples, metrics, evaluation:{passed,rules}, fixedTestSetId,
  deploy:{ state:"idle"|"draining"|"switching"|"done"|"failed", startedAt, finishedAt } }
```
`system` singleton: `{_id:"system", activeModel, previousModel, deploy:{state,target,startedAt}, trainingRunning}`.
Bootstrapping: seed a registry entry for the stub (`stub-1`, status `active`) so the whole pipeline works on day one.

## 7. API endpoints (admin only; API reference §9)
`GET /admin/models` · `POST /admin/models/retrain` · `POST /admin/models/:version/deploy` · `POST /admin/models/:version/rollback` · `GET /admin/models/compare?a=&b=`.

### 7.1 Retrain trigger (integration only)
1. Check no training or deploy is running and at least *N* approved feedback items exist (config, default 20).
2. Create a registry entry `status:"candidate"`, `evaluation.passed:null`; set `system.trainingRunning=true`.
3. Publish `{"type":"retrain","candidate":"v4","parent":"v3"}` to `training.queue` and return `202 {candidateVersion}`.
4. The **ML trainer service** does the work and, when done, updates the registry entry (`metrics`, `evaluation`, `files`, `artifactPath`) and clears `trainingRunning`. On failure it sets `status:"rejected"` with `evaluation.rules` describing why.
Training data input for the trainer: the approved-feedback export (module 09 §6).

### 7.2 Deploy — drain then switch (backend owns this)
Allowed only if `status = candidate` and `evaluation.passed = true`, else `422 EVALUATION_NOT_PASSED`; returns `202`.
```
idle → draining:   lock system.deploy (reject if already running, 409); publish {cmd:"prepare",version} on model.control
                   wait until every live worker (heartbeat < 15 s) reports ready for the version (timeout 5 min)
draining → switching: publish {cmd:"activate",version}; atomically set system.activeModel=version, previousModel=old
switching → done:  all workers heartbeat modelVersion=version; candidate → active, old → retired
timeout/error → failed: publish {cmd:"abort"}; old version stays active; event deploy_failed
```
Rules: in-flight jobs finish on the old version; each result stores `modelVersion`; workers started during a deploy load `system.activeModel` and join the readiness wait; the scaling controller pauses scale-down during a deploy (module 10).

### 7.3 Rollback
`POST /admin/models/:version/rollback` (version must be the previous one) uses the same drain-switch flow with retained artifacts. Keep at least the last 3 versions; never auto-delete.

### 7.4 Compare
`GET /admin/models/compare?a=v2&b=v3` returns both metric sets (as stored) and per-language deltas computed from the stored numbers, with `n`. The backend adds no interpretation.

## 8. Messages summary
| Channel | Message | From → To |
|---|---|---|
| `training.queue` | `{type:"retrain", candidate, parent}` | API → ML trainer |
| `model.control` | `{cmd:"prepare"\|"activate"\|"abort", version}` | API → workers |
| `workers` collection | `modelVersion`, `readyFor` | workers → API |
| Registry updates | `metrics`, `evaluation`, `status` | ML trainer → MongoDB |

## 9. Contract tests (run on stub and on the real predictor)
| Test | Expected |
|---|---|
| Normal English, Bengali, Hindi text | valid `Prediction` |
| Empty/very short text | `low_information=True`, no exception |
| Output shape | label in set, probability 0–1, explanation list of ≤ 10 items |
| Unknown classifier name | clear error or default (document which) |
| 50,000-character text | within the time limit |
| Determinism | same input gives same output |
| Network access during `predict` | none |
| Metadata and hashes | validates; tampered file rejected |
| Load time and memory | recorded for the controller's memory guard |

## 10. Backend tests for this module
| Test | Expected |
|---|---|
| Deploy a candidate with `passed:false` | 422 |
| Two simultaneous deploys | second 409 |
| Deploy with three workers (stub versions `stub-1` → `stub-2`) | all report the new version; jobs in flight finish on the old |
| Worker dies during draining | dropped from the readiness set after heartbeat timeout |
| Readiness timeout | deploy `failed`, old version still active |
| Rollback | previous version active again |
| New worker mid-deploy | included, loads the target |
| Retrain with fewer approved items than *N* | 409 |

## 11. Done checklist
- [ ] `Predictor` interface, loader and stub in place; `PREDICTOR=stub` runs everything
- [ ] Registry, `system` pointer and admin endpoints
- [ ] Drain-switch-rollback verified with multiple workers
- [ ] Retrain request published; registry updates accepted from the ML side
- [ ] Contract test-suite ready for the ML hand-over
