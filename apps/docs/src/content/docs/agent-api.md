---
title: Agent API
description: HTTP API for agents submitting payment intents.
---

## Base URL

```
https://YOUR_DEPLOYMENT.convex.site/api/v1
```

## Authentication

All requests require a Bearer token:

```
Authorization: Bearer ptk_YOUR_API_KEY
```

## Endpoints

### Start agent run

```
POST /api/v1/agent-runs/start
```

#### Request body

```json
{
  "run_id": "run_unique_identifier",
  "force": false
}
```

#### Response (new run)

```json
{
  "runId": "run_1769914773046",
  "status": "started",
  "startedAt": 1769914773046
}
```

#### Response (resumed run)

```json
{
  "runId": "run_1769913131942",
  "status": "resumed",
  "startedAt": 1769913132200,
  "runStatus": "request_submitted",
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c"
}
```

### Submit payment intent

```
POST /api/v1/intents
```

#### Request body

```json
{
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
    }
  ],
  "total_amount_cents": 2999,
  "currency": "USD",
  "payment_link": "https://store.example.com/checkout/abc123",
  "payment_link_type": "checkout",
  "merchant": {
    "name": "Example Store",
    "domain": "store.example.com"
  },
  "constraints": {
    "max_amount_cents": 10000,
    "must_match_currency": true,
    "must_be_one_time": true,
    "deadline": 1769918373046
  },
  "callback_url": "https://your-agent.example.com/webhook"
}
```

#### Response

```json
{
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "status": "received",
  "isDuplicate": false
}
```

#### Field reference

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| intent_id | string | yes | Unique idempotency key (min 8 chars) |
| run_id | string | no | Links intent to a run |
| items | array | yes | Line items (min 1) |
| items[].name | string | yes | Item name |
| items[].qty | number | yes | Quantity (positive int) |
| items[].unit_price_cents | number | yes | Price per unit |
| items[].currency | string | yes | 3-letter code |
| total_amount_cents | number | yes | Total in cents |
| currency | string | yes | 3-letter code |
| payment_link | string | yes | Payment URL |
| payment_link_type | string | no | invoice, checkout, cart, subscription, unknown |
| merchant.name | string | no | Merchant display name |
| merchant.domain | string | no | Merchant domain |
| constraints.max_amount_cents | number | no | Max allowed amount |
| constraints.must_match_currency | boolean | no | Require currency match |
| constraints.must_be_one_time | boolean | no | Reject subscriptions |
| constraints.deadline | number | no | Unix timestamp (ms) |
| callback_url | string | no | Webhook URL |

### Get intent status

```
GET /api/v1/intents/{intentId}
```

#### Response

```json
{
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "status": "awaiting_approval",
  "totalAmountCents": 2999,
  "currency": "USD",
  "paymentLink": "https://store.example.com/checkout/abc123",
  "createdAt": 1769914773046,
  "updatedAt": 1769914893046
}
```

### Acknowledge / complete

```
POST /api/v1/intents/{intentId}/acknowledge
POST /api/v1/intents/{intentId}/complete
```

Both endpoints are accepted and return the same response.

#### Request body (optional)

```json
{
  "metadata": {
    "payment_method": "playwright",
    "transaction_reference": "txn_abc123",
    "completed_at": "2026-01-31T21:00:00Z"
  }
}
```

#### Response

```json
{
  "intentId": "k178n7d0pmjp7n0gp0n95wzsd580bs0c",
  "status": "payment_success",
  "spentAmountCents": 2999
}
```

## Idempotency

Submitting the same `intent_id` returns the existing intent with `isDuplicate: true`.

## Errors

Errors use the format:

```json
{
  "error": "Error message",
  "details": { "field": "reason" }
}
```

Common status codes:

- 400 validation error
- 401 unauthorized
- 404 not found
- 405 method not allowed
- 500 server error

## Rate limits

All endpoints: 100 requests/minute per agent.
