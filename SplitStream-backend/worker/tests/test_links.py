import socket
import pytest
from worker.links import analyse_links, extract_urls_from_text

def test_no_network_access_guard(monkeypatch):
    def no_connect(*args, **kwargs):
        raise AssertionError("Network socket called in link checker!")
    monkeypatch.setattr(socket, "socket", no_connect)
    monkeypatch.setattr(socket, "getaddrinfo", no_connect)

    res = analyse_links(["http://example.com/test", "http://192.168.1.1/admin"])
    assert res["total"] == 2

def test_ip_host_standard():
    res = analyse_links(["http://192.168.0.5/login"])
    assert res["summary"] == "warning"
    assert len(res["items"]) == 1
    item = res["items"][0]
    assert "ip_host" in item["indicators"]
    assert item["severity"] == "high"

def test_ip_host_hex_and_decimal():
    res1 = analyse_links(["http://0x7f.0.0.1/"])
    assert "ip_host" in res1["items"][0]["indicators"]

    res2 = analyse_links(["http://2130706433/"])
    assert "ip_host" in res2["items"][0]["indicators"]

def test_userinfo_in_url():
    res = analyse_links(["http://paypal.com@evil.example/"])
    assert "userinfo_in_url" in res["items"][0]["indicators"]
    assert res["items"][0]["severity"] == "high"

def test_unusual_encoding():
    res = analyse_links(["http://xn--80ak6aa92e.com"])
    assert "unusual_encoding" in res["items"][0]["indicators"]
    assert res["items"][0]["severity"] in ("medium", "high")

def test_curated_warning_list():
    res = analyse_links(["https://sub.evil.example/login"])
    assert "curated_warning_list" in res["items"][0]["indicators"]
    assert res["items"][0]["severity"] == "high"

def test_clean_url():
    res = analyse_links(["https://example.com"])
    assert res["summary"] == "none_found"
    assert res["items"][0]["severity"] == "none"
    assert len(res["items"][0]["indicators"]) == 0

def test_display_mismatch():
    res = analyse_links(
        urls=["https://evil.example/login"],
        anchor_pairs=[{"href": "https://evil.example/login", "text": "Click here to login to paypal.com"}]
    )
    assert res["summary"] == "warning"
    item = res["items"][0]
    assert "display_mismatch" in item["indicators"]
    assert item["severity"] in ("medium", "high")

def test_no_urls():
    res = analyse_links([])
    assert res["summary"] == "no_links"
    assert res["items"] == []
    assert res["total"] == 0

def test_url_cap_at_100():
    lots_of_urls = [f"https://example{i}.org/page" for i in range(500)]
    res = analyse_links(lots_of_urls)
    assert res["total"] == 500
    assert len(res["items"]) == 100
