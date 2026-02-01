# Paytato Agent SDK

Paytato enables AI agents to make payments with human approval. This document describes the protocol for integrating your agent with Paytato.

## Overview

```
┌─────────┐     1. Submit Intent      ┌──────────┐     2. Request Approval     ┌─────────┐
│  Agent  │ ────────────────────────▶ │ Paytato  │ ──────────────────────────▶ │  Human  │
└─────────┘                           └──────────┘                             └─────────┘
     ▲                                      │                                       │
     │                                      │                                       │
     │     4. Webhook (approved/rejected)   │        3. Approve/Reject              │
     │ ◀────────────────────────────────────┼───────────────────────────────────────┘
     │                                      │
     │     5. Acknowledge                   │
     └─────────────────────────────────────▶│
                                            │
                                      6. Execute Payment
```

## Authentication

All API requests require a Bearer token in the `Authorization` header:

```
Authorization: Bearer ptk_YOUR_API_KEY_HERE
```

Get your API key from the Paytato dashboard under **Agents**.

## Base URL

```
https://YOUR_DEPLOYMENT.convex.site/api/v1
```

## Endpoints

### 1. Submit Payment Intent

Submit a payment request for human approval.

```
POST /api/v1/intents
```

#### Request Body

```json
{
  "intent_id": "order_12345_abc",
  "items": [
    {
      "name": "Premium Widget",
      "qty": 2,
      "unit_price_cents": 1500,
      "currency": "USD",
      "sku": "WIDGET-001",
      "category": "Electronics"
    }
  ],
  "total_amount_cents": 3000,
  "currency": "USD",
  "payment_link": "https://checkout.stripe.com/pay/cs_test_xyz",
  "payment_link_type": "checkout",
  "merchant": {
    "name": "Widget Store",
    "domain": "widgets.example.com"
  },
  "constraints": {
    "max_amount_cents": 5000,
    "must_match_currency": true,
    "must_be_one_time": true,
    "deadline": 1735689600000
  },
  "callback_url": "https://your-agent.example.com/webhooks/paytato"
}
```

#### Field Reference

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `intent_id` | string | Yes | Your unique identifier (min 8 chars). Used for idempotency. |
| `items` | array | Yes | Line items for the payment (min 1 item) |
| `items[].name` | string | Yes | Item name |
| `items[].qty` | integer | Yes | Quantity (must be positive) |
| `items[].unit_price_cents` | integer | Yes | Price per unit in cents |
| `items[].currency` | string | Yes | 3-letter currency code (e.g., "USD") |
| `items[].sku` | string | No | Stock keeping unit |
| `items[].category` | string | No | Item category |
| `total_amount_cents` | integer | Yes | Total amount in cents (must match items sum) |
| `currency` | string | Yes | 3-letter currency code |
| `payment_link` | string | Yes | Valid URL to the payment page |
| `payment_link_type` | string | No | One of: `invoice`, `checkout`, `cart`, `subscription`, `unknown` |
| `merchant.name` | string | No | Merchant display name |
| `merchant.domain` | string | No | Merchant domain for policy checks |
| `constraints.max_amount_cents` | integer | No | Agent's maximum allowed amount |
| `constraints.must_match_currency` | boolean | No | Require currency to match |
| `constraints.must_be_one_time` | boolean | No | Reject recurring payments |
| `constraints.deadline` | number | No | Unix timestamp (ms) deadline |
| `callback_url` | string | No | Webhook URL for approval notifications |

#### Response

```json
{
  "intentId": "k17abc123def456",
  "status": "received",
  "isDuplicate": false
}
```

### 2. Get Intent Status

Check the current status of a payment intent.

```
GET /api/v1/intents/{intentId}
```

#### Response

```json
{
  "intentId": "k17abc123def456",
  "status": "awaiting_approval",
  "totalAmountCents": 3000,
  "currency": "USD",
  "paymentLink": "https://checkout.stripe.com/pay/cs_test_xyz",
  "createdAt": 1735689600000,
  "updatedAt": 1735689605000
}
```

### 3. Acknowledge Intent

After receiving an approval webhook, acknowledge that you've processed it. **This is required within 3 minutes of approval or the hold will be released.**

```
POST /api/v1/intents/{intentId}/acknowledge
```

#### Request Body (Optional)

```json
{
  "metadata": {
    "payment_method": "credit_card",
    "transaction_reference": "txn_abc123",
    "processed_at": "2025-01-01T12:00:00Z"
  }
}
```

#### Response

```json
{
  "intentId": "k17abc123def456",
  "status": "payment_success",
  "spentAmountCents": 3000
}
```

## Intent Status Lifecycle

```
received
    │
    ▼
validating ───────────────────────────▶ cancelled (validation failed)
    │
    ▼
verifying_link
    │
    ▼
policy_check ─────────────────────────▶ cancelled (policy rejected)
    │
    ▼
budget_hold ──────────────────────────▶ cancelled (insufficient budget)
    │
    ▼
awaiting_approval ────────────────────▶ cancelled (rejected by human)
    │                                         │
    │                                         ▼
    ▼                                    expired (timeout)
approved
    │
    │ ◀─── Webhook sent to callback_url
    │
    ▼
(agent acknowledges within 3 min)
    │
    ▼
payment_success
```

### Status Reference

| Status | Description |
|--------|-------------|
| `received` | Intent received, processing started |
| `validating` | Validating request parameters |
| `verifying_link` | Verifying payment link is legitimate |
| `policy_check` | Checking against organization policies |
| `budget_hold` | Placing hold on budget |
| `awaiting_approval` | Waiting for human approval |
| `approved` | Approved, webhook sent, waiting for acknowledgment |
| `executing_payment` | Payment execution in progress |
| `payment_success` | Payment completed successfully |
| `payment_failed` | Payment execution failed |
| `cancelled` | Cancelled (rejection, policy, or timeout) |
| `expired` | Approval request expired |

## Webhooks

When you provide a `callback_url`, Paytato will send a POST request when the intent is approved or rejected.

### Webhook Payload (Approved)

```json
{
  "intentId": "k17abc123def456",
  "externalId": "order_12345_abc",
  "decision": "approved",
  "paymentDetails": {
    "cardNumber": "****-****-****-4532",
    "cvv": "***",
    "expiryMonth": "12",
    "expiryYear": "27",
    "cardholderName": "JOHN DOE",
    "billingAddress": {
      "street": "123 Encrypted St",
      "city": "Secure City",
      "state": "CA",
      "zip": "*****",
      "country": "US"
    },
    "email": "***@***.com",
    "phone": "(***) ***-****",
    "encryptedPayload": "ENC_AES256_GCM_...",
    "encryptionVersion": "v1"
  },
  "timestamp": 1735689700000
}
```

### Webhook Payload (Rejected)

```json
{
  "intentId": "k17abc123def456",
  "externalId": "order_12345_abc",
  "decision": "rejected",
  "reason": "Payment request was rejected by approver",
  "timestamp": 1735689700000
}
```

### Webhook Headers

| Header | Description |
|--------|-------------|
| `Content-Type` | `application/json` |
| `X-Paytato-Webhook-Version` | `v1` |
| `X-Paytato-Attempt` | Attempt number (1, 2, or 3) |

### Retry Policy

Webhooks are retried up to 3 times with exponential backoff:
- Attempt 1: Immediate
- Attempt 2: After 1 second
- Attempt 3: After 5 seconds

Return HTTP 2xx to acknowledge receipt. HTTP 410 (Gone) stops retries immediately.

### Acknowledgment Timeout

**Important:** You must call `POST /intents/{id}/acknowledge` within **3 minutes** of receiving an approval webhook. If you don't:

1. The budget hold is released
2. The intent is marked as `cancelled` with error code `ACKNOWLEDGMENT_TIMEOUT`
3. No payment is executed

This prevents orphaned holds when agents crash or lose connectivity.

## Error Handling

### Error Response Format

```json
{
  "error": "Error message",
  "details": { ... }
}
```

### HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 400 | Bad request (validation error) |
| 401 | Unauthorized (invalid or missing API key) |
| 404 | Intent not found |
| 405 | Method not allowed |
| 500 | Server error |

### Common Error Codes

| Error Code | Description |
|------------|-------------|
| `VALIDATION_FAILED` | Request validation failed |
| `POLICY_REJECTED` | Organization policy rejected the intent |
| `INSUFFICIENT_BUDGET` | Not enough budget available |
| `APPROVAL_REJECTED` | Human rejected the payment |
| `ACKNOWLEDGMENT_TIMEOUT` | Agent didn't acknowledge within 3 minutes |
| `PAYMENT_FAILED` | Payment execution failed |

## Example: Complete Flow

```python
import requests
import time

API_BASE = "https://your-deployment.convex.site/api/v1"
API_KEY = "ptk_YOUR_API_KEY"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

# 1. Submit intent
intent = {
    "intent_id": f"order_{int(time.time())}",
    "items": [{"name": "Widget", "qty": 1, "unit_price_cents": 500, "currency": "USD"}],
    "total_amount_cents": 500,
    "currency": "USD",
    "payment_link": "https://example.com/pay",
    "callback_url": "https://your-agent.example.com/webhook"
}

response = requests.post(f"{API_BASE}/intents", json=intent, headers=headers)
intent_id = response.json()["intentId"]
print(f"Created intent: {intent_id}")

# 2. Poll for status (or wait for webhook)
while True:
    status_response = requests.get(f"{API_BASE}/intents/{intent_id}", headers=headers)
    status = status_response.json()["status"]
    print(f"Status: {status}")
    
    if status == "approved":
        break
    elif status in ["cancelled", "expired", "payment_failed"]:
        print("Intent failed")
        exit(1)
    
    time.sleep(5)

# 3. Acknowledge the approval
ack_response = requests.post(
    f"{API_BASE}/intents/{intent_id}/acknowledge",
    json={"metadata": {"processed": True}},
    headers=headers
)
print(f"Acknowledged: {ack_response.json()}")
```

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| Submit Intent | 100 requests/minute |
| Get Status | 300 requests/minute |
| Acknowledge | 100 requests/minute |

Exceeding limits returns HTTP 429 (Too Many Requests).

## Best Practices

1. **Use unique intent IDs** - Include timestamps or UUIDs to ensure idempotency
2. **Always provide callback_url** - Polling is less efficient than webhooks
3. **Acknowledge quickly** - You have 3 minutes; aim for < 30 seconds
4. **Handle webhook failures** - Implement your webhook endpoint with idempotency
5. **Check item totals** - Ensure `total_amount_cents` matches the sum of items
6. **Validate before submitting** - Catch errors early on your side

## LLM observability (Keywords AI)

If your deployment uses [Keywords AI](https://www.keywordsai.co) for LLM observability, the Paytato dashboard can show **per-agent LLM metrics** (cost, tokens, request count) when you log to Keywords AI with the correct attribution.

To see metrics for an agent in the Paytato dashboard:

1. Log your LLM requests to Keywords AI (via their SDK or [Create log API](https://docs.keywordsai.co/api-endpoints/observe/logs/request-logging-endpoint)).
2. Set **`customer_identifier`** to the **Paytato agent ID** (the Convex `agents._id` for that agent, e.g. `k17abc123def456`).

Example when creating a log:

```json
{
  "input": "...",
  "output": "...",
  "log_type": "chat",
  "model": "gpt-4o-mini",
  "customer_identifier": "k17abc123def456"
}
```

The dashboard filters Keywords AI data by `customer_identifier`, so using the Paytato agent ID ensures that agent’s LLM usage appears on its Agents list and Agent detail pages. The deployment must have `KEYWORDS_AI_API_KEY` set in Convex (see [AGENTS.md](../AGENTS.md) Environment Variables).

## Support

- Dashboard: `https://your-app.vercel.app`
- Issues: File a ticket in the dashboard
