# Core Module 08 — Link Checker (Rule-Based)

## 1. Purpose
Produce a **separate** result about suspicious links in an email, using fixed rules, without ever opening a link. This is a normal application feature, not Machine Learning.

## 2. Responsibilities / Non-goals
**Does:** extract and parse URLs, apply documented indicator rules and a curated warning list, assign severity, summarise.
**Does not:** fetch pages, resolve DNS, follow redirects, scan attachments, change the spam label, or claim a link is safe.

## 3. Interface (`worker/links.py`)
```python
def analyse_links(urls: list[str], anchor_pairs: list[dict] | None = None, body_text: str = "") -> dict:
    # returns {"summary": "warning"|"none_found"|"no_links",
    #          "items": [{"url": str, "indicators": [str], "severity": "high"|"medium"|"low"|"none"}],
    #          "total": int}
```
Called by the worker (module 06). Also unit-testable on its own.

## 4. Extraction
Sources: URLs captured at ingestion (module 02: anchor `href`s and plain-text URLs) plus a regex pass over the body: `(?i)\b(?:https?://|www\.)[^\s<>"']+`. Trim trailing punctuation, deduplicate, cap at 100 URLs per email (record the true total). Parse with `urllib.parse.urlsplit` in try/except; unparsable URLs get indicator `malformed_url` (low).

## 5. Documented indicator list (`shared/link_indicators.json`)
| ID | Rule | Severity |
|---|---|---|
| `ip_host` | host is an IP address (`ipaddress`), including decimal, hex or octal forms such as `2130706433`, `0x7f.0.0.1` | high |
| `userinfo_in_url` | `user@host` form that hides the real host | high |
| `curated_warning_list` | host or registered-domain suffix is in the curated list | high |
| `unusual_encoding` | > 30% percent-encoded path characters, encoded `@` or dots in the host, mixed-script host, or punycode (`xn--`) | medium |
| `display_mismatch` | HTML anchor text shows a different domain than its `href` | medium |
| `url_shortener` | domain in the documented shortener list | low |
| `nonstandard_port` | port not 80 or 443 | low |
| `many_subdomains` | four or more labels before the registered part | low |
| `malformed_url` | cannot be parsed | low |
The exact lists and thresholds live in the JSON file under version control. Evaluators must be able to reproduce results from the documentation.

### Curated warning list
A JSON/text list of domains the team maintains from permitted sources; record the source and date for each entry. Match by exact host or domain suffix. State in the report that it is small and not exhaustive.

## 6. Output rules
- Item severity = highest severity of its indicators; `none` when no indicator fired.
- `summary = "warning"` if any item has at least one indicator; `none_found` if links exist but none fired; `no_links` otherwise.
- Never output a "safe" value.
- Truncate URLs to 2,000 characters for storage; keep full count in `total`.
- Link results never change the label, and the label never changes link results. They are stored and displayed separately.

## 7. Safety rules
- No outbound network use anywhere in this module. A unit test replaces `socket` and `requests` with functions that raise if called.
- Treat URL text as untrusted data: no `eval`, no shell formatting.
- Store URLs as plain strings (the frontend shows them as non-clickable text).

## 8. Tests
| Input | Expected |
|---|---|
| `http://192.168.0.5/login` | `ip_host`, high |
| `http://0x7f.0.0.1/` and `http://2130706433/` | `ip_host` |
| `http://paypal.com@evil.example/` | `userinfo_in_url` |
| `http://xn--80ak6aa92e.com` | `unusual_encoding` |
| URL on the warning list | `curated_warning_list` |
| `https://example.com` | no indicators, `none_found` |
| Anchor text `paypal.com`, href `evil.example` | `display_mismatch` |
| Email with no URLs | `no_links` |
| 500 URLs | capped to 100, `total` = 500 |
| Any use of network functions | test fails |

## 9. Done checklist
- [ ] Rules implemented exactly as listed in the JSON file
- [ ] Output separate from the label
- [ ] No network access by construction (tested)
- [ ] Indicator list and curated list documented for the report
