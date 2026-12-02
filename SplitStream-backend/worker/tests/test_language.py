from worker.language import detect_language

def test_detect_english():
    text = "Dear customer, your invoice is ready for download in our portal."
    assert detect_language("", text) == "en"

def test_detect_bengali():
    text = "আপনার একাউন্টে নতুন নোটিফিকেশন এসেছে অনুগ্রহ করে চেক করুন।"
    assert detect_language("জরুরী বিজ্ঞপ্তি", text) == "bn"

def test_detect_hindi():
    text = "आपके खाते में नया विवरण प्राप्त हुआ है कृपया तुरंत जांच करें।"
    assert detect_language("आवश्यक सूचना", text) == "hi"

def test_detect_short_unknown():
    assert detect_language("", "Hi") == "unknown"

def test_detect_mixed():
    text = "Hello friend আপনার একাউন্টে log in করুন to win prize"
    assert detect_language("", text) in ("mixed", "bn", "en")
