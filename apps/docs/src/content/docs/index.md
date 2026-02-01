---
title: Paytato Documentation
description: Paytato is a payment orchestration platform for AI agents with human approval.
---

Paytato lets AI agents request payments while humans stay in control. Agents submit intents, Paytato verifies the request, applies policy and budget holds, then routes the request for approval. Approved requests are acknowledged by the agent to convert holds into spend.

## Quick links

- [Quickstart](/quickstart)
- [Agent API](/agent-api)
- [Webhooks](/webhooks)
- [Security](/security)
- [Testing](/testing)

:::note
This docs site is a separate app that runs on http://localhost:3005.
Use `npm run docs:dev` from the repo root to start it.
:::

## High level workflow

```
Agent -> Paytato -> Approver -> Webhook -> Agent -> Acknowledge
```

Paytato is built with Next.js (App Router) for the dashboard, Convex for the backend, and Clerk for authentication. See [Architecture](/architecture) for the full flow.
