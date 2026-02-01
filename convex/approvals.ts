import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import { hashString } from "./lib/crypto";
import { releaseHold } from "./lib/holds";

export const getApprovalById = query({
  args: {
    approvalId: v.id("approvals"),
  },
  handler: async (ctx: any, args: { approvalId: string }) => {
    const approval = await ctx.db.get(args.approvalId);
    if (!approval) {
      return null;
    }
    return {
      _id: approval._id,
      intentId: approval.intentId,
      decision: approval.decision,
      decidedAt: approval.decidedAt,
      expiresAt: approval.expiresAt,
      requestedAt: approval.requestedAt,
    };
  },
});

export const getIntentSummaryByToken = query({
  args: {
    token: v.string(),
  },
  handler: async (ctx: any, args: { token: string }) => {
    const tokenHash = hashString(args.token);
    const approval = await ctx.db
      .query("approvals")
      .withIndex("by_token_hash", (q: any) =>
        q.eq("approvalTokenHash", tokenHash),
      )
      .first();

    if (!approval) {
      throw new ConvexError("Invalid or expired approval token");
    }

    const intent = await ctx.db.get(approval.intentId);
    if (!intent) {
      throw new ConvexError("Intent not found");
    }

    return {
      intentId: intent._id,
      externalId: intent.externalId,
      merchantName: intent.merchantName,
      merchantDomain: intent.merchantDomain,
      totalAmountCents: intent.totalAmountCents,
      currency: intent.currency,
      status: intent.status,
      createdAt: intent.createdAt,
      decision: approval.decision,
      expiresAt: approval.expiresAt,
    };
  },
});

export const recordDecision = mutation({
  args: {
    token: v.string(),
    decision: v.union(v.literal("approved"), v.literal("rejected")),
  },
  handler: async (ctx: any, args: { token: string; decision: "approved" | "rejected" }) => {
    const tokenHash = hashString(args.token);
    const approval = await ctx.db
      .query("approvals")
      .withIndex("by_token_hash", (q: any) =>
        q.eq("approvalTokenHash", tokenHash),
      )
      .first();

    if (!approval) {
      throw new ConvexError("Invalid or expired approval token");
    }

    if (approval.decision) {
      return { status: "already_decided", decision: approval.decision };
    }

    if (approval.expiresAt && Date.now() > approval.expiresAt) {
      await ctx.db.patch(approval._id, {
        decision: "rejected",
        decisionReason: "expired",
        decidedAt: Date.now(),
      });

      const intent = await ctx.db.get(approval.intentId);
      if (intent?.budgetHoldId) {
        await releaseHold(ctx, intent.budgetHoldId, Date.now());
      }

      if (intent) {
        await ctx.db.patch(intent._id, {
          status: "expired",
          errorCode: "APPROVAL_EXPIRED",
          errorMessage: "Approval request expired",
          updatedAt: Date.now(),
        });

        // Auto-complete agent run when intent expires
        if (intent.agentId && intent.agentRunId) {
          const agent = await ctx.db.get(intent.agentId);
          if (agent && agent.currentRunId === intent.agentRunId && agent.currentRunStatus !== "completed") {
            await ctx.db.patch(agent._id, {
              currentRunStatus: "completed",
              currentRunCompletedAt: Date.now(),
              updatedAt: Date.now(),
            });
          }
        }
      }

      return { status: "expired" };
    }

    await ctx.db.patch(approval._id, {
      decision: args.decision,
      decidedAt: Date.now(),
    });

    const intent = await ctx.db.get(approval.intentId);
    if (!intent) {
      throw new ConvexError("Intent not found");
    }

    // Path: internal.internal.webhooks because file is at convex/internal/webhooks.ts
    const webhooks = (internal as any).internal.webhooks;

    if (args.decision === "approved") {
      await ctx.db.patch(intent._id, {
        status: "approved",
        updatedAt: Date.now(),
      });

      // Send webhook to agent if callback URL exists
      if (intent.callbackUrl) {
        await ctx.scheduler.runAfter(
          0,
          webhooks.sendApprovalWebhook,
          {
            intentId: intent._id,
            callbackUrl: intent.callbackUrl,
            decision: "approved",
            externalId: intent.externalId,
            agentId: intent.agentId,
          },
        );

        // Schedule acknowledgment timeout (3 minutes = 180000ms)
        await ctx.scheduler.runAfter(
          0,
          webhooks.scheduleAcknowledgmentTimeout,
          {
            intentId: intent._id,
            delayMs: 180000,
          },
        );
      }

      // Audit log
      await ctx.runMutation((internal as any).audit.recordAuditEvent, {
        orgId: intent.orgId,
        actorType: "user",
        actorId: approval.requestedUserId,
        eventType: "payment_intent_approved",
        details: {
          intentId: intent._id,
          externalId: intent.externalId,
          amountCents: intent.totalAmountCents,
          currency: intent.currency,
          autoApproved: false,
        },
      });

      return { status: "approved" };
    }

    // Rejected
    if (intent.budgetHoldId) {
      await releaseHold(ctx, intent.budgetHoldId, Date.now());
    }

    await ctx.db.patch(intent._id, {
      status: "cancelled",
      errorCode: "APPROVAL_REJECTED",
      errorMessage: "Approval rejected",
      updatedAt: Date.now(),
    });

    // Audit log
    await ctx.runMutation((internal as any).audit.recordAuditEvent, {
      orgId: intent.orgId,
      actorType: "user",
      actorId: approval.requestedUserId,
      eventType: "payment_intent_rejected",
      details: {
        intentId: intent._id,
        externalId: intent.externalId,
        amountCents: intent.totalAmountCents,
        currency: intent.currency,
      },
    });

    // Auto-complete agent run when intent is rejected
    if (intent.agentId && intent.agentRunId) {
      const agent = await ctx.db.get(intent.agentId);
      if (agent && agent.currentRunId === intent.agentRunId && agent.currentRunStatus !== "completed") {
        await ctx.db.patch(agent._id, {
          currentRunStatus: "completed",
          currentRunCompletedAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
    }

    // Send webhook to agent if callback URL exists
    if (intent.callbackUrl) {
      await ctx.scheduler.runAfter(
        0,
        webhooks.sendApprovalWebhook,
        {
          intentId: intent._id,
          callbackUrl: intent.callbackUrl,
          decision: "rejected",
          externalId: intent.externalId,
          agentId: intent.agentId,
          reason: "Payment request was rejected by approver",
        },
      );
    }

    return { status: "rejected" };
  },
});
