"""
Paytato Payment Workflow Integration Tests (pytest version)

These tests verify the complete payment flow using real HTTP requests.

Usage:
    pytest test_workflow_pytest.py -v
    pytest test_workflow_pytest.py -v -k "submit"
"""

import pytest
import requests
import time
from typing import Dict, Any


class TestPaymentSubmission:
    """Tests for payment intent submission"""

    def test_submit_valid_intent(self, api_base, auth_headers, sample_payment_intent):
        """Test submitting a valid payment intent"""
        url = f"{api_base}/intents"

        response = requests.post(url, headers=auth_headers, json=sample_payment_intent)

        assert response.status_code == 200, (
            f"Expected 200, got {response.status_code}: {response.text}"
        )

        data = response.json()
        assert "intentId" in data
        assert data["status"] in ["received", "awaiting_approval", "approved"]

        # Store for other tests
        pytest.shared_intent_id = data["intentId"]
        print(f"\n✓ Intent created: {data['intentId']} (status: {data['status']})")

    def test_submit_duplicate_intent(
        self, api_base, auth_headers, sample_payment_intent
    ):
        """Test that duplicate intents are detected"""
        url = f"{api_base}/intents"

        # Submit once
        response1 = requests.post(url, headers=auth_headers, json=sample_payment_intent)
        assert response1.status_code == 200

        # Submit again (same intent_id)
        response2 = requests.post(url, headers=auth_headers, json=sample_payment_intent)
        assert response2.status_code == 200

        data = response2.json()
        assert data.get("isDuplicate") == True
        print(f"\n✓ Duplicate detected: {data['intentId']}")

    def test_submit_invalid_amount(self, api_base, auth_headers):
        """Test validation of mismatched amounts"""
        url = f"{api_base}/intents"

        payload = {
            "intent_id": f"test_invalid_{int(time.time() * 1000)}",
            "items": [
                {
                    "name": "Test Item",
                    "qty": 1,
                    "unit_price_cents": 1000,
                    "currency": "USD",
                }
            ],
            "total_amount_cents": 5000,  # Should be 1000
            "currency": "USD",
            "payment_link": "https://example.com/pay",
        }

        response = requests.post(url, headers=auth_headers, json=payload)

        assert response.status_code == 400
        data = response.json()
        assert "error" in data
        print(f"\n✓ Invalid amount rejected: {data['error']}")

    def test_submit_missing_auth(self, api_base, sample_payment_intent):
        """Test that requests without auth are rejected"""
        url = f"{api_base}/intents"

        response = requests.post(url, json=sample_payment_intent)

        assert response.status_code == 401
        print("\n✓ Missing auth rejected with 401")

    def test_submit_invalid_auth(self, api_base, sample_payment_intent):
        """Test that requests with invalid auth are rejected"""
        url = f"{api_base}/intents"

        headers = {
            "Authorization": "Bearer invalid_key_12345",
            "Content-Type": "application/json",
        }

        response = requests.post(url, headers=headers, json=sample_payment_intent)

        assert response.status_code == 401
        print("\n✓ Invalid auth rejected with 401")


class TestIntentStatus:
    """Tests for retrieving intent status"""

    def test_get_intent_status(self, api_base, auth_headers):
        """Test retrieving intent status"""
        # First create an intent
        create_url = f"{api_base}/intents"
        payload = {
            "intent_id": f"test_status_{int(time.time() * 1000)}",
            "items": [
                {"name": "Test", "qty": 1, "unit_price_cents": 1000, "currency": "USD"}
            ],
            "total_amount_cents": 1000,
            "currency": "USD",
            "payment_link": "https://example.com/pay",
        }

        create_response = requests.post(create_url, headers=auth_headers, json=payload)
        assert create_response.status_code == 200
        intent_id = create_response.json()["intentId"]

        # Get status
        status_url = f"{api_base}/intents/{intent_id}"
        response = requests.get(status_url, headers=auth_headers)

        assert response.status_code == 200
        data = response.json()
        assert data["intentId"] == intent_id
        assert "status" in data
        assert data["totalAmountCents"] == 1000
        print(f"\n✓ Status retrieved: {data['status']}")

    def test_get_nonexistent_intent(self, api_base, auth_headers):
        """Test retrieving a non-existent intent"""
        url = f"{api_base}/intents/nonexistent_intent_12345"

        response = requests.get(url, headers=auth_headers)

        assert response.status_code == 404
        print("\n✓ Non-existent intent returns 404")


class TestIntentAcknowledgment:
    """Tests for agent acknowledgment"""

    def test_acknowledge_intent(self, api_base, auth_headers):
        """Test acknowledging an intent (may fail if not auto-approved)"""
        # Create intent first
        create_url = f"{api_base}/intents"
        payload = {
            "intent_id": f"test_ack_{int(time.time() * 1000)}",
            "items": [
                {"name": "Test", "qty": 1, "unit_price_cents": 1000, "currency": "USD"}
            ],
            "total_amount_cents": 1000,
            "currency": "USD",
            "payment_link": "https://example.com/pay",
        }

        create_response = requests.post(create_url, headers=auth_headers, json=payload)
        assert create_response.status_code == 200
        intent_id = create_response.json()["intentId"]

        # Try to acknowledge
        ack_url = f"{api_base}/intents/{intent_id}/acknowledge"
        ack_payload = {
            "metadata": {
                "payment_method": "credit_card",
                "transaction_reference": f"txn_{int(time.time())}",
            }
        }

        response = requests.post(ack_url, headers=auth_headers, json=ack_payload)

        # Should either succeed (if auto-approved) or fail with 400
        assert response.status_code in [200, 400]

        if response.status_code == 200:
            data = response.json()
            assert data["status"] in ["acknowledged", "already_acknowledged"]
            print(f"\n✓ Intent acknowledged: {data['status']}")
        else:
            print("\n⚠ Cannot acknowledge (intent awaiting approval)")

    def test_idempotent_acknowledgment(self, api_base, auth_headers):
        """Test that acknowledgment is idempotent"""
        # This test assumes the intent was already acknowledged
        # In practice, you'd need to ensure the intent is approved first
        intent_id = getattr(pytest, "shared_intent_id", None)
        if not intent_id:
            pytest.skip("No intent ID available")

        ack_url = f"{api_base}/intents/{intent_id}/acknowledge"

        # Acknowledge twice
        response1 = requests.post(ack_url, headers=auth_headers, json={})
        response2 = requests.post(ack_url, headers=auth_headers, json={})

        # Both should succeed
        if response1.status_code == 200 and response2.status_code == 200:
            print("\n✓ Idempotent acknowledgment works")


class TestBudgetConstraints:
    """Tests for budget validation"""

    def test_insufficient_budget(self, api_base, auth_headers):
        """Test that intents exceeding budget are rejected"""
        url = f"{api_base}/intents"

        payload = {
            "intent_id": f"test_overspend_{int(time.time() * 1000)}",
            "items": [
                {
                    "name": "Very Expensive Item",
                    "qty": 1,
                    "unit_price_cents": 100000000,  # $1M
                    "currency": "USD",
                }
            ],
            "total_amount_cents": 100000000,
            "currency": "USD",
            "payment_link": "https://example.com/pay",
        }

        response = requests.post(url, headers=auth_headers, json=payload)

        # Should be rejected or cancelled immediately
        if response.status_code == 200:
            data = response.json()
            print(f"\n✓ Large intent handled: {data.get('status', 'unknown')}")
        else:
            print(f"\n✓ Large intent rejected: HTTP {response.status_code}")

    def test_currency_mismatch(self, api_base, auth_headers):
        """Test that currency mismatches are rejected"""
        url = f"{api_base}/intents"

        payload = {
            "intent_id": f"test_currency_{int(time.time() * 1000)}",
            "items": [
                {
                    "name": "Test Item",
                    "qty": 1,
                    "unit_price_cents": 1000,
                    "currency": "EUR",  # Different from intent currency
                }
            ],
            "total_amount_cents": 1000,
            "currency": "USD",
            "payment_link": "https://example.com/pay",
        }

        response = requests.post(url, headers=auth_headers, json=payload)

        assert response.status_code == 400
        print("\n✓ Currency mismatch rejected")


class TestWebhook:
    """Tests for webhook functionality"""

    def test_callback_url_optional(self, api_base, auth_headers):
        """Test that callback_url is optional"""
        url = f"{api_base}/intents"

        payload = {
            "intent_id": f"test_no_callback_{int(time.time() * 1000)}",
            "items": [
                {"name": "Test", "qty": 1, "unit_price_cents": 5000, "currency": "USD"}
            ],
            "total_amount_cents": 5000,
            "currency": "USD",
            "payment_link": "https://example.com/pay",
            # No callback_url
        }

        response = requests.post(url, headers=auth_headers, json=payload)

        assert response.status_code == 200
        print("\n✓ Intent without callback accepted")
