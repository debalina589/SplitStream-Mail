import os
import re
import json
import ipaddress
import urllib.parse
from typing import List, Dict, Any, Optional

INDICATORS_FILE = os.path.join(os.path.dirname(__file__), "..", "shared", "link_indicators.json")

def load_indicator_definitions():
    default_shorteners = [
        "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
        "adf.ly", "bit.do", "cutt.ly", "shorturl.at", "tiny.cc", "rb.gy"
    ]
    default_warnings = [
        "evil.example", "phishing-bank.test", "malicious-site.test", "fake-login.test",
        "account-update-security.test", "verify-credentials-now.test"
    ]
    if os.path.exists(INDICATORS_FILE):
        try:
            with open(INDICATORS_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                return (
                    set(data.get("url_shorteners", default_shorteners)),
                    set(data.get("curated_warning_list", default_warnings))
                )
        except Exception:
            pass
    return set(default_shorteners), set(default_warnings)

SHORTENERS, CURATED_WARNINGS = load_indicator_definitions()

SEVERITY_ORDER = {"high": 3, "medium": 2, "low": 1, "none": 0}
INDICATOR_SEVERITY = {
    "ip_host": "high",
    "userinfo_in_url": "high",
    "curated_warning_list": "high",
    "unusual_encoding": "medium",
    "display_mismatch": "medium",
    "url_shortener": "low",
    "nonstandard_port": "low",
    "many_subdomains": "low",
    "malformed_url": "low"
}

def is_ip_host(hostname: str) -> bool:
    if not hostname:
        return False
    # Check standard IPv4 / IPv6
    try:
        ipaddress.ip_address(hostname)
        return True
    except ValueError:
        pass

    # Check decimal / octal / hex representations
    # Decimal (e.g. 2130706433)
    if hostname.isdigit():
        val = int(hostname)
        if 0 <= val <= 0xFFFFFFFF:
            return True

    # Hex (e.g. 0x7f.0.0.1 or 0x7f000001)
    parts = hostname.split('.')
    all_numeric_or_hex = True
    for part in parts:
        try:
            if part.lower().startswith('0x'):
                int(part, 16)
            elif part.startswith('0') and len(part) > 1 and part.isdigit():
                int(part, 8)
            elif part.isdigit():
                int(part, 10)
            else:
                all_numeric_or_hex = False
                break
        except ValueError:
            all_numeric_or_hex = False
            break
    if all_numeric_or_hex and len(parts) in (1, 4):
        return True

    return False

def extract_domain(hostname: str) -> str:
    if not hostname:
        return ""
    host = hostname.lower()
    if ':' in host:
        host = host.split(':')[0]
    return host

def get_registered_domain(host: str) -> str:
    parts = host.split('.')
    if len(parts) >= 2:
        return f"{parts[-2]}.{parts[-1]}"
    return host

def is_curated_warning(host: str) -> bool:
    host = host.lower()
    for warning in CURATED_WARNINGS:
        warning = warning.lower()
        if host == warning or host.endswith(f".{warning}"):
            return True
    return False

def check_display_mismatch(href: str, anchor_text: str) -> bool:
    if not anchor_text or not href:
        return False
    # If anchor text looks like a domain or URL
    anchor_clean = anchor_text.strip().lower()
    # Check if anchor contains domain-like pattern (e.g. paypal.com or http://...)
    domain_match = re.search(r'([a-z0-9\-]+\.[a-z]{2,})', anchor_clean)
    if not domain_match:
        return False
    anchor_domain = domain_match.group(1)

    try:
        parsed = urllib.parse.urlsplit(href if "://" in href else f"http://{href}")
        href_host = extract_domain(parsed.hostname or "")
        if not href_host:
            return False
        # If anchor domain is not contained in href host
        if anchor_domain not in href_host and href_host not in anchor_domain:
            return True
    except Exception:
        pass
    return False

def check_unusual_encoding(parsed: urllib.parse.SplitResult, raw_url: str) -> bool:
    # 1. > 30% percent-encoded path characters
    path = parsed.path
    if path:
        encoded_chars = len(re.findall(r'%[0-9a-fA-F]{2}', path)) * 3
        if len(path) > 5 and (encoded_chars / len(path)) > 0.30:
            return True

    # 2. Punycode host
    if parsed.hostname and "xn--" in parsed.hostname.lower():
        return True

    # 3. Encoded @ or dots in host
    raw_netloc = parsed.netloc
    if "%40" in raw_netloc.lower() or "%2e" in raw_netloc.lower():
        return True

    return False

def analyse_single_url(url: str, anchor_text: Optional[str] = None) -> Dict[str, Any]:
    indicators = []
    cleaned_url = url.strip()
    if len(cleaned_url) > 2000:
        cleaned_url = cleaned_url[:2000]

    try:
        # Guarantee scheme for urlsplit
        split_target = cleaned_url if "://" in cleaned_url else f"http://{cleaned_url}"
        parsed = urllib.parse.urlsplit(split_target)
        host = extract_domain(parsed.hostname or "")
    except Exception:
        return {
            "url": cleaned_url,
            "indicators": ["malformed_url"],
            "severity": "low"
        }

    if not host:
        return {
            "url": cleaned_url,
            "indicators": ["malformed_url"],
            "severity": "low"
        }

    # 1. ip_host
    if is_ip_host(host):
        indicators.append("ip_host")

    # 2. userinfo_in_url
    if parsed.username or parsed.password or ("@" in parsed.netloc):
        indicators.append("userinfo_in_url")

    # 3. curated_warning_list
    if is_curated_warning(host):
        indicators.append("curated_warning_list")

    # 4. unusual_encoding
    if check_unusual_encoding(parsed, cleaned_url):
        indicators.append("unusual_encoding")

    # 5. display_mismatch
    if anchor_text and check_display_mismatch(cleaned_url, anchor_text):
        indicators.append("display_mismatch")

    # 6. url_shortener
    if host in SHORTENERS or any(host.endswith(f".{s}") for s in SHORTENERS):
        indicators.append("url_shortener")

    # 7. nonstandard_port
    if parsed.port and parsed.port not in (80, 443):
        indicators.append("nonstandard_port")

    # 8. many_subdomains (>= 4 subdomain labels before registered domain)
    # e.g. a.b.c.d.example.com has parts [a, b, c, d, example, com] -> len >= 6
    parts = host.split('.')
    if len(parts) >= 6:
        indicators.append("many_subdomains")

    # Determine highest severity
    highest_sev = "none"
    highest_score = 0
    for ind in indicators:
        sev = INDICATOR_SEVERITY.get(ind, "low")
        score = SEVERITY_ORDER.get(sev, 0)
        if score > highest_score:
            highest_score = score
            highest_sev = sev

    return {
        "url": cleaned_url,
        "indicators": indicators,
        "severity": highest_sev
    }

def extract_urls_from_text(text: str) -> List[str]:
    pattern = re.compile(r'(?i)\b(?:https?://|www\.)[^\s<>"\'\)]+')
    matches = pattern.findall(text)
    cleaned = []
    for m in matches:
        m = m.rstrip(".,;:!?)")
        if m and m not in cleaned:
            cleaned.append(m)
    return cleaned

def analyse_links(urls: List[str], anchor_pairs: Optional[List[Dict[str, str]]] = None, body_text: str = "") -> Dict[str, Any]:
    all_urls = list(urls or [])
    anchor_map = {}
    if anchor_pairs:
        for pair in anchor_pairs:
            href = pair.get("href")
            text = pair.get("text")
            if href:
                if href not in all_urls:
                    all_urls.append(href)
                if text:
                    anchor_map[href] = text

    if body_text:
        extracted = extract_urls_from_text(body_text)
        for u in extracted:
            if u not in all_urls:
                all_urls.append(u)

    total_count = len(all_urls)
    if total_count == 0:
        return {
            "summary": "no_links",
            "items": [],
            "total": 0
        }

    # Deduplicate and cap to 100
    seen = set()
    deduped_urls = []
    for u in all_urls:
        if u not in seen:
            seen.add(u)
            deduped_urls.append(u)
        if len(deduped_urls) >= 100:
            break

    items = []
    has_warning = False
    for u in deduped_urls:
        item = analyse_single_url(u, anchor_map.get(u))
        if item["indicators"]:
            has_warning = True
        items.append(item)

    summary = "warning" if has_warning else "none_found"

    return {
        "summary": summary,
        "items": items,
        "total": total_count
    }
