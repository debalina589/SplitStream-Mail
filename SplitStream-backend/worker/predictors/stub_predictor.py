import time
from typing import Optional
from ..predictor_api import Prediction

SPAM_WORDS = {
    "prize", "winner", "free", "click", "urgent", "lottery", "offer",
    "claim", "win", "reward", "congratulations", "cash", "bonus", "selected",
    "বিজয়ী", "বিজয়ী", "পুরস্কার", "মুफ्त", "ইনাম", "इनाम", "मुफ्त"
}

class StubPredictor:
    def __init__(self, version: str = "stub-1"):
        self.version = version
        self.classifiers = ["logistic_regression", "naive_bayes"]
        self.default_classifier = "logistic_regression"

    def predict(self, subject: str, body: str, classifier: Optional[str] = None) -> Prediction:
        subject = subject or ""
        body = body or ""

        # Test failure modes
        if "__fail__" in body:
            raise RuntimeError("Artificial failure for test (__fail__)")
        if "__slow__" in body:
            time.sleep(3.0)

        raw_text = f"{subject} {body}"
        text = raw_text.lower()
        cleaned = text.strip()

        if len(cleaned) < 3:
            return Prediction(
                label="not_spam",
                probability=0.10,
                explanation={"method": "stub_keywords", "features": []},
                low_information=True
            )

        # Hits by substring in text (matching the spec in module 07)
        hits = [w for w in SPAM_WORDS if w in text]
        prob = min(0.98, 0.15 + 0.25 * len(hits))
        label = "spam" if prob >= 0.5 else "not_spam"

        feats = [{"term": w, "contribution": 1.0} for w in hits[:10]]
        if label == "not_spam" and not hits:
            # If not spam and has text, show negative contribution for the first word
            words = text.split()
            if words:
                feats.append({"term": words[0], "contribution": -0.5})

        method = f"stub_{classifier or self.default_classifier}"

        return Prediction(
            label=label,
            probability=round(prob, 2),
            explanation={"method": method, "features": feats},
            low_information=False
        )
