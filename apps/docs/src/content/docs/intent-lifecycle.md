---
title: Intent Lifecycle
description: Status transitions for payment intents.
---

Payment intents move through a fixed state machine.

```
received
  -> validating
  -> verifying_link
  -> policy_check
  -> budget_hold
  -> awaiting_approval
  -> approved
  -> payment_success

Terminal states:
- cancelled
- expired
- payment_failed
```

## Status reference

| Status | Description |
| --- | --- |
| received | Intent created and queued |
| validating | Request validation in progress |
| verifying_link | Link verification running |
| policy_check | Policy evaluation |
| budget_hold | Hold placed on budget |
| awaiting_approval | Waiting on human decision |
| approved | Approved, webhook sent |
| payment_success | Agent acknowledged and hold converted |
| payment_failed | Execution failed |
| cancelled | Rejected or invalid |
| expired | Approval timeout |

## Acknowledgment window

Agents must acknowledge within 3 minutes of approval. If not, the intent is cancelled and the hold is released.
