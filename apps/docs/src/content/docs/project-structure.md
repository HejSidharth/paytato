---
title: Project Structure
description: Key folders and how to navigate the repo.
---

```
app/                   Next.js App Router pages and layouts
components/            Shared UI and patterns
convex/                Convex functions and schema
docs/                  API docs source (legacy)
lib/                   Shared utilities
sdk/                   Agent SDK source
tests/                 Integration test scripts
apps/docs/             This documentation site (Astro Starlight)
```

## Key files

- `convex/schema.ts` - Database tables and indexes
- `convex/http/intents.ts` - Agent API endpoints
- `convex/internal/webhooks.ts` - Webhook delivery and payloads
- `app/(dashboard)/*` - Authenticated dashboard UI
- `components/ensure-organization.tsx` - First login bootstrap
- `lib/payfill-crypto.ts` - Client-side card encryption

## Run targets

- Dashboard (Next.js): http://localhost:3000
- Docs (Astro): http://localhost:3005
