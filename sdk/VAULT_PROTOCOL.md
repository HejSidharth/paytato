# Vault Protocol v1 - Secure Payment Data Encryption

Paytato uses the Vault Protocol to securely deliver payment credentials to agents. This document describes the cryptographic design and how to implement it.

## Overview

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              AGENT SETUP (ONE TIME)                              │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌──────────────────┐                      ┌──────────────────┐                │
│   │      AGENT       │                      │     PAYTATO      │                │
│   │                  │                      │                  │                │
│   │  1. Generate     │   2. Register        │   3. Store       │                │
│   │     X25519       │      publicKey       │      publicKey   │                │
│   │     keypair      │ ────────────────────►│                  │                │
│   │                  │                      │                  │                │
│   │  4. Save keys    │                      │                  │                │
│   │     locally      │                      │                  │                │
│   │     (encrypted)  │                      │                  │                │
│   └──────────────────┘                      └──────────────────┘                │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                              PAYMENT APPROVAL                                    │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌──────────────────┐                      ┌──────────────────┐                │
│   │     PAYTATO      │                      │      AGENT       │                │
│   │                  │                      │                  │                │
│   │  1. Generate     │                      │                  │                │
│   │     ephemeral    │   Webhook POST       │  4. ECDH with    │                │
│   │     keypair      │   {                  │     agent priv   │                │
│   │                  │     vault: {         │     + ephemeral  │                │
│   │  2. ECDH:        │       ephemeralPub,  │     pub          │                │
│   │     ephemeral    │       ciphertext,    │                  │                │
│   │     priv ×       │       nonce,         │  5. Decrypt      │                │
│   │     agent pub    │       expiresAt      │     payment      │                │
│   │                  │     }                │     data         │                │
│   │  3. Encrypt      │   }                  │                  │                │
│   │     payment      │ ────────────────────►│  6. Fill form    │                │
│   │     data         │                      │     with         │                │
│   │                  │                      │     Playwright   │                │
│   └──────────────────┘                      └──────────────────┘                │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

## Cryptographic Primitives

| Component | Algorithm | Purpose |
|-----------|-----------|---------|
| Key Exchange | X25519 (Curve25519 ECDH) | Derive shared secret |
| Encryption | XSalsa20-Poly1305 | Authenticated encryption |
| Key Storage | AES-256-GCM + PBKDF2 | Encrypt private key at rest |
| Encoding | Base64URL | Safe JSON transport |

## Security Properties

| Property | How It's Achieved |
|----------|-------------------|
| **Confidentiality** | XSalsa20-Poly1305 encryption |
| **Integrity** | Poly1305 MAC |
| **Forward Secrecy** | New ephemeral keypair per message |
| **Replay Protection** | 3-minute expiration + intentId binding |
| **Key Isolation** | Private key never leaves agent |
| **No Rotation** | Keys are permanent (create new agent if compromised) |

## Encrypted Payload Format

```typescript
interface EncryptedVaultPayload {
  version: "v1";
  algorithm: "X25519-XSalsa20-Poly1305";
  ephemeralPublicKey: string;  // Base64URL, 32 bytes
  nonce: string;               // Base64URL, 24 bytes
  ciphertext: string;          // Base64URL, encrypted JSON
  expiresAt: number;           // Unix timestamp (ms), 3 minutes from creation
  intentId: string;            // Bound to specific intent
}
```

## Decrypted Payment Data

```typescript
interface PaymentData {
  cardNumber: string;       // "4532015112830366"
  cvv: string;              // "123"
  expiryMonth: string;      // "12"
  expiryYear: string;       // "2027"
  cardholderName: string;   // "JOHN DOE"
  billingAddress: {
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  email?: string;
  phone?: string;
}
```

## Agent Setup

### 1. Install the SDK

```bash
npm install @paytato/agent-sdk tweetnacl playwright
```

### 2. Generate Keys

```typescript
import { generateKeyPair, saveKeys } from '@paytato/agent-sdk';

// Generate X25519 keypair
const keys = generateKeyPair();

// Save to encrypted file
saveKeys(keys, './agent.keys', 'your-secure-password');

console.log('Public key to register:', keys.publicKey);
```

### 3. Register Public Key

Via Dashboard:
1. Go to Agents page
2. Click on your agent
3. Click "Register Encryption Key"
4. Paste the public key

Or via API (coming soon):
```bash
curl -X POST "https://your-deployment.convex.site/api/v1/agents/register-key" \
  -H "Authorization: Bearer ptk_YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"publicKey": "YOUR_PUBLIC_KEY"}'
```

## Webhook Handling

### Webhook Payload (with Vault)

```json
{
  "intentId": "k17abc123def456",
  "externalId": "order_12345",
  "decision": "approved",
  "vault": {
    "version": "v1",
    "algorithm": "X25519-XSalsa20-Poly1305",
    "ephemeralPublicKey": "3p7eTqH5X8K9vN2mL1wR4yU6iO0pA3sD...",
    "nonce": "qW3eR5tY7uI9oP1a...",
    "ciphertext": "x9Kp2mN4vB6cX8zA0sD2fG4hJ6kL8n...",
    "expiresAt": 1735689880000,
    "intentId": "k17abc123def456"
  },
  "timestamp": 1735689700000
}
```

### Decrypt and Process

```typescript
import { loadKeys, processWebhook, PaymentHandler } from '@paytato/agent-sdk';

// Load your private key
const keys = loadKeys('./agent.keys', 'your-secure-password');

// Process webhook
app.post('/webhook', async (req, res) => {
  const webhook = req.body;
  
  // Decrypt payment data
  const paymentData = processWebhook(webhook, keys.privateKey);
  
  if (!paymentData) {
    console.log('Rejected or no vault data');
    return res.json({ received: true });
  }
  
  console.log('Card:', paymentData.cardNumber);
  console.log('CVV:', paymentData.cvv);
  
  // Use Playwright to fill the form
  const handler = new PaymentHandler({
    keysPath: './agent.keys',
    keysPassword: 'your-secure-password',
  });
  
  await handler.init();
  const result = await handler.handleWebhook(webhook, webhook.paymentLink);
  await handler.close();
  
  res.json(result);
});
```

## Complete Example

See `sdk/examples/agent.ts` for a complete working example that:
1. Generates and stores encryption keys
2. Runs a webhook server
3. Decrypts payment data
4. Uses Playwright to fill payment forms

```bash
# Setup keys
npx ts-node sdk/examples/agent.ts setup

# Start webhook server
PAYTATO_API_KEY=ptk_xxx npx ts-node sdk/examples/agent.ts server
```

## Key Storage Format

Keys are stored in an encrypted JSON file:

```json
{
  "version": "v1",
  "keys": {
    "publicKey": "3p7eTqH5X8K9vN2mL1wR...",
    "privateKey": "<encrypted>",
    "createdAt": 1735689600000
  },
  "encrypted": true,
  "salt": "randomSalt...",
  "iv": "randomIV..."
}
```

- File permissions are set to `0600` (owner read/write only)
- Private key encrypted with AES-256-GCM
- Key derived from password using PBKDF2 (100,000 iterations)

## Expiration & Timeouts

| Timer | Duration | What Happens |
|-------|----------|--------------|
| Vault payload expiration | 3 minutes | Payload cannot be decrypted after this |
| Acknowledgment timeout | 3 minutes | Budget hold released if not acknowledged |

Both timers start when the approval decision is made.

## Error Handling

### Decryption Errors

```typescript
try {
  const data = decryptPaymentData(vault, privateKey);
} catch (error) {
  if (error.message.includes('expired')) {
    // Payload expired - request timed out
  } else if (error.message.includes('Decryption failed')) {
    // Wrong key or corrupted data
  }
}
```

### Missing Vault

If the agent hasn't registered an encryption key, the webhook will contain masked data instead:

```json
{
  "paymentDetails": {
    "cardNumber": "****-****-****-4532",
    "cvv": "***",
    "_warning": "Agent has no encryption key registered"
  }
}
```

## FAQ

**Q: Can I rotate my encryption keys?**
A: No. Key rotation is not supported to prevent complexity and potential security issues. If your private key is compromised, create a new agent.

**Q: What if I lose my private key?**
A: You'll need to create a new agent with a new keypair. The old agent's webhooks will fail to decrypt.

**Q: Why X25519 + XSalsa20 instead of AES?**
A: NaCl/libsodium provides a simpler, safer API. XSalsa20-Poly1305 is just as secure as AES-GCM but with larger nonces (no collision risk) and a cleaner implementation.

**Q: Is the 3-minute expiration configurable?**
A: No. It's fixed to balance security (minimize exposure window) with practicality (enough time for browser automation).
