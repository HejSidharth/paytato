# Paytato Agent API Reference

Complete API documentation for AI agents integrating with Paytato's payment orchestration platform.

## Overview

The Paytato Agent API enables AI agents to:
1. **Start a shopping session** - Signal that the agent has begun browsing/shopping
2. **Submit payment requests** - Request approval for a purchase
3. **Complete purchases** - Acknowledge successful payment execution

### Base URL

```
Production: https://fortunate-tern-109.convex.site/api/v1
```

### Authentication

All API requests require Bearer token authentication using your agent's API key.

```
Authorization: Bearer ptk_YOUR_AGENT_API_KEY
```

API keys are generated when you create an agent in the Paytato dashboard. Keys start with `ptk_` prefix.

---

## API Endpoints

### 1. Start Agent Run

Signals that an agent has started a shopping session. This creates a trackable "run" that groups the shopping activity with subsequent payment requests.

**Endpoint:** `POST /api/v1/agent-runs/start`

#### Request

```bash
curl -X POST "https://fortunate-tern-109.convex.site/api/v1/agent-runs/start" \
  -H "Authorization: Bearer ptk_YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "run_id": "run_unique_identifier",
    "force": false
  }'
```

#### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `run_id` | string | No | Custom run identifier (min 8 chars). Auto-generated if not provided. |
| `force` | boolean | No | If `true`, abandons any existing active run and starts fresh. Default: `false` |

#### Response (New Run Started)

```json
{
  "runId": "run_1769914773046",
  "status": "started",
  "startedAt": 1769914773046
}
```

#### Response (Resuming Existing Run)

If the agent already has an active run, the API returns the existing run details (idempotent behavior):

```json
{
  "runId": "run_1769913131942",
  "status": "resumed",
  "startedAt": 1769913132200,
  "runStatus": "request_submitted",
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c"
}
```

#### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `runId` | string | Unique identifier for this run |
| `status` | string | `"started"` for new runs, `"resumed"` for existing runs |
| `startedAt` | number | Unix timestamp (ms) when the run started |
| `runStatus` | string | (Resumed only) Current status: `"started"`, `"request_submitted"`, or `"completed"` |
| `intentId` | string | (Resumed only) ID of the payment intent if one was already submitted |

#### Run Statuses

| Status | Description |
|--------|-------------|
| `started` | Agent has started shopping, no payment request yet |
| `request_submitted` | Payment request has been submitted and is pending approval |
| `completed` | Run has finished (payment completed or cancelled) |

---

### 2. Submit Payment Request (Intent)

Submits a payment request for human approval. This creates a "payment intent" that goes through verification, policy checks, and requires approval before the agent can execute the payment.

**Endpoint:** `POST /api/v1/intents`

#### Request

```bash
curl -X POST "https://fortunate-tern-109.convex.site/api/v1/intents" \
  -H "Authorization: Bearer ptk_YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "intent_id": "order_12345",
    "run_id": "run_1769914773046",
    "items": [
      {
        "name": "Wireless Mouse",
        "qty": 1,
        "unit_price_cents": 2999,
        "currency": "USD",
        "sku": "WM-001",
        "category": "Electronics"
      },
      {
        "name": "USB-C Cable",
        "qty": 2,
        "unit_price_cents": 1299,
        "currency": "USD"
      }
    ],
    "total_amount_cents": 5597,
    "currency": "USD",
    "payment_link": "https://store.example.com/checkout/abc123",
    "payment_link_type": "checkout",
    "merchant": {
      "name": "Example Store",
      "domain": "store.example.com"
    },
    "callback_url": "https://your-agent.example.com/webhook",
    "constraints": {
      "max_amount_cents": 10000,
      "must_match_currency": true,
      "deadline": 1769918373046
    }
  }'
```

#### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `intent_id` | string | Yes | Your unique identifier for this payment request (used for idempotency) |
| `run_id` | string | No | Links this request to an agent run started with `/agent-runs/start` |
| `items` | array | Yes | List of items being purchased (at least one required) |
| `total_amount_cents` | number | Yes | Total amount in cents (must equal sum of items) |
| `currency` | string | Yes | 3-letter currency code (e.g., "USD", "EUR") |
| `payment_link` | string | Yes | URL where the payment will be executed |
| `payment_link_type` | string | Yes | Type of payment link (see below) |
| `merchant` | object | No | Merchant information |
| `callback_url` | string | No | Webhook URL for approval notifications |
| `constraints` | object | No | Additional constraints for the payment |

#### Item Object

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Item name/description |
| `qty` | number | Yes | Quantity (must be positive) |
| `unit_price_cents` | number | Yes | Price per unit in cents |
| `currency` | string | Yes | Must match intent currency |
| `sku` | string | No | Stock keeping unit / product ID |
| `category` | string | No | Product category |

#### Payment Link Types

| Type | Description |
|------|-------------|
| `checkout` | Standard e-commerce checkout page |
| `invoice` | Invoice payment page |
| `cart` | Shopping cart page |
| `subscription` | Recurring subscription payment |
| `unknown` | Unclassified payment link |

#### Merchant Object

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | No | Display name of the merchant |
| `domain` | string | No | Merchant's domain (used for policy checks) |

#### Constraints Object

| Field | Type | Description |
|-------|------|-------------|
| `max_amount_cents` | number | Maximum amount the agent is willing to pay |
| `must_match_currency` | boolean | Require currency to match exactly |
| `must_be_one_time` | boolean | Require one-time payment (no subscriptions) |
| `deadline` | number | Unix timestamp (ms) - payment must complete by this time |

#### Response

```json
{
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "status": "received",
  "isDuplicate": false
}
```

#### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `intentId` | string | Paytato's internal ID for this intent |
| `status` | string | Initial status (usually `"received"`) |
| `isDuplicate` | boolean | `true` if this `intent_id` was already submitted |

#### Idempotency

If you submit the same `intent_id` twice, the API returns the existing intent instead of creating a duplicate:

```json
{
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "status": "awaiting_approval",
  "isDuplicate": true
}
```

---

### 3. Get Intent Status

Check the current status of a payment intent.

**Endpoint:** `GET /api/v1/intents/{intentId}`

#### Request

```bash
curl -X GET "https://fortunate-tern-109.convex.site/api/v1/intents/k178n7d0pmjp7n0gp0n95wzsd580bs0c" \
  -H "Authorization: Bearer ptk_YOUR_API_KEY"
```

#### Response

```json
{
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "status": "approved",
  "totalAmountCents": 5597,
  "currency": "USD",
  "paymentLink": "https://store.example.com/checkout/abc123",
  "createdAt": 1769914773046,
  "updatedAt": 1769914893046
}
```

#### Intent Statuses

| Status | Description | Agent Action |
|--------|-------------|--------------|
| `received` | Intent received, processing started | Wait |
| `verifying_link` | Payment link is being verified | Wait |
| `policy_check` | Checking against organization policies | Wait |
| `budget_hold` | Placing hold on budget | Wait |
| `awaiting_approval` | Waiting for human approval | Wait for approval |
| `approved` | **Approved!** Agent can execute payment | Execute payment, then call `/complete` |
| `cancelled` | Request was cancelled or rejected | Stop - do not proceed |
| `expired` | Approval request expired | Stop - do not proceed |
| `payment_success` | Payment completed successfully | Done |
| `payment_failed` | Payment execution failed | Stop - may retry |

---

### 4. Complete Purchase (Acknowledge)

After an intent is approved and the agent successfully executes the payment, call this endpoint to acknowledge completion. This converts the budget hold to actual spend.

**Endpoint:** `POST /api/v1/intents/{intentId}/complete`

#### Request

```bash
curl -X POST "https://fortunate-tern-109.convex.site/api/v1/intents/k178n7d0pmjp7n0gp0n95wzsd580bs0c/complete" \
  -H "Authorization: Bearer ptk_YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "metadata": {
      "payment_method": "playwright",
      "transaction_reference": "txn_abc123",
      "confirmation_number": "ORD-2024-12345",
      "completed_at": "2026-01-31T21:00:00Z"
    }
  }'
```

#### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `metadata` | object | No | Arbitrary metadata about the completed payment |

#### Common Metadata Fields

| Field | Description |
|-------|-------------|
| `payment_method` | How the payment was executed (e.g., "playwright", "api") |
| `transaction_reference` | External transaction ID from the merchant |
| `confirmation_number` | Order confirmation number |
| `completed_at` | ISO 8601 timestamp of payment completion |
| `screenshot_url` | URL to screenshot of confirmation page |

#### Response

```json
{
  "status": "acknowledged",
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "spentAmountCents": 5597
}
```

#### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `status` | string | `"acknowledged"` or `"already_acknowledged"` |
| `intentId` | string | The intent ID |
| `spentAmountCents` | number | Amount that was spent from the budget |

#### Important Notes

- **Must be called within 3 minutes** of approval, otherwise the intent is automatically cancelled and budget hold is released
- Can only be called on intents with status `approved`
- Calling on an already-acknowledged intent returns `"already_acknowledged"` (idempotent)

---

## Complete Flow Example

Here's a complete example of an agent flow using curl:

```bash
#!/bin/bash

API_KEY="ptk_YOUR_API_KEY"
BASE_URL="https://fortunate-tern-109.convex.site/api/v1"

# Step 1: Start shopping session
echo "Starting agent run..."
RUN_RESPONSE=$(curl -s -X POST "$BASE_URL/agent-runs/start" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"force": true}')

RUN_ID=$(echo $RUN_RESPONSE | jq -r '.runId')
echo "Run started: $RUN_ID"

# Step 2: Agent does shopping (simulated)
echo "Shopping for 60 seconds..."
sleep 60

# Step 3: Submit payment request
echo "Submitting payment request..."
INTENT_RESPONSE=$(curl -s -X POST "$BASE_URL/intents" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"intent_id\": \"$RUN_ID\",
    \"run_id\": \"$RUN_ID\",
    \"items\": [{
      \"name\": \"Example Product\",
      \"qty\": 1,
      \"unit_price_cents\": 1999,
      \"currency\": \"USD\"
    }],
    \"total_amount_cents\": 1999,
    \"currency\": \"USD\",
    \"payment_link\": \"https://example.com/checkout\",
    \"payment_link_type\": \"checkout\",
    \"merchant\": {\"name\": \"Example Store\", \"domain\": \"example.com\"}
  }")

INTENT_ID=$(echo $INTENT_RESPONSE | jq -r '.intentId')
echo "Intent created: $INTENT_ID"

# Step 4: Poll for approval
echo "Waiting for approval..."
while true; do
  STATUS_RESPONSE=$(curl -s -X GET "$BASE_URL/intents/$INTENT_ID" \
    -H "Authorization: Bearer $API_KEY")
  
  STATUS=$(echo $STATUS_RESPONSE | jq -r '.status')
  echo "Status: $STATUS"
  
  if [ "$STATUS" = "approved" ]; then
    echo "Approved! Executing payment..."
    break
  elif [ "$STATUS" = "cancelled" ] || [ "$STATUS" = "expired" ]; then
    echo "Request was $STATUS. Exiting."
    exit 1
  fi
  
  sleep 5
done

# Step 5: Execute payment (your agent logic here)
# ... playwright automation, API calls, etc ...

# Step 6: Acknowledge completion
echo "Completing purchase..."
COMPLETE_RESPONSE=$(curl -s -X POST "$BASE_URL/intents/$INTENT_ID/complete" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "metadata": {
      "payment_method": "script",
      "completed_at": "'$(date -u +"%Y-%m-%dT%H:%M:%SZ")'"
    }
  }')

echo "Complete response: $COMPLETE_RESPONSE"
echo "Done!"
```

---

## Webhooks

If you provide a `callback_url` when creating an intent, Paytato will send webhook notifications when the intent status changes.

### Webhook Payload (Approved)

```json
{
  "event": "intent.approved",
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "externalId": "order_12345",
  "decision": "approved",
  "paymentData": {
    "cardNumber": "4242424242424242",
    "expiryMonth": "12",
    "expiryYear": "2028",
    "cvv": "123",
    "cardholderName": "PAYTATO AGENT",
    "billingAddress": {
      "line1": "123 Main St",
      "city": "San Francisco",
      "state": "CA",
      "postalCode": "94102",
      "country": "US"
    }
  },
  "expiresAt": 1769915073046
}
```

### Webhook Payload (Rejected)

```json
{
  "event": "intent.rejected",
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "externalId": "order_12345",
  "decision": "rejected",
  "reason": "Payment request was rejected by approver"
}
```

### Webhook Security

- Webhooks are sent via HTTPS POST
- Payment data in webhooks expires after 3 minutes
- For agents with encryption keys registered, payment data is encrypted using Vault Protocol v1

---

## Error Responses

All error responses follow this format:

```json
{
  "error": "Error message description",
  "code": "ERROR_CODE"
}
```

### Common Error Codes

| HTTP Status | Code | Description |
|-------------|------|-------------|
| 400 | `VALIDATION_ERROR` | Invalid request body |
| 401 | `UNAUTHORIZED` | Missing or invalid API key |
| 403 | `FORBIDDEN` | Agent is not active or doesn't have permission |
| 404 | `NOT_FOUND` | Intent or resource not found |
| 409 | `CONFLICT` | Conflicting state (e.g., intent already completed) |
| 500 | `INTERNAL_ERROR` | Server error |

### Intent-Specific Errors

| Code | Description |
|------|-------------|
| `POLICY_BLOCKED` | Request blocked by organization policy |
| `INSUFFICIENT_BUDGET` | Not enough budget available |
| `CURRENCY_MISMATCH` | Currency doesn't match budget currency |
| `CONFIGURATION_REQUIRED` | No default budget configured |
| `APPROVAL_EXPIRED` | Approval request timed out |
| `APPROVAL_REJECTED` | Human rejected the request |
| `ACKNOWLEDGMENT_TIMEOUT` | Agent didn't acknowledge within 3 minutes |

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| All endpoints | 100 requests/minute per agent |

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1769914800
```

---

## SDK (Coming Soon)

A TypeScript SDK is available for easier integration:

```typescript
import { PaytatoAgent } from '@paytato/sdk';

const agent = new PaytatoAgent({
  apiKey: 'ptk_YOUR_API_KEY',
});

// Start run
const run = await agent.startRun();

// Submit intent
const intent = await agent.submitIntent({
  items: [{ name: 'Product', qty: 1, unitPriceCents: 1999, currency: 'USD' }],
  totalAmountCents: 1999,
  currency: 'USD',
  paymentLink: 'https://example.com/checkout',
  paymentLinkType: 'checkout',
});

// Wait for approval
const approved = await intent.waitForApproval({ timeoutMs: 180000 });

if (approved) {
  // Execute payment...
  await intent.complete({ metadata: { method: 'playwright' } });
}
```

---

## Changelog

### 2026-01-31
- Added `force` parameter to `/agent-runs/start` endpoint
- Added detailed logging for email delivery
- Auto-complete runs when intents reach terminal states

### 2026-01-30
- Added agent run tracking (3-step lifecycle)
- Added `/agent-runs/start` endpoint
- Added `run_id` parameter to intents
- Added `/intents/{id}/complete` endpoint

---

## Support

- Documentation: https://opencode.ai/docs
- Issues: https://github.com/anomalyco/opencode
- Dashboard: http://localhost:3000 (development)
