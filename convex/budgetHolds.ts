import { query } from "./_generated/server";
import { v } from "convex/values";
import { getOrganizationForUserOrNull } from "./lib/organization";

export const getHoldForIntent = query({
  args: {
    intentId: v.optional(v.id("paymentIntents")),
  },
  handler: async (ctx: any, args: { intentId?: string }) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return null;
    }

    if (!args.intentId) {
      return null;
    }

    const hold = await ctx.db
      .query("budgetHolds")
      .withIndex("by_intent", (q: any) => q.eq("intentId", args.intentId))
      .first();

    if (!hold || hold.orgId !== org._id) {
      return null;
    }

    return hold;
  },
});
