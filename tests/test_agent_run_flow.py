#!/usr/bin/env python3
"""
Paytato Agent Run Flow Test

This test covers the 3-step agent lifecycle:
1. Agent start endpoint
2. Wait 1 minute (simulating shopping)
3. Submit payment request
4. Wait for approval
5. Complete purchase

Run this after starting the dev servers:
  - npx convex dev
  - npm run dev

Usage:
  python3 test_agent_run_flow.py          # Normal run (may resume existing)
  python3 test_agent_run_flow.py --fresh  # Force fresh run (abandon existing)
"""

import subprocess
import json
import time
import sys
import os
from typing import Optional, Dict, Any, Tuple

# Configuration
BASE_URL = os.getenv("CONVEX_URL", "https://fortunate-tern-109.convex.site")
API_BASE = f"{BASE_URL}/api/v1"

# Test agent API key
AGENT_API_KEY = "ptk_ZWJmLk3MyyJJ8i687oXOi5LToDqUU7zd"

# Timing settings
SHOPPING_DELAY = 60  # seconds to wait before submitting request
APPROVAL_TIMEOUT = 180  # seconds to wait for approval
POLL_INTERVAL = 5


def run_curl(
    method: str, endpoint: str, data: Optional[Dict[str, Any]] = None
) -> Tuple[int, Dict[str, Any]]:
    """Run a curl command and return (status_code, response_data)"""
    url = f"{API_BASE}{endpoint}"

    cmd = ["curl", "-s", "-w", "\n%{http_code}", "-X", method]
    cmd.extend(["-H", f"Authorization: Bearer {AGENT_API_KEY}"])
    cmd.extend(["-H", "Content-Type: application/json"])

    if data is not None:
        cmd.extend(["-d", json.dumps(data)])

    cmd.append(url)

    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        lines = result.stdout.strip().split("\n")
        status_code = int(lines[-1])
        response_body = "\n".join(lines[:-1])

        try:
            response_data = json.loads(response_body) if response_body else {}
        except json.JSONDecodeError:
            response_data = {"raw": response_body}

        return status_code, response_data
    except subprocess.TimeoutExpired:
        return 0, {"error": "Request timed out"}
    except Exception as e:
        return 0, {"error": str(e)}


def start_agent_run(force: bool = False) -> Tuple[Optional[str], Optional[str]]:
    """Step 1: Start agent run"""
    print("\n" + "=" * 60)
    print("STEP 1: START AGENT RUN")
    print("=" * 60)

    run_id = f"run_{int(time.time() * 1000)}"
    payload = {"run_id": run_id}

    if force:
        payload["force"] = True
        print(f"Starting FRESH run (force=true): {run_id}")
    else:
        print(f"Requesting agent run: {run_id}")

    status, response = run_curl("POST", "/agent-runs/start", payload)

    if status == 200:
        server_run_id = response.get("runId")
        run_status = response.get("status")
        intent_id = response.get("intentId")

        if run_status == "resumed":
            print(f"Resumed existing run: {server_run_id}")
            print(f"  Run status: {response.get('runStatus')}")
            if intent_id:
                print(f"  Existing intent: {intent_id}")
            return server_run_id, intent_id
        else:
            print(f"New run started: {server_run_id}")
            return server_run_id, None
    else:
        print(f"Failed to start run (HTTP {status})")
        print(f"Response: {json.dumps(response, indent=2)}")
        return None, None


def simulate_shopping():
    """Step 2: Simulate agent shopping (wait period)"""
    print("\n" + "=" * 60)
    print("STEP 2: SIMULATING SHOPPING")
    print("=" * 60)
    print(f"Agent is browsing and adding items to cart...")
    print(f"Waiting {SHOPPING_DELAY} seconds...")

    for remaining in range(SHOPPING_DELAY, 0, -10):
        print(f"  {remaining} seconds remaining...")
        time.sleep(min(10, remaining))

    print("Shopping complete! Ready to submit payment request.")


def submit_intent(run_id: str) -> Optional[str]:
    """Step 3: Submit payment intent"""
    print("\n" + "=" * 60)
    print("STEP 3: SUBMIT PAYMENT REQUEST")
    print("=" * 60)

    intent_id = run_id
    payload = {
        "intent_id": intent_id,
        "run_id": run_id,
        "items": [
            {
                "name": "Test Item",
                "qty": 1,
                "unit_price_cents": 200,
                "currency": "USD",
            }
        ],
        "total_amount_cents": 200,
        "currency": "USD",
        "payment_link": "https://example.com/pay",
        "payment_link_type": "checkout",
        "merchant": {"name": "Test Merchant", "domain": "example.com"},
        "callback_url": "https://webhook.site/test-callback-endpoint",
    }

    print(f"Submitting intent for run: {run_id}")
    status, response = run_curl("POST", "/intents", payload)

    if status == 200:
        intent_id = response.get("intentId")
        print(f"Intent created: {intent_id}")
        print(f"Status: {response.get('status')}")
        return intent_id
    else:
        print(f"Failed to submit intent (HTTP {status})")
        print(f"Response: {json.dumps(response, indent=2)}")
        return None


def wait_for_approval(intent_id: str) -> bool:
    """Step 4: Wait for manual approval"""
    print("\n" + "=" * 60)
    print("STEP 4: WAIT FOR APPROVAL")
    print("=" * 60)
    print("Check your email and approve the request!")
    print(f"Intent ID: {intent_id}")
    print(f"Timeout: {APPROVAL_TIMEOUT} seconds")

    start_time = time.time()

    while time.time() - start_time < APPROVAL_TIMEOUT:
        status, response = run_curl("GET", f"/intents/{intent_id}")

        if status == 200:
            intent_status = response.get("status")
            elapsed = int(time.time() - start_time)
            print(f"[{elapsed}s] Status: {intent_status}")

            if intent_status == "approved":
                print("Request APPROVED!")
                return True
            elif intent_status in ["cancelled", "expired", "payment_failed"]:
                print(f"Intent ended with status: {intent_status}")
                return False
        else:
            print(f"Failed to get status (HTTP {status})")

        time.sleep(POLL_INTERVAL)

    print("Approval timeout reached")
    return False


def complete_purchase(intent_id: str) -> bool:
    """Step 5: Complete purchase"""
    print("\n" + "=" * 60)
    print("STEP 5: COMPLETE PURCHASE")
    print("=" * 60)

    payload = {
        "metadata": {
            "payment_method": "playwright",
            "transaction_reference": f"txn_{int(time.time())}",
            "completed_at": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
    }

    status, response = run_curl("POST", f"/intents/{intent_id}/complete", payload)

    if status == 200:
        print("Purchase completed!")
        print(f"Status: {response.get('status')}")
        print(f"Spent: ${response.get('spentAmountCents', 0) / 100:.2f}")
        return True
    else:
        print(f"Failed to complete purchase (HTTP {status})")
        print(f"Response: {json.dumps(response, indent=2)}")
        return False


def main():
    # Check for --fresh flag
    force_fresh = "--fresh" in sys.argv

    print("\n" + "=" * 60)
    print("PAYTATO AGENT RUN FLOW TEST")
    print("=" * 60)
    print(f"API Base: {API_BASE}")
    print(f"Shopping delay: {SHOPPING_DELAY} seconds")
    if force_fresh:
        print("Mode: FRESH (abandoning any existing run)")
    else:
        print("Mode: Normal (may resume existing run)")
        print("  Tip: Use --fresh to force a new run")

    if AGENT_API_KEY == "pt_live_YOUR_AGENT_API_KEY_HERE":
        print("Please update AGENT_API_KEY in this script!")
        sys.exit(1)

    # Step 1: Start run
    run_id, existing_intent_id = start_agent_run(force=force_fresh)
    if not run_id:
        return 1

    # Step 2 & 3: Either resume or do shopping + submit
    if existing_intent_id and not force_fresh:
        print("\n" + "=" * 60)
        print("RESUMING EXISTING FLOW")
        print("=" * 60)
        print(f"Using existing intent: {existing_intent_id}")
        intent_id = existing_intent_id
    else:
        # Step 2: Simulate shopping
        simulate_shopping()

        # Step 3: Submit intent
        intent_id = submit_intent(run_id)
        if not intent_id:
            return 1

    # Step 4: Wait for approval
    approved = wait_for_approval(intent_id)
    if not approved:
        return 1

    # Step 5: Complete purchase
    completed = complete_purchase(intent_id)

    print("\n" + "=" * 60)
    if completed:
        print("FLOW COMPLETE: SUCCESS")
        return 0
    else:
        print("FLOW COMPLETE: FAILED")
        return 1


if __name__ == "__main__":
    sys.exit(main())
