import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import { budgetPeriod } from "./schema";
import { getOrganizationForUser, getOrganizationForUserOrNull } from "./lib/organization";

// Validator for encrypted payment method (matches schema)
const encryptedPaymentMethodValidator = v.object({
  version: v.literal("v1"),
  algorithm: v.literal("X25519-XSalsa20-Poly1305"),
  ephemeralPublicKey: v.string(),
  nonce: v.string(),
  ciphertext: v.string(),
});

export const listBudgets = query({
  args: {},
  handler: async (ctx: any) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return [];
    }
    return await ctx.db
      .query("budgets")
      .withIndex("by_org", (q: any) => q.eq("orgId", org._id))
      .collect();
  },
});

export const createBudget = mutation({
  args: {
    name: v.string(),
    limitAmountCents: v.number(),
    limitPeriod: budgetPeriod,
    currency: v.string(),
    // Optional encrypted payment method (encrypted client-side)
    encryptedPaymentMethod: v.optional(encryptedPaymentMethodValidator),
    cardLast4: v.optional(v.string()),
    cardBrand: v.optional(v.string()),
  },
  handler: async (
    ctx: any,
    args: {
      name: string;
      limitAmountCents: number;
      limitPeriod: "daily" | "weekly" | "monthly" | "total";
      currency: string;
      encryptedPaymentMethod?: {
        version: "v1";
        algorithm: "X25519-XSalsa20-Poly1305";
        ephemeralPublicKey: string;
        nonce: string;
        ciphertext: string;
      };
      cardLast4?: string;
      cardBrand?: string;
    },
  ) => {
    const { org } = await getOrganizationForUser(ctx);
    const now = Date.now();
    const trimmedName = args.name.trim();
    const currency = args.currency.toUpperCase();

    if (!trimmedName) {
      throw new ConvexError("Budget name is required");
    }

    if (args.limitAmountCents <= 0) {
      throw new ConvexError("Budget limit must be greater than 0");
    }

    if (currency.length !== 3) {
      throw new ConvexError("Currency must be a 3-letter code");
    }

    // Validate card metadata if provided
    if (args.cardLast4 && !/^\d{4}$/.test(args.cardLast4)) {
      throw new ConvexError("Card last 4 must be exactly 4 digits");
    }

    const budgetId = await ctx.db.insert("budgets", {
      orgId: org._id,
      name: trimmedName,
      limitAmountCents: args.limitAmountCents,
      limitPeriod: args.limitPeriod,
      currency,
      spentAmountCents: 0,
      holdAmountCents: 0,
      encryptedPaymentMethod: args.encryptedPaymentMethod,
      cardLast4: args.cardLast4,
      cardBrand: args.cardBrand,
      createdAt: now,
      updatedAt: now,
    });

    // Audit log
    await ctx.runMutation((internal as any).audit.recordAuditEvent, {
      orgId: org._id,
      actorType: "user",
      actorId: (await ctx.auth.getUserIdentity())?.subject,
      eventType: "budget_created",
      details: { budgetId, budgetName: trimmedName, limitAmountCents: args.limitAmountCents, currency },
    });

    return { budgetId };
  },
});

export const updateBudget = mutation({
  args: {
    budgetId: v.id("budgets"),
    name: v.optional(v.string()),
    limitAmountCents: v.optional(v.number()),
    limitPeriod: v.optional(budgetPeriod),
    currency: v.optional(v.string()),
    // Optional encrypted payment method (encrypted client-side)
    encryptedPaymentMethod: v.optional(encryptedPaymentMethodValidator),
    cardLast4: v.optional(v.string()),
    cardBrand: v.optional(v.string()),
    // Set to true to remove the payment method
    removePaymentMethod: v.optional(v.boolean()),
  },
  handler: async (
    ctx: any,
    args: {
      budgetId: string;
      name?: string;
      limitAmountCents?: number;
      limitPeriod?: "daily" | "weekly" | "monthly" | "total";
      currency?: string;
      encryptedPaymentMethod?: {
        version: "v1";
        algorithm: "X25519-XSalsa20-Poly1305";
        ephemeralPublicKey: string;
        nonce: string;
        ciphertext: string;
      };
      cardLast4?: string;
      cardBrand?: string;
      removePaymentMethod?: boolean;
    },
  ) => {
    const { org } = await getOrganizationForUser(ctx);
    const budget = await ctx.db.get(args.budgetId);

    if (!budget || budget.orgId !== org._id) {
      throw new ConvexError("Budget not found");
    }

    const updates: Record<string, unknown> = {
      updatedAt: Date.now(),
    };

    if (args.name !== undefined) {
      const trimmedName = args.name.trim();
      if (!trimmedName) {
        throw new ConvexError("Budget name is required");
      }
      updates.name = trimmedName;
    }

    if (args.limitAmountCents !== undefined) {
      if (args.limitAmountCents <= 0) {
        throw new ConvexError("Budget limit must be greater than 0");
      }
      updates.limitAmountCents = args.limitAmountCents;
    }

    if (args.limitPeriod !== undefined) {
      updates.limitPeriod = args.limitPeriod;
    }

    if (args.currency !== undefined) {
      const currency = args.currency.toUpperCase();
      if (currency.length !== 3) {
        throw new ConvexError("Currency must be a 3-letter code");
      }
      updates.currency = currency;
    }

    // Handle payment method updates
    if (args.removePaymentMethod) {
      updates.encryptedPaymentMethod = undefined;
      updates.cardLast4 = undefined;
      updates.cardBrand = undefined;
    } else if (args.encryptedPaymentMethod) {
      // Validate card metadata if provided
      if (args.cardLast4 && !/^\d{4}$/.test(args.cardLast4)) {
        throw new ConvexError("Card last 4 must be exactly 4 digits");
      }
      updates.encryptedPaymentMethod = args.encryptedPaymentMethod;
      updates.cardLast4 = args.cardLast4;
      updates.cardBrand = args.cardBrand;
    }

    await ctx.db.patch(budget._id, updates);

    // Audit log
    await ctx.runMutation((internal as any).audit.recordAuditEvent, {
      orgId: org._id,
      actorType: "user",
      actorId: (await ctx.auth.getUserIdentity())?.subject,
      eventType: "budget_updated",
      details: { budgetId: budget._id, budgetName: budget.name, updates },
    });

    return await ctx.db.get(budget._id);
  },
});

export const deleteBudget = mutation({
  args: {
    budgetId: v.id("budgets"),
  },
  handler: async (ctx: any, args: { budgetId: string }) => {
    const { org } = await getOrganizationForUser(ctx);
    const budget = await ctx.db.get(args.budgetId);

    if (!budget || budget.orgId !== org._id) {
      throw new ConvexError("Budget not found");
    }

    // Check if budget has any active holds
    if (budget.holdAmountCents > 0) {
      throw new ConvexError("Cannot delete budget with active holds");
    }

    // Check if budget is the default
    if (org.defaultBudgetId === budget._id) {
      throw new ConvexError("Cannot delete the default budget. Set a different default first.");
    }

    // Check if any agents are using this budget
    const agents = await ctx.db
      .query("agents")
      .withIndex("by_org", (q: any) => q.eq("orgId", org._id))
      .collect();
    
    const agentsUsingBudget = agents.filter((agent: any) => agent.budgetId === budget._id);
    if (agentsUsingBudget.length > 0) {
      throw new ConvexError(`Cannot delete budget. ${agentsUsingBudget.length} agent(s) are using it.`);
    }

    await ctx.db.delete(budget._id);

    // Audit log
    await ctx.runMutation((internal as any).audit.recordAuditEvent, {
      orgId: org._id,
      actorType: "user",
      actorId: (await ctx.auth.getUserIdentity())?.subject,
      eventType: "budget_deleted",
      details: { budgetId: budget._id, budgetName: budget.name },
    });

    return { status: "deleted" };
  },
});
