---
title: Data Model
description: Database tables and how they relate.
---

Paytato stores its state in Convex. Tables use camelCase plural names.

## Core tables

### organizations

Workspace records, policy settings, and the default budget.

- `defaultBudgetId`
- `defaultCurrency`
- `maxAmountCents`
- `autoApproveThresholdCents`
- `allowedMerchantDomains[]`
- `blockedMerchantDomains[]`

### users

Clerk users mapped to organizations with roles:

- `admin`, `approver`, `viewer`

### agents

Agent API keys and optional overrides:

- `apiKeyHash`, `apiKeyPrefix`
- `budgetId` override
- `encryptionPublicKey` for Vault Protocol
- run tracking fields (`currentRunId`, `currentRunStatus`, etc.)

### budgets

Spend limits and optional encrypted payment method data:

- `limitAmountCents`, `limitPeriod`, `currency`
- `spentAmountCents`, `holdAmountCents`
- `encryptedPaymentMethod` (Payfill encrypted payload)
- `cardLast4`, `cardBrand` (display only)

### budgetHolds

Temporary holds created during approval:

- `amountCents`, `currency`, `status`
- `intentId`, `budgetId`

### paymentIntents

Agent submitted requests:

- Items, totals, currency, payment link
- Verification and policy metadata
- `status` and error fields
- `callbackUrl` for webhooks

### approvals

Approval state and tokens.

### verificationReports

Link verification and risk scoring.

### ledgerEntries

Spend and refund records.

### auditEvents

Append-only logs.

## Budget selection rules

1. Use agent `budgetId` if set
2. Otherwise use `organizations.defaultBudgetId`
3. If neither exists, intents are cancelled with a configuration error
