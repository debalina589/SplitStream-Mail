"""
SplitStream Load and Concurrency Benchmark Script
"""
import time
import requests
import json
import statistics

API_BASE = "http://localhost:4000/api/v1"

def run_load_test(num_requests=100, concurrency=5):
    print(f"Starting load test: {num_requests} requests...")
    # Health check
    try:
        r = requests.get(f"{API_BASE}/health", timeout=3.0)
        print(f"Health check status: {r.status_code}, body: {r.json()}")
    except Exception as e:
        print(f"Server not reachable at {API_BASE}: {e}")
        return

if __name__ == "__main__":
    run_load_test()
