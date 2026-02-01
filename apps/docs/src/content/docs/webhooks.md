---
title: Webhooks
description: Webhook payloads, headers, and retry behavior.
---

When an intent is approved or rejected, Paytato sends a POST request to the `callback_url` provided on the intent.

## Headers

| Header | Value | Description |
| --- | --- | --- |
| Content-Type | application/json | JSON payload |
| X-Paytato-Webhook-Version | v1 | Webhook version |
| X-Paytato-Vault-Protocol | v1 or none | Agent encryption payload present |
| X-Paytato-Payfill-Encryption | v1 or none | Budget card payload present |
| X-Paytato-Attempt | 1..3 | Retry attempt number |

## Approved payload

```json
{
  "intentId": "k17abc123def456",
  "externalId": "order_12345_abc",
  "decision": "approved",
  "vault": {
    "version": "v1",
    "algorithm": "X25519-XSalsa20-Poly1305",
    "ephemeralPublicKey": "...",
    "nonce": "...",
    "ciphertext": "...",
    "expiresAt": 1769915073046,
    "intentId": "k17abc123def456"
  },
  "encryptedPaymentMethod": {
    "version": "v1",
    "algorithm": "X25519-XSalsa20-Poly1305",
    "ephemeralPublicKey": "...",
    "nonce": "...",
    "ciphertext": "..."
  },
  "timestamp": 1735689700000
}
```

Notes:

- `vault` is included only if the agent registered an encryption key
- `encryptedPaymentMethod` is included only if the budget has a stored card
- If `vault` is not present, `paymentDetails` may be sent with masked values

## Rejected payload

```json
{
  "intentId": "k17abc123def456",
  "externalId": "order_12345_abc",
  "decision": "rejected",
  "reason": "Payment request was rejected",
  "timestamp": 1735689700000
}
```

## Retry policy

- Attempt 1: immediate
- Attempt 2: after 1 second
- Attempt 3: after 5 seconds

Return HTTP 2xx to acknowledge receipt. HTTP 410 stops retries immediately.

## Acknowledgment timeout

Agents must acknowledge within 3 minutes of approval. Otherwise the hold is released and the intent is cancelled.
