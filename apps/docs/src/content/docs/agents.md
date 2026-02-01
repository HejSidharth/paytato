---
title: Agents and Runs
description: Agent keys, run tracking, and budgets.
---

Agents are API clients that submit payment intents. Each agent has its own API key and optional budget override.

## Agent API keys

- Keys are created in the dashboard under Agents
- Keys are required for all `/api/v1/*` endpoints

## Run tracking

Agents can start a run to group shopping activity:

```
POST /api/v1/agent-runs/start
```

### Run states

- `started`
- `request_submitted`
- `completed`

The start endpoint is idempotent. If an active run exists, the server returns `status: "resumed"` plus the current run status and optional intent ID.

## Encryption keys

Agents can register a Vault Protocol public key. When present, approval webhooks include `vault` with encrypted payment data.
