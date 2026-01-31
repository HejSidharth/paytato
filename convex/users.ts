import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireUser } from "./lib/auth";

export const getCurrentUser = query({
  args: {},
  handler: async (ctx: any) => {
    const identity = await requireUser(ctx);
    return await ctx.db
      .query("users")
      .withIndex("by_clerk_user_id", (q: any) =>
        q.eq("clerkUserId", identity.subject),
      )
      .first();
  },
});

export const updateCurrentUser = mutation({
  args: {
    name: v.optional(v.string()),
  },
  handler: async (ctx: any, args: { name?: string }) => {
    const identity = await requireUser(ctx);
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_user_id", (q: any) =>
        q.eq("clerkUserId", identity.subject),
      )
      .first();

    if (!existing) {
      return null;
    }

    await ctx.db.patch(existing._id, {
      name: args.name?.trim() || existing.name,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(existing._id);
  },
});
