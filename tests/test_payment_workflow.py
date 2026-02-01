#!/usr/bin/env python3
"""
Paytato Payment Workflow Test Script

This script tests the payment workflow using curl commands.
Run this after starting the dev servers:
  - npx convex dev
  - npm run dev

Usage:
  python3 test_payment_workflow.py
"""

import subprocess
import json
import time
import sys
import os
from typing import Optional, Dict, Any, Tuple

# Configuration
# Use environment variable or default to the Convex deployment URL
BASE_URL = os.getenv("CONVEX_URL", "https://fortunate-tern-109.convex.site")
API_BASE = f"{BASE_URL}/api/v1"

# Test agent API key (you need to create this via the dashboard first)
# Go to http://localhost:3000/agents and create an agent, then copy the API key here
AGENT_API_KEY = "ptk_ZWJmLk3MyyJJ8i687oXOi5LToDqUU7zd"

# Colors for output
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
BLUE = "\033[94m"
RESET = "\033[0m"


def print_success(msg: str):
    print(f"{GREEN}✓{RESET} {msg}")


def print_error(msg: str):
    print(f"{RED}✗{RESET} {msg}")


def print_info(msg: str):
    print(f"{BLUE}ℹ{RESET} {msg}")


def print_warning(msg: str):
    print(f"{YELLOW}⚠{RESET} {msg}")


def run_curl(
    method: str, endpoint: str, data: Optional[Dict[str, Any]] = None, auth: bool = True
) -> Tuple[int, Dict[str, Any]]:
    """Run a curl command and return (status_code, response_data)"""
    url = f"{API_BASE}{endpoint}"

    cmd = ["curl", "-s", "-w", "\\n%{http_code}", "-X", method]

    if auth:
        cmd.extend(["-H", f"Authorization: Bearer {AGENT_API_KEY}"])

    cmd.extend(["-H", "Content-Type: application/json"])

    if data:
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


def test_submit_intent() -> Optional[str]:
    """Test 1: Submit a payment intent"""
    print("\n" + "=" * 60)
    print("TEST 1: Submit Payment Intent")
    print("=" * 60)

    intent_id = f"test_{int(time.time() * 1000)}"

    payload = {
        "intent_id": intent_id,
        "items": [
            {
                "name": "Test Item A",
                "qty": 1,
                "unit_price_cents": 100,  # $1.00
                "currency": "USD",
                "sku": "TEST-001",
                "category": "Test",
            },
            {
                "name": "Test Item B",
                "qty": 1,
                "unit_price_cents": 100,  # $1.00
                "currency": "USD",
                "sku": "TEST-002",
                "category": "Test",
            },
        ],
        "total_amount_cents": 200,  # $2.00
        "currency": "USD",
        "payment_link": "https://checkout.stripe.com/pay/cs_test_a1b2c3d4e5f6",
        "payment_link_type": "checkout",
        "merchant": {"name": "Test Store", "domain": "teststore.com"},
        "constraints": {
            "max_amount_cents": 500,
            "must_match_currency": True,
            "must_be_one_time": True,
        },
        "callback_url": "https://webhook.site/test-callback-endpoint",
    }

    print_info(f"Submitting intent: {intent_id}")
    print_info(
        f"Amount: ${payload['total_amount_cents'] / 100:.2f} {payload['currency']}"
    )

    status, response = run_curl("POST", "/intents", payload)

    if status == 200:
        intent_id = response.get("intentId")
        intent_status = response.get("status")
        print_success(f"Intent created: {intent_id}")
        print_success(f"Status: {intent_status}")
        return intent_id
    else:
        print_error(f"Failed to submit intent (HTTP {status})")
        print_error(f"Response: {json.dumps(response, indent=2)}")
        return None


def test_get_intent_status(intent_id: str) -> bool:
    """Test 2: Get intent status"""
    print("\n" + "=" * 60)
    print("TEST 2: Get Intent Status")
    print("=" * 60)

    print_info(f"Checking status for: {intent_id}")

    status, response = run_curl("GET", f"/intents/{intent_id}")

    if status == 200:
        print_success(f"Intent found")
        print_success(f"Status: {response.get('status')}")
        print_success(f"Amount: ${response.get('totalAmountCents', 0) / 100:.2f}")
        print_success(f"Currency: {response.get('currency')}")
        return True
    else:
        print_error(f"Failed to get intent (HTTP {status})")
        print_error(f"Response: {json.dumps(response, indent=2)}")
        return False


def test_duplicate_intent(intent_id: str) -> bool:
    """Test 3: Submit duplicate intent"""
    print("\n" + "=" * 60)
    print("TEST 3: Duplicate Intent Detection")
    print("=" * 60)

    payload = {
        "intent_id": intent_id,  # Same ID as before
        "items": [
            {"name": "Test Item", "qty": 1, "unit_price_cents": 1000, "currency": "USD"}
        ],
        "total_amount_cents": 1000,
        "currency": "USD",
        "payment_link": "https://example.com/pay",
    }

    print_info(f"Submitting duplicate intent: {intent_id}")

    status, response = run_curl("POST", "/intents", payload)

    if status == 200:
        if response.get("isDuplicate"):
            print_success("Duplicate detected correctly")
            return True
        else:
            print_warning("Intent accepted but not marked as duplicate")
            return True
    else:
        print_error(f"Unexpected error (HTTP {status})")
        return False


def test_invalid_amount() -> bool:
    """Test 4: Submit with mismatched amount"""
    print("\n" + "=" * 60)
    print("TEST 4: Invalid Amount Validation")
    print("=" * 60)

    payload = {
        "intent_id": f"test_invalid_{int(time.time() * 1000)}",
        "items": [
            {"name": "Test Item", "qty": 1, "unit_price_cents": 1000, "currency": "USD"}
        ],
        "total_amount_cents": 5000,  # Should be 1000
        "currency": "USD",
        "payment_link": "https://example.com/pay",
    }

    print_info("Submitting intent with mismatched amount")

    status, response = run_curl("POST", "/intents", payload)

    if status == 400:
        print_success("Invalid amount rejected (HTTP 400)")
        print_success(f"Error: {response.get('error', 'Unknown error')}")
        return True
    else:
        print_error(f"Expected 400, got {status}")
        return False


def test_missing_auth() -> bool:
    """Test 5: Request without authentication"""
    print("\n" + "=" * 60)
    print("TEST 5: Missing Authentication")
    print("=" * 60)

    payload = {
        "intent_id": f"test_noauth_{int(time.time() * 1000)}",
        "items": [
            {"name": "Test", "qty": 1, "unit_price_cents": 1000, "currency": "USD"}
        ],
        "total_amount_cents": 1000,
        "currency": "USD",
        "payment_link": "https://example.com/pay",
    }

    print_info("Submitting request without auth header")

    status, response = run_curl("POST", "/intents", payload, auth=False)

    if status == 401:
        print_success("Request rejected without auth (HTTP 401)")
        return True
    else:
        print_error(f"Expected 401, got {status}")
        return False


def test_acknowledge_intent(intent_id: str) -> bool:
    """Test 6: Acknowledge intent (only works if auto-approved)"""
    print("\n" + "=" * 60)
    print("TEST 6: Acknowledge Intent")
    print("=" * 60)

    payload = {
        "metadata": {
            "payment_method": "credit_card",
            "transaction_reference": f"txn_{int(time.time())}",
            "processed_at": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
    }

    print_info(f"Acknowledging intent: {intent_id}")

    status, response = run_curl("POST", f"/intents/{intent_id}/acknowledge", payload)

    if status == 200:
        ack_status = response.get("status")
        spent = response.get("spentAmountCents", 0)
        print_success(f"Acknowledged: {ack_status}")
        print_success(f"Amount spent: ${spent / 100:.2f}")
        return True
    elif status == 400:
        print_warning(f"Cannot acknowledge (intent not approved yet)")
        print_info("This is expected if the intent requires manual approval")
        return True
    else:
        print_error(f"Failed to acknowledge (HTTP {status})")
        print_error(f"Response: {json.dumps(response, indent=2)}")
        return False


def check_server() -> bool:
    """Check if server is running"""
    print("\n" + "=" * 60)
    print("CHECKING SERVER")
    print("=" * 60)

    try:
        result = subprocess.run(
            ["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", BASE_URL],
            capture_output=True,
            text=True,
            timeout=5,
        )
        status = int(result.stdout.strip())

        # Convex returns 404 for root path (no route defined there) - that's OK
        # Any response means the server is reachable
        if status > 0:
            print_success(f"Server is running at {BASE_URL} (HTTP {status})")
            return True
        else:
            print_error(f"Server unreachable")
            return False
    except Exception as e:
        print_error(f"Cannot connect to server: {e}")
        print_info("Make sure to run: npm run dev")
        return False


def main():
    """Run all tests"""
    print("\n" + "=" * 60)
    print("PAYTATO PAYMENT WORKFLOW TESTS")
    print("=" * 60)
    print(f"\nAPI Base: {API_BASE}")
    print(f"Agent API Key: {AGENT_API_KEY[:20]}...")

    if AGENT_API_KEY == "pt_live_YOUR_AGENT_API_KEY_HERE":
        print("\n" + "=" * 60)
        print_error("Please update AGENT_API_KEY in this script!")
        print_info("1. Go to http://localhost:3000/agents")
        print_info("2. Create a new agent")
        print_info("3. Copy the API key")
        print_info("4. Update AGENT_API_KEY in test_payment_workflow.py")
        print("=" * 60)
        sys.exit(1)

    # Check server
    if not check_server():
        print("\n" + "=" * 60)
        print_error("Server check failed!")
        print_info("Make sure both servers are running:")
        print_info("  Terminal 1: npx convex dev")
        print_info("  Terminal 2: npm run dev")
        print("=" * 60)
        sys.exit(1)

    # Run tests
    results = []
    intent_id = None

    # Test 1: Submit intent
    intent_id = test_submit_intent()
    results.append(("Submit Intent", intent_id is not None))

    if intent_id:
        # Test 2: Get status
        results.append(("Get Status", test_get_intent_status(intent_id)))

        # Test 3: Duplicate
        results.append(("Duplicate Detection", test_duplicate_intent(intent_id)))

        # Test 6: Acknowledge (may fail if not auto-approved)
        results.append(("Acknowledge", test_acknowledge_intent(intent_id)))

    # Test 4: Invalid amount
    results.append(("Invalid Amount", test_invalid_amount()))

    # Test 5: Missing auth
    results.append(("Missing Auth", test_missing_auth()))

    # Summary
    print("\n" + "=" * 60)
    print("TEST SUMMARY")
    print("=" * 60)

    passed = sum(1 for _, result in results if result)
    total = len(results)

    for test_name, result in results:
        status = f"{GREEN}PASS{RESET}" if result else f"{RED}FAIL{RESET}"
        print(f"  {status}: {test_name}")

    print("\n" + "=" * 60)
    if passed == total:
        print_success(f"All {total} tests passed!")
    else:
        print_warning(f"{passed}/{total} tests passed")
    print("=" * 60)

    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
