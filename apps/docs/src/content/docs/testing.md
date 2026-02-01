---
title: Testing
description: Integration tests and local workflow checks.
---

There is no automated test runner wired into the root yet. The `tests/` folder contains Python-based integration scripts.

## Prerequisites

1. Python 3.8+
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
source venv/bin/activate
pip install -r requirements.txt
```

## Run script

```bash
python3 test_payment_workflow.py
```

Update `AGENT_API_KEY` in the script with a real key from the dashboard.

## Expected flows

- Happy path: submit, approve, acknowledge
- Rejection path: submit, reject
- Timeout path: approve, no acknowledgment, auto-cancel
