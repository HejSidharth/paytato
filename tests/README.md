# Paytato Payment Workflow Tests

This directory contains integration tests for the Paytato payment workflow using Python and pytest.

## Prerequisites

1. Python 3.8 or higher
2. Running dev servers:
   ```bash
   # Terminal 1
   npx convex dev
   
   # Terminal 2
   npm run dev
   ```

## Setup

```bash
cd tests
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## Running Tests

### Simple Test Script (Recommended)

The `test_payment_workflow.py` script is a standalone test runner that uses curl:

```bash
# First, update the AGENT_API_KEY in test_payment_workflow.py
# Then run:
python3 test_payment_workflow.py
```

This will:
1. Check if servers are running
2. Submit a payment intent
3. Get intent status
4. Test duplicate detection
5. Test validation errors
6. Test authentication
7. Test acknowledgment (if auto-approved)

### Using pytest

```bash
# Run all tests
pytest -v

# Run specific test
pytest -v -k "test_submit"

# Run with detailed output
pytest -v -s
```

## Test Data

The tests use realistic fake data:

**Payment Intent Example:**
- Intent ID: `test_1704067200000`
- Items:
  - Enterprise Software License: $499.00
  - Professional Services (2x): $150.00 each
- Total: $799.00 USD
- Merchant: Acme Software Inc
- Payment Link: Stripe checkout URL

**Encrypted Payment Details (sent in webhook):**
```json
{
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
  "encryptedPayload": "ENC_AES256_GCM_XXX...",
  "encryptionVersion": "v1"
}
```

## API Key Setup

Before running tests, you need to create an agent and get an API key:

1. Go to http://localhost:3000/agents
2. Click "New agent"
3. Enter a name (e.g., "Test Agent")
4. Copy the API key
5. Update `AGENT_API_KEY` in `test_payment_workflow.py`

## Expected Workflow

### Happy Path:
1. **Submit Intent** → Returns intent ID, creates budget hold
2. **User Approves** (via dashboard or email) → Sends webhook to agent
3. **Agent Acknowledges** → Converts hold to spend, deducts from budget

### Rejection Path:
1. **Submit Intent** → Returns intent ID, creates budget hold
2. **User Rejects** → Releases hold, sends rejection webhook

### Timeout Path:
1. **Submit Intent** → Returns intent ID, creates budget hold
2. **User Approves** → Sends webhook to agent
3. **No Acknowledgment (3 min)** → Releases hold, cancels intent

## Troubleshooting

### "Cannot connect to server"
Make sure both servers are running:
- Convex: `npx convex dev`
- Next.js: `npm run dev`

### "Invalid API key"
Update the `AGENT_API_KEY` constant in the test file with a real key from the dashboard.

### "Intent not approved yet"
The acknowledgment test will show a warning if the intent requires manual approval. This is expected behavior.
