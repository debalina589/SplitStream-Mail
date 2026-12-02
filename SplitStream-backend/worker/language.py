import re

BENGALI_RANGE = (0x0980, 0x09FF)
DEVANAGARI_RANGE = (0x0900, 0x097F)

def detect_language(subject: str = "", body: str = "") -> str:
    text = f"{subject or ''} {body or ''}"
    bn_count = 0
    hi_count = 0
    en_count = 0
    
    for ch in text:
        cp = ord(ch)
        if BENGALI_RANGE[0] <= cp <= BENGALI_RANGE[1]:
            bn_count += 1
        elif DEVANAGARI_RANGE[0] <= cp <= DEVANAGARI_RANGE[1]:
            hi_count += 1
        elif ('a' <= ch <= 'z') or ('A' <= ch <= 'Z'):
            en_count += 1

    total_letters = bn_count + hi_count + en_count
    if total_letters < 10:
        return "unknown"

    bn_pct = bn_count / total_letters
    hi_pct = hi_count / total_letters
    en_pct = en_count / total_letters

    if bn_pct >= 0.8:
        return "bn"
    if hi_pct >= 0.8:
        return "hi"
    if en_pct >= 0.8:
        return "en"

    # If two scripts each >= 20%
    scripts_above_20 = sum([1 for p in (bn_pct, hi_pct, en_pct) if p >= 0.20])
    if scripts_above_20 >= 2:
        return "mixed"

    # Default to dominant or unknown
    if bn_pct > hi_pct and bn_pct > en_pct:
        return "bn"
    if hi_pct > bn_pct and hi_pct > en_pct:
        return "hi"
    if en_pct > bn_pct and en_pct > hi_pct:
        return "en"

    return "unknown"
