---
title: Budgets and Holds
description: Spend limits, holds, and default budget behavior.
---

Budgets cap agent spending and track holds while approvals are pending.

## Budget fields

- `limitAmountCents` and `limitPeriod`
- `currency`
- `spentAmountCents` and `holdAmountCents`
- Optional encrypted payment method (Payfill)

## Holds

When an intent is approved for processing, Paytato places a hold on the selected budget. Holds are released if:

- The intent is cancelled or rejected
- The approval expires
- The agent fails to acknowledge within 3 minutes

## Default budget rules

Selection order:

1. Use the agent-specific `budgetId` if set
2. Otherwise use `organizations.defaultBudgetId`
3. If neither exists, intents are cancelled with `CONFIGURATION_REQUIRED`

## Card storage

Budgets can store an encrypted payment method. Card data is encrypted in the browser with the Payfill public key, and only the encrypted payload is stored.

## Policy settings

Policy settings live on the organization and are configured in the Budgets UI:

- `defaultCurrency`
- `maxAmountCents`
- `autoApproveThresholdCents`
- `allowedMerchantDomains[]`
- `blockedMerchantDomains[]`
