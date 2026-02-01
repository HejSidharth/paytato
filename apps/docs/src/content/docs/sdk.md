---
title: Agent SDK
description: TypeScript SDK usage and examples.
---

The SDK provides a higher-level wrapper around the Agent API.

## Install

```bash
npm install @paytato/sdk
```

## Basic usage

```ts
import { PaytatoAgent } from "@paytato/sdk";

const agent = new PaytatoAgent({
  apiKey: "ptk_YOUR_API_KEY",
  baseUrl: "https://YOUR_DEPLOYMENT.convex.site/api/v1",
});

const run = await agent.startRun();

const intent = await agent.submitIntent({
  items: [{ name: "Product", qty: 1, unitPriceCents: 1999, currency: "USD" }],
  totalAmountCents: 1999,
  currency: "USD",
  paymentLink: "https://example.com/checkout",
  paymentLinkType: "checkout",
});

const approved = await intent.waitForApproval({ timeoutMs: 180000 });
if (approved) {
  await intent.complete({ metadata: { method: "playwright" } });
}
```

## Vault Protocol

If the agent registers an encryption public key, webhooks include an encrypted `vault` payload that can be decrypted by the agent SDK.
