# Credentials Polling API

Tools can fetch encrypted payment credentials via polling - no webhook required.

## Flow

1. Submit intent (no `callback_url` needed)
2. Poll status until `approved`
3. Fetch encrypted credentials
4. Decrypt with Payfill private key
5. Execute payment
6. Acknowledge completion

## Endpoint

```
GET /api/v1/intents/{intentId}/credentials
Authorization: Bearer ptk_YOUR_API_KEY
```

## Rate Limit

**1 request per second per intentId**

## Responses

### Not approved yet (202)

```json
{
  "intentId": "k17abc123",
  "status": "awaiting_approval",
  "ready": false,
  "message": "Intent is awaiting approval",
  "retryAfterMs": 5000
}
```

### Approved with credentials (200)

```json
{
  "intentId": "k17abc123",
  "status": "approved",
  "ready": true,
  "expiresAt": 1769915073046,
  "paymentLink": "https://store.example.com/checkout",
  "paymentLinkType": "checkout",
  "currency": "USD",
  "totalAmountCents": 2999,
  "merchant": {
    "name": "Example Store",
    "domain": "store.example.com"
  },
  "encryptedPaymentMethod": {
    "version": "v1",
    "algorithm": "X25519-XSalsa20-Poly1305",
    "ephemeralPublicKey": "Pb0-r92Br2e...",
    "nonce": "base64nonce...",
    "ciphertext": "base64cipher..."
  }
}
```

### No card configured (409)

```json
{
  "error": "No encrypted payment method configured for this budget"
}
```

### Credentials expired (410)

```json
{
  "error": "Credentials have expired. Intent must be re-approved.",
  "errorCode": "CREDENTIALS_EXPIRED"
}
```

### Rate limited (429)

```json
{
  "error": "Rate limit exceeded. Max 1 request per second."
}
```

## Example Usage

```python
import requests
import nacl
import base64

API_KEY = "ptk_YOUR_API_KEY"
BASE_URL = "https://YOUR_DEPLOYMENT.convex.site/api/v1"
PAYFILL_PRIVATE_KEY = "UEc19-t9jIQL4hK9rN5WU4VlbNxeTlddpfGT0eCD-5g"

headers = {"Authorization": f"Bearer {API_KEY}"}

# 1. Submit intent
intent_response = requests.post(
    f"{BASE_URL}/intents",
    headers=headers,
    json={
        "intent_id": "order_123",
        "items": [{"name": "Widget", "qty": 1, "unit_price_cents": 2999, "currency": "USD"}],
        "total_amount_cents": 2999,
        "currency": "USD",
        "payment_link": "https://example.com/checkout",
        "payment_link_type": "checkout"
    }
)
intent_id = intent_response.json()["intentId"]

# 2. Poll for approval
while True:
    status = requests.get(
        f"{BASE_URL}/intents/{intent_id}",
        headers=headers
    ).json()
    
    if status["status"] == "approved":
        break
    elif status["status"] in ["cancelled", "expired"]:
        print("Intent failed")
        exit(1)
    
    time.sleep(5)

# 3. Fetch encrypted credentials
creds_response = requests.get(
    f"{BASE_URL}/intents/{intent_id}/credentials",
    headers=headers
).json()

encrypted = creds_response["encryptedPaymentMethod"]

# 4. Decrypt with Payfill private key
private_key = base64.urlsafe_b64decode(PAYFILL_PRIVATE_KEY + "==")
ephemeral_key = base64.urlsafe_b64decode(encrypted["ephemeralPublicKey"] + "==")
nonce = base64.urlsafe_b64decode(encrypted["nonce"] + "==")
ciphertext = base64.urlsafe_b64decode(encrypted["ciphertext"] + "==")

plaintext = nacl.box.open(ciphertext, nonce, ephemeral_key, private_key)
card_data = json.loads(plaintext.decode('utf-8'))

print(f"Card: {card_data['cardNumber']}")
print(f"CVV: {card_data['cvv']}")
print(f"Expiry: {card_data['expiryMonth']}/{card_data['expiryYear']}")

# 5. Execute payment (your logic here)
# ...

# 6. Acknowledge
requests.post(
    f"{BASE_URL}/intents/{intent_id}/acknowledge",
    headers=headers,
    json={"metadata": {"payment_method": "api"}}
)
```

## Decryption

Use any NaCl-compatible library:

**JavaScript (tweetnacl):**
```javascript
import nacl from "tweetnacl";
import { decodeBase64 } from "tweetnacl-util";

function decryptCredentials(encrypted, privateKeyBase64) {
  const privateKey = decodeBase64(privateKeyBase64);
  const ephemeralKey = decodeBase64(encrypted.ephemeralPublicKey);
  const nonce = decodeBase64(encrypted.nonce);
  const ciphertext = decodeBase64(encrypted.ciphertext);
  
  const plaintext = nacl.box.open(ciphertext, nonce, ephemeralKey, privateKey);
  return JSON.parse(new TextDecoder().decode(plaintext));
}
```

**Python (PyNaCl):**
```python
from nacl.public import PrivateKey, Box
import base64

def decrypt_credentials(encrypted, private_key_b64):
    private_key = PrivateKey(base64.urlsafe_b64decode(private_key_b64 + "=="))
    ephemeral_key = base64.urlsafe_b64decode(encrypted["ephemeralPublicKey"] + "==")
    nonce = base64.urlsafe_b64decode(encrypted["nonce"] + "==")
    ciphertext = base64.urlsafe_b64decode(encrypted["ciphertext"] + "==")
    
    box = Box(private_key, ephemeral_key)
    plaintext = box.decrypt(ciphertext, nonce)
    return json.loads(plaintext)
```
