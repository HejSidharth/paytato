import { internalMutation } from "../_generated/server";
import { ConvexError, v } from "convex/values";
import { releaseHold } from "../lib/holds";

export const expireApproval = internalMutation({
  args: {
    approvalId: v.id("approvals"),
  },
  handler: async (ctx: any, args: { approvalId: string }) => {
    const approval = await ctx.db.get(args.approvalId);
    if (!approval || approval.decision) {
      return null;
    }

    if (approval.expiresAt && Date.now() < approval.expiresAt) {
      return null;
    }

    const intent = await ctx.db.get(approval.intentId);
    if (!intent) {
      throw new ConvexError("Intent not found");
    }

    await ctx.db.patch(approval._id, {
      decision: "rejected",
      decisionReason: "expired",
      decidedAt: Date.now(),
    });

    if (intent.budgetHoldId) {
      await releaseHold(ctx, intent.budgetHoldId, Date.now());
    }

    await ctx.db.patch(intent._id, {
      status: "expired",
      errorCode: "APPROVAL_EXPIRED",
      errorMessage: "Approval request expired",
      updatedAt: Date.now(),
    });

    return { status: "expired" };
  },
});
