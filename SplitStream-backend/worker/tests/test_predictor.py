import pytest
from worker.predictor_api import load_predictor, Prediction

def test_stub_predictor_normal_english():
    predictor = load_predictor("stub", "", "stub-1")
    pred = predictor.predict("Exclusive Offer", "Congratulations you won a free prize! Click here now.")
    assert isinstance(pred, Prediction)
    assert pred.label in ("spam", "not_spam")
    assert 0.0 <= pred.probability <= 1.0
    assert pred.low_information is False
    assert len(pred.explanation.get("features", [])) <= 10
    assert pred.label == "spam"

def test_stub_predictor_bengali_spam():
    predictor = load_predictor("stub", "", "stub-1")
    pred = predictor.predict("পুরস্কার বিজয়ী", "আপনি লটারিতে বিজয়ী হয়েছেন এবং বড় পুরস্কার জিতেছেন।")
    assert pred.label == "spam"
    assert pred.probability >= 0.5

def test_stub_predictor_short_low_information():
    predictor = load_predictor("stub", "", "stub-1")
    pred = predictor.predict("", "ok")
    assert pred.low_information is True
    assert pred.label == "not_spam"

def test_stub_predictor_fail_flag():
    predictor = load_predictor("stub", "", "stub-1")
    with pytest.raises(RuntimeError):
        predictor.predict("Test", "This contains __fail__ to test error handling")

def test_stub_determinism():
    predictor = load_predictor("stub", "", "stub-1")
    text = "Important meeting tomorrow at 10 AM regarding project deliverables."
    p1 = predictor.predict("Meeting", text)
    p2 = predictor.predict("Meeting", text)
    assert p1.label == p2.label
    assert p1.probability == p2.probability
    assert p1.explanation == p2.explanation
