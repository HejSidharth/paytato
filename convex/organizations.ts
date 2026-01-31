import { mutation, query } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { requireUser } from "./lib/auth";
import {
  getOrganizationForUser,
  getOrganizationForUserOrNull,
} from "./lib/organization";

export const getMyOrganization = query({
  args: {},
  handler: async (ctx: any) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    return org;
  },
});

export const ensureOrganization = mutation({
  args: {
    name: v.optional(v.string()),
  },
  handler: async (ctx: any, args: { name?: string }) => {
    const identity = await requireUser(ctx);
    const now = Date.now();

    const existingOrg = await ctx.db
      .query("organizations")
      .withIndex("by_owner", (q: any) =>
        q.eq("ownerClerkUserId", identity.subject),
      )
      .first();

    let orgId = existingOrg?._id;
    if (!existingOrg) {
      const fallbackName = identity.name ?? identity.email ?? "My Organization";
      orgId = await ctx.db.insert("organizations", {
        name: args.name?.trim() || fallbackName,
        ownerClerkUserId: identity.subject,
        createdAt: now,
        updatedAt: now,
      });
    } else if (args.name && args.name.trim() && args.name !== existingOrg.name) {
      await ctx.db.patch(existingOrg._id, {
        name: args.name.trim(),
        updatedAt: now,
      });
    }

    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_clerk_user_id", (q: any) =>
        q.eq("clerkUserId", identity.subject),
      )
      .first();

    const userUpdate = {
      orgId: orgId!,
      clerkUserId: identity.subject,
      email: identity.email,
      name: identity.name,
      role: "admin" as const,
      updatedAt: now,
    };

    if (!existingUser) {
      await ctx.db.insert("users", {
        ...userUpdate,
        createdAt: now,
      });
    } else {
      await ctx.db.patch(existingUser._id, userUpdate);
    }

    return await ctx.db.get(orgId!);
  },
});

export const setDefaultBudget = mutation({
  args: {
    budgetId: v.optional(v.id("budgets")),
  },
  handler: async (ctx: any, args: { budgetId?: string }) => {
    const { org } = await getOrganizationForUser(ctx);

    if (args.budgetId) {
      const budget = await ctx.db.get(args.budgetId);
      if (!budget || budget.orgId !== org._id) {
        throw new ConvexError("Budget not found");
      }
    }

    await ctx.db.patch(org._id, {
      defaultBudgetId: args.budgetId,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(org._id);
  },
});

export const updatePolicySettings = mutation({
  args: {
    defaultCurrency: v.optional(v.string()),
    maxAmountCents: v.optional(v.number()),
    autoApproveThresholdCents: v.optional(v.number()),
    allowedMerchantDomains: v.optional(v.array(v.string())),
    blockedMerchantDomains: v.optional(v.array(v.string())),
  },
  handler: async (ctx: any, args: any) => {
    const { org } = await getOrganizationForUser(ctx);
    const now = Date.now();

    const normalizeDomains = (domains?: string[]) =>
      domains
        ?.map((domain) => domain.trim().toLowerCase())
        .filter(Boolean);

    const defaultCurrency = args.defaultCurrency
      ? args.defaultCurrency.trim().toUpperCase()
      : undefined;

    if (defaultCurrency && defaultCurrency.length !== 3) {
      throw new ConvexError("Default currency must be a 3-letter code");
    }

    if (args.maxAmountCents !== undefined && args.maxAmountCents < 0) {
      throw new ConvexError("Max amount must be positive");
    }

    if (
      args.autoApproveThresholdCents !== undefined &&
      args.autoApproveThresholdCents < 0
    ) {
      throw new ConvexError("Auto-approve threshold must be positive");
    }

    await ctx.db.patch(org._id, {
      defaultCurrency,
      maxAmountCents: args.maxAmountCents,
      autoApproveThresholdCents: args.autoApproveThresholdCents,
      allowedMerchantDomains: normalizeDomains(args.allowedMerchantDomains),
      blockedMerchantDomains: normalizeDomains(args.blockedMerchantDomains),
      updatedAt: now,
    });

    return await ctx.db.get(org._id);
  },
});
