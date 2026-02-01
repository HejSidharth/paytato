---
title: Quickstart
description: Run Paytato locally and spin up the docs app.
---

## Prerequisites

- Node.js 18+
- npm

## Install dependencies

```bash
npm install
```

Install docs app dependencies:

```bash
npm --prefix apps/docs install
```

## Environment variables

Create a `.env.local` with at least:

```bash
NEXT_PUBLIC_CONVEX_URL=
CLERK_JWT_ISSUER_DOMAIN=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
RESEND_API_KEY=
RESEND_FROM=
APP_URL=
NEXT_PUBLIC_APP_URL=
```

See [Operations](/operations) for a full list and details.

## Run dev servers

Start Convex and Next.js together:

```bash
npm run dev
```

Open http://localhost:3000

## Run docs site

The docs app runs separately on port 3005:

```bash
npm run docs:dev
```

Open http://localhost:3005

## Common commands

```bash
npm run dev:next
npm run dev:convex
npm run typecheck
npm run lint
```
