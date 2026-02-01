"""
Pytest configuration and shared fixtures for Paytato tests.
"""

import os
import pytest
import requests
import time
from typing import Dict, Any

# Test configuration
# Use environment variable or default to the Convex deployment URL
BASE_URL = os.getenv("CONVEX_URL", "https://fortunate-tern-109.convex.site")
API_BASE = f"{BASE_URL}/api/v1"


@pytest.fixture(scope="session")
def base_url():
    """Returns the base URL for the application"""
    return BASE_URL


@pytest.fixture(scope="session")
def api_base():
    """Returns the API base URL"""
    return API_BASE


@pytest.fixture(scope="session")
def agent_api_key():
    """
    Returns the test agent API key.

    To use: Create an agent via the dashboard and set the key here,
    or use environment variable: export PAYTATO_TEST_API_KEY=your_key
    """
    import os

    key = os.getenv("PAYTATO_TEST_API_KEY", "pt_live_YOUR_AGENT_API_KEY_HERE")
    if key == "pt_live_YOUR_AGENT_API_KEY_HERE":
        pytest.skip(
            "Set PAYTATO_TEST_API_KEY environment variable or update the key in conftest.py"
        )
    return key


@pytest.fixture
def auth_headers(agent_api_key) -> Dict[str, str]:
    """Returns authorization headers with API key"""
    return {
        "Authorization": f"Bearer {agent_api_key}",
        "Content-Type": "application/json",
    }


@pytest.fixture
def sample_payment_intent() -> Dict[str, Any]:
    """Returns a sample payment intent with $2 test amount"""
    return {
        "intent_id": f"test_{int(time.time() * 1000)}",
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


@pytest.fixture(scope="session", autouse=True)
def check_servers_running():
    """Verify servers are running before tests"""
    try:
        response = requests.get(BASE_URL, timeout=5)
        # Convex returns 404 for root path (no route defined there) - that's OK
        # Any response means the server is reachable
        if response.status_code == 0:
            pytest.fail(f"Server unreachable")
    except requests.exceptions.ConnectionError:
        pytest.fail(
            f"Cannot connect to server at {BASE_URL}. "
            "Make sure 'npm run dev' and 'npx convex dev' are running."
        )
