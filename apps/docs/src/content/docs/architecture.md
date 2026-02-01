---
title: System Architecture
description: How Paytato is built and how requests flow through the system.
---

Paytato is a Next.js dashboard backed by Convex functions. Clerk handles authentication. Agents integrate through HTTP endpoints and receive webhooks when approvals are complete.

## Stack

- Frontend: Next.js (App Router) + Tailwind CSS
- Backend: Convex (serverless functions + database)
- Auth: Clerk
- Language: TypeScript (strict)

## Primary flow

```
1. Agent -> POST /api/v1/intents
2. Paytato -> verify link, policy, budget hold
3. Human -> approve or reject
4. Paytato -> webhook to agent
5. Agent -> acknowledge / complete
```

## Key modules

- `convex/intents.ts` - intent processing and state transitions
- `convex/approvals.ts` - approval records and decisions
- `convex/internal/webhooks.ts` - webhook delivery and encryption payloads
- `convex/budgets.ts` - budget CRUD
- `app/(dashboard)` - admin dashboard and approvals UI

## Security boundaries

- Agent API access is scoped by API keys stored in Convex
- All routes are protected by Clerk except public auth pages and webhooks
- Card data is encrypted client-side before it reaches Paytato
