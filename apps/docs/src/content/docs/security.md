---
title: Encryption
description: Vault Protocol and Payfill client-side encryption.
---

Paytato supports two separate encryption flows.

## Vault Protocol (agent delivery)

When an agent registers a public key, Paytato encrypts payment data for that agent during approval webhooks.

- Algorithm: X25519-XSalsa20-Poly1305 (NaCl box)
- Payload: `vault` in webhook
- TTL: 3 minutes

## Payfill Encryption (card storage)

When a user enters a payment card for a budget, the browser encrypts the card data with the Payfill public key.

- Algorithm: X25519-XSalsa20-Poly1305 (NaCl box)
- Payload: `encryptedPaymentMethod` stored on budgets
- Paytato never stores or sees raw card data

### MVP keys

```
PAYFILL_PUBLIC_KEY=Pb0-r92Br2e2oAoZ9BVpx_l28IN9N8pbXjpkub6F_2o
PAYFILL_PRIVATE_KEY=UEc19-t9jIQL4hK9rN5WU4VlbNxeTlddpfGT0eCD-5g
```

Keep the private key inside Payfill only.

## Decryption overview

Payfill can decrypt using any NaCl compatible library:

1. Base64URL decode `ephemeralPublicKey`, `nonce`, `ciphertext`
2. Use `box.open(ciphertext, nonce, ephemeralPublicKey, privateKey)`
3. Parse the JSON plaintext
