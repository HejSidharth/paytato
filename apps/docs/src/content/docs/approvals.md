---
title: Approvals
description: Human approval flows and acknowledgments.
---

Approvals are required unless policy auto-approves a request.

## Approval flow

1. Intent enters `awaiting_approval`
2. Human approves or rejects in the dashboard or via email link
3. Webhook is sent to the agent
4. Agent acknowledges within 3 minutes

## Acknowledgment

Acknowledgment converts the budget hold to spend. Use either endpoint:

```
POST /api/v1/intents/{intentId}/acknowledge
POST /api/v1/intents/{intentId}/complete
```

Metadata is optional and stored with the acknowledgment.

## Timeouts

If the agent does not acknowledge within 3 minutes, the intent is cancelled and the hold is released.
