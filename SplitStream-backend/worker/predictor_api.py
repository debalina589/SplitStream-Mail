import os
import json
import hashlib
from dataclasses import dataclass
from typing import Protocol, Optional, List, Dict, Any

@dataclass
class Prediction:
    label: str                      # "spam" | "not_spam"
    probability: float              # probability of SPAM, 0.0–1.0
    explanation: Dict[str, Any]     # {"method": str, "features": [{"term": str, "contribution": float}]}
    low_information: bool = False   # True when text was too short/empty to judge

class Predictor(Protocol):
    version: str
    classifiers: List[str]
    default_classifier: str
    def predict(self, subject: str, body: str, classifier: Optional[str] = None) -> Prediction: ...

def verify_artifact_hashes(version_dir: str, metadata: Dict[str, Any]) -> bool:
    files = metadata.get("files", {})
    for filename, expected_hash in files.items():
        file_path = os.path.join(version_dir, filename)
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Missing artifact file: {filename}")
        with open(file_path, "rb") as f:
            computed_hash = hashlib.sha256(f.read()).hexdigest()
            if computed_hash.lower() != expected_hash.lower():
                raise ValueError(f"Hash mismatch for {filename}: expected {expected_hash}, got {computed_hash}")
    return True

def load_predictor(kind: str, model_dir: str, version: str) -> Predictor:
    if kind == "stub":
        from .predictors.stub_predictor import StubPredictor
        return StubPredictor(version=version)
    elif kind == "ml":
        version_dir = os.path.join(model_dir, version)
        meta_path = os.path.join(version_dir, "metadata.json")
        if not os.path.exists(meta_path):
            raise FileNotFoundError(f"Metadata not found for version {version} at {meta_path}")
        with open(meta_path, "r", encoding="utf-8") as f:
            metadata = json.load(f)
        verify_artifact_hashes(version_dir, metadata)

        # Try to import ML team's ml_predictor
        try:
            from .predictors.ml_predictor import MLPredictor
            return MLPredictor(version=version, model_dir=version_dir, metadata=metadata)
        except ImportError:
            raise NotImplementedError("MLPredictor package not installed yet. Please use PREDICTOR=stub")
    else:
        raise ValueError(f"Unknown predictor kind: {kind}")
