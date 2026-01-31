import { mutation, query } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { hashString } from "./lib/crypto";
import { releaseHold } from "./lib/holds";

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

    if (args.decision === "approved") {
      await ctx.db.patch(intent._id, {
        status: "approved",
        updatedAt: Date.now(),
      });
      return { status: "approved" };
    }

    if (intent.budgetHoldId) {
      await releaseHold(ctx, intent.budgetHoldId, Date.now());
    }

    await ctx.db.patch(intent._id, {
      status: "cancelled",
      errorCode: "APPROVAL_REJECTED",
      errorMessage: "Approval rejected",
      updatedAt: Date.now(),
    });

    return { status: "rejected" };
  },
});
