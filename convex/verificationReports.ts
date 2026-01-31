import { query } from "./_generated/server";
import { v } from "convex/values";
import { getOrganizationForUserOrNull } from "./lib/organization";

export const getReportForIntent = query({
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

    const report = await ctx.db
      .query("verificationReports")
      .withIndex("by_intent", (q: any) => q.eq("intentId", args.intentId))
      .first();

    if (!report || report.orgId !== org._id) {
      return null;
    }

    return report;
  },
});
