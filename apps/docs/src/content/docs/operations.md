---
title: Environment and Setup
description: Convex setup, Clerk notes, and environment variables.
---

## Environment variables

```
NEXT_PUBLIC_CONVEX_URL=
CLERK_JWT_ISSUER_DOMAIN=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
RESEND_API_KEY=
RESEND_FROM=
APP_URL=
NEXT_PUBLIC_APP_URL=
```

Notes:

- `APP_URL` is used for email approval links
- `NEXT_PUBLIC_CONVEX_URL` must be set before running

## Convex setup

Run Convex locally:

```bash
npx convex dev
```

After schema changes, re-run `npx convex dev` to regenerate types.

## Clerk auth

- All routes are protected except `/`, `/sign-in`, `/sign-up`, `/approve`, and `/api/webhooks/*`
- `EnsureOrganization` creates the org record on first login
- `ConvexAuthGate` prevents queries before auth is ready

## Running services

```bash
npm run dev          # Next.js + Convex
npm run dev:next     # Next.js only
npm run dev:convex   # Convex only
npm run docs:dev     # Docs on port 3005
```
