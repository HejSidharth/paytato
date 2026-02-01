#!/usr/bin/env python3
"""
Paytato Approval Flow Test

This test submits a payment intent and waits for manual approval.
Run this, then approve the intent in the dashboard, and watch it complete.

Usage:
  python3 test_approval_flow.py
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
AGENT_API_KEY = "ptk_ZWJmLk3MyyJJ8i687oXOi5LToDqUU7zd"

# How long to wait for approval (seconds)
APPROVAL_TIMEOUT = 180  # 3 minutes
POLL_INTERVAL = 5  # Check every 5 seconds

# Colors
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
BLUE = "\033[94m"
CYAN = "\033[96m"
RESET = "\033[0m"
BOLD = "\033[1m"


def print_success(msg: str):
    print(f"{GREEN}✓{RESET} {msg}")


def print_error(msg: str):
    print(f"{RED}✗{RESET} {msg}")


def print_info(msg: str):
    print(f"{BLUE}ℹ{RESET} {msg}")


def print_warning(msg: str):
    print(f"{YELLOW}⚠{RESET} {msg}")


def print_waiting(msg: str):
    print(f"{CYAN}⏳{RESET} {msg}")


def run_curl(
    method: str, endpoint: str, data: Optional[Dict[str, Any]] = None
) -> Tuple[int, Dict[str, Any]]:
    """Run a curl command and return (status_code, response_data)"""
    url = f"{API_BASE}{endpoint}"
    cmd = ["curl", "-s", "-w", "\\n%{http_code}", "-X", method]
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
    except Exception as e:
        return 0, {"error": str(e)}


def submit_intent() -> Optional[str]:
    """Submit a payment intent and return the intent ID"""
    intent_id = f"approval_test_{int(time.time() * 1000)}"

    payload = {
        "intent_id": intent_id,
        "items": [
            {
                "name": "Approval Test Item",
                "qty": 2,
                "unit_price_cents": 100,
                "currency": "USD",
            }
        ],
        "total_amount_cents": 200,  # $2.00
        "currency": "USD",
        "payment_link": "https://example.com/pay/test",
        "payment_link_type": "checkout",
        "merchant": {"name": "Test Merchant", "domain": "example.com"},
        "callback_url": "https://webhook.site/test",
    }

    print_info(f"Submitting intent: {intent_id}")
    print_info(f"Amount: $2.00 USD")

    status, response = run_curl("POST", "/intents", payload)

    if status == 200:
        convex_id = response.get("intentId")
        print_success(f"Intent created: {convex_id}")
        return convex_id
    else:
        print_error(f"Failed to submit (HTTP {status})")
        print_error(f"Response: {json.dumps(response, indent=2)}")
        return None


def get_intent_status(intent_id: str) -> Optional[str]:
    """Get the current status of an intent"""
    status, response = run_curl("GET", f"/intents/{intent_id}")

    if status == 200:
        return response.get("status")
    return None


def wait_for_approval(intent_id: str) -> bool:
    """Poll for approval status, waiting for manual approval"""
    print("\n" + "=" * 60)
    print(f"{BOLD}WAITING FOR MANUAL APPROVAL{RESET}")
    print("=" * 60)
    print_warning(f"Go to your dashboard and approve this intent!")
    print_info(f"Intent ID: {intent_id}")
    print_info(f"Timeout: {APPROVAL_TIMEOUT} seconds")
    print()

    start_time = time.time()
    last_status = None

    while time.time() - start_time < APPROVAL_TIMEOUT:
        elapsed = int(time.time() - start_time)
        remaining = APPROVAL_TIMEOUT - elapsed

        current_status = get_intent_status(intent_id)

        if current_status != last_status:
            print_info(f"Status changed: {last_status} → {current_status}")
            last_status = current_status

        if current_status == "approved":
            print_success(f"Intent APPROVED after {elapsed}s!")
            return True
        elif current_status == "rejected":
            print_error(f"Intent was REJECTED after {elapsed}s")
            return False
        elif current_status == "acknowledged":
            print_success(f"Intent already ACKNOWLEDGED")
            return True
        elif current_status in ["executed", "completed"]:
            print_success(f"Intent already {current_status.upper()}")
            return True

        # Show countdown
        mins, secs = divmod(remaining, 60)
        print_waiting(
            f"Status: {current_status} | Waiting... {mins}m {secs}s remaining",
        )

        time.sleep(POLL_INTERVAL)

    print_error(f"Timeout after {APPROVAL_TIMEOUT}s - no approval received")
    return False


def acknowledge_intent(intent_id: str) -> bool:
    """Acknowledge the intent after approval"""
    print("\n" + "=" * 60)
    print(f"{BOLD}ACKNOWLEDGING INTENT{RESET}")
    print("=" * 60)

    payload = {
        "metadata": {
            "payment_method": "test_card",
            "transaction_reference": f"txn_{int(time.time())}",
            "processed_at": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "test_run": True,
        }
    }

    print_info(f"Sending acknowledgment for: {intent_id}")

    status, response = run_curl("POST", f"/intents/{intent_id}/acknowledge", payload)

    if status == 200:
        ack_status = response.get("status")
        spent = response.get("spentAmountCents", 0)
        print_success(f"Acknowledged successfully!")
        print_success(f"Final status: {ack_status}")
        print_success(f"Amount spent: ${spent / 100:.2f}")
        return True
    else:
        print_error(f"Acknowledgment failed (HTTP {status})")
        print_error(f"Response: {json.dumps(response, indent=2)}")
        return False


def verify_final_status(intent_id: str) -> bool:
    """Verify the intent reached final state"""
    print("\n" + "=" * 60)
    print(f"{BOLD}VERIFYING FINAL STATUS{RESET}")
    print("=" * 60)

    status, response = run_curl("GET", f"/intents/{intent_id}")

    if status == 200:
        final_status = response.get("status")
        acknowledged_at = response.get("acknowledgedAt")

        print_info(f"Final status: {final_status}")
        print_info(f"Acknowledged at: {acknowledged_at}")

        if final_status in ["acknowledged", "payment_success", "completed"]:
            print_success("Intent completed full lifecycle!")
            return True
        else:
            print_warning(f"Unexpected final status: {final_status}")
            return False
    else:
        print_error(f"Failed to get final status (HTTP {status})")
        return False


def main():
    print("\n" + "=" * 60)
    print(f"{BOLD}PAYTATO APPROVAL FLOW TEST{RESET}")
    print("=" * 60)
    print(f"\nAPI: {API_BASE}")
    print(f"This test waits for manual approval.\n")

    # Step 1: Submit intent
    print("\n" + "=" * 60)
    print(f"{BOLD}STEP 1: SUBMIT INTENT{RESET}")
    print("=" * 60)

    intent_id = submit_intent()
    if not intent_id:
        print_error("Failed to submit intent")
        return 1

    # Step 2: Wait for approval
    approved = wait_for_approval(intent_id)
    if not approved:
        print_error("Approval not received")
        return 1

    # Step 3: Acknowledge
    acknowledged = acknowledge_intent(intent_id)
    if not acknowledged:
        print_error("Acknowledgment failed")
        return 1

    # Step 4: Verify final state
    verified = verify_final_status(intent_id)

    # Summary
    print("\n" + "=" * 60)
    print(f"{BOLD}TEST COMPLETE{RESET}")
    print("=" * 60)

    if verified:
        print_success("Full payment workflow completed successfully!")
        print_success("  1. Intent submitted")
        print_success("  2. Manual approval received")
        print_success("  3. Acknowledgment sent")
        print_success("  4. Budget updated")
        return 0
    else:
        print_error("Test completed with issues")
        return 1


if __name__ == "__main__":
    sys.exit(main())
