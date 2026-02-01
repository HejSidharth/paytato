# AGENTS.md - Paytato Development Guide

This repo is a Convex + Next.js (App Router) sandbox MVP for Paytato.
Use this guide when making changes.

## Project Stack

- Frontend: Next.js 16 (App Router) + Tailwind CSS
- Backend: Convex (serverless functions)
- Auth: Clerk
- Language: TypeScript (strict)

## Commands

```bash
# Install dependencies
npm install

# Run dev servers (Convex + Next.js)
npm run dev

# Run Next.js dev server only
npm run dev:next

# Run Convex dev server only
npm run dev:convex

# Production build
npm run build

# Typecheck
npm run typecheck

# Lint
npm run lint
```

### Single test

There is no test runner configured yet. When tests are added, standard usage will be:

```bash
npm test -- path/to/file.test.ts
```

## Convex Setup Notes

- Convex requires a deployment configured via `npx convex dev`.
- `NEXT_PUBLIC_CONVEX_URL` must be set before running the app.
- `convex/_generated` is normally produced by Convex codegen; stubs exist to unblock compilation.
- After schema changes, re-run `npx convex dev` to regenerate types.

## Auth (Clerk)

- Proxy protects all routes except `/`, `/sign-in`, `/sign-up`, `/approve`, and `/api/webhooks/*`.
- The dashboard layout enforces auth on the server.
- `EnsureOrganization` runs on the client to create a workspace record on first login.
- `ConvexAuthGate` prevents Convex queries from running before auth is ready.

## Code Style

### Imports

Order imports:

1. External packages
2. Internal modules (`@/...`)
3. Types (use `import type`)

```ts
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Metadata } from "next";
```

### Naming

- Tables: `camelCase` plural (e.g., `paymentIntents`)
- Functions: `camelCase` verbs (e.g., `createAgent`)
- Components: `PascalCase` (e.g., `AgentsView`)
- Constants: `SCREAMING_SNAKE`
- Env vars: `SCREAMING_SNAKE`

### TypeScript

- Strict mode is on.
- Avoid `any`; use explicit types for UI state where hooks are untyped.
- Use `v.*` validators on all Convex arguments.
- Return types should be explicit for shared helpers.

### Error Handling

- Throw `ConvexError` for user-facing failures.
- Prefer early validation and explicit error messages.

```ts
import { ConvexError } from "convex/values";

if (!identity) {
  throw new ConvexError("Authentication required");
}
```

## Convex Conventions

- Queries read; mutations write. Use `query`/`mutation` from `convex/_generated/server`.
- Keep cross-table logic in helper modules in `convex/lib/*`.
- No external API calls in mutations/queries (use Actions later).

## Frontend Conventions

- Server Components by default; add `"use client"` only when needed.
- Keep route UI in `app/(dashboard)/*` and public UI in `app/`.
- Reuse layout styling tokens from `app/globals.css`.
- Keep copy concise and avoid placeholder lorem ipsum.

## UI Guidelines

- Purposeful typography and color usage; avoid generic defaults.
- Use rounded surfaces and subtle gradients already defined in `globals.css`.
- Prefer explicit spacing and consistent rhythm (4/8/12/16/24px).

## Data Model Summary (Phase 2/3)

- `organizations`: org/workspace records (includes `defaultBudgetId` + policy settings)
- `users`: Clerk users mapped to orgs
- `agents`: API keys + metadata (includes optional `budgetId` override)
- `budgets`: spend limits
- `budgetHolds`: holds (future use)
- `paymentIntents`: agent-submitted requests
- `verificationReports`: link verification results
- `approvals`: approval decisions
- `ledgerEntries`: spend records
- `auditEvents`: append-only logs (future use)

## Budget Selection Rules

- Use agent-specific `budgetId` when set.
- Otherwise use `organizations.defaultBudgetId`.
- If neither exists, block holds in Phase 3 and surface a configuration error.

## Policy Settings (Phase 3)

- `defaultCurrency`
- `maxAmountCents`
- `autoApproveThresholdCents`
- `allowedMerchantDomains[]`
- `blockedMerchantDomains[]`

## Files to Know

- `convex/schema.ts` — tables & indexes
- `convex/organizations.ts` — org bootstrap
- `convex/agents.ts` — agent CRUD
- `convex/budgets.ts` — budget CRUD
- `convex/budgetHolds.ts` — budget hold queries
- `convex/intents.ts` — payment intent logic
- `convex/intents.ts` — intent processing pipeline (internal)
- `convex/lib/policy.ts` — policy evaluation
- `convex/lib/verification.ts` — link verification helpers
- `convex/verificationReports.ts` — verification report queries
- `convex/approvals.ts` — approval decisions
- `convex/internal/approvals.ts` — email approval sender
- `convex/internal/approvalExpirations.ts` — approval expiration handler
- `convex/http.ts` — HTTP router
- `convex/http/intents.ts` — agent-facing endpoints
- `components/sidebar.tsx` — dashboard nav
- `components/convex-auth-gate.tsx` — Convex auth guard
- `components/ensure-organization.tsx` — org bootstrap on login
- `app/(dashboard)/layout.tsx` — auth-protected layout
- `app/(dashboard)/intents/*` — intents UI
- `sdk/*` — agent SDK

## Environment Variables

```
NEXT_PUBLIC_CONVEX_URL=
CLERK_JWT_ISSUER_DOMAIN=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
RESEND_API_KEY=
RESEND_FROM=
APP_URL=
NEXT_PUBLIC_APP_URL=
KEYWORDS_AI_API_KEY=
```

- **KEYWORDS_AI_API_KEY** (Convex): Optional. When set, the dashboard can pull per-agent LLM metrics from Keywords AI (logs summary API). Set in Convex dashboard (Settings → Environment Variables). Agents must log to Keywords AI with `customer_identifier` set to the Paytato agent ID for metrics to appear per agent.

Add Stripe/Vapi vars in later phases.

## Payfill Encryption (MVP)

Card data is encrypted in the browser using X25519-XSalsa20-Poly1305 before it reaches Paytato.
The public key is hardcoded for MVP in `lib/payfill-crypto.ts`.

```
PAYFILL_PUBLIC_KEY=Pb0-r92Br2e2oAoZ9BVpx_l28IN9N8pbXjpkub6F_2o
PAYFILL_PRIVATE_KEY=UEc19-t9jIQL4hK9rN5WU4VlbNxeTlddpfGT0eCD-5g
```

Keep the private key in Payfill only. Paytato never uses or stores it.

## Roadmap (Next Phases)

- Phase 3: Link verification, policy engine, budget holds, intent state machine transitions.
- Phase 4: Email approvals with magic links and timeout handling.
- Phase 5: Stripe Issuing virtual card execution + webhook reconciliation.
- Phase 6: Vapi voice approvals.
- Phase 7: Outbound webhooks + test agent harness.
- `app/approve/page.tsx` — email approval landing
