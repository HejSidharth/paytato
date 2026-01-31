import { internalQuery, mutation, query } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { generateApiKey } from "./lib/crypto";
import { getOrganizationForUser, getOrganizationForUserOrNull } from "./lib/organization";

export const listAgents = query({
  args: {},
  handler: async (ctx: any) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return [];
    }
    const agents = await ctx.db
      .query("agents")
      .withIndex("by_org", (q: any) => q.eq("orgId", org._id))
      .collect();

    return agents.map((agent: any) => {
      const { apiKeyHash, ...safeAgent } = agent;
      return safeAgent;
    });
  },
});

export const createAgent = mutation({
  args: {
    name: v.string(),
  },
  handler: async (ctx: any, args: { name: string }) => {
    const { org } = await getOrganizationForUser(ctx);
    const now = Date.now();
    const trimmedName = args.name.trim();

    if (!trimmedName) {
      throw new ConvexError("Agent name is required");
    }
    const { apiKey, apiKeyHash, apiKeyPrefix } = generateApiKey();

    const agentId = await ctx.db.insert("agents", {
      orgId: org._id,
      name: trimmedName,
      apiKeyHash,
      apiKeyPrefix,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    return { agentId, apiKey, apiKeyPrefix };
  },
});

export const updateAgentBudget = mutation({
  args: {
    agentId: v.id("agents"),
    budgetId: v.optional(v.id("budgets")),
  },
  handler: async (
    ctx: any,
    args: { agentId: string; budgetId?: string },
  ) => {
    const { org } = await getOrganizationForUser(ctx);
    const agent = await ctx.db.get(args.agentId);

    if (!agent || agent.orgId !== org._id) {
      throw new ConvexError("Agent not found");
    }

    if (args.budgetId) {
      const budget = await ctx.db.get(args.budgetId);
      if (!budget || budget.orgId !== org._id) {
        throw new ConvexError("Budget not found");
      }
    }

    await ctx.db.patch(agent._id, {
      budgetId: args.budgetId,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(agent._id);
  },
});

export const updateAgent = mutation({
  args: {
    agentId: v.id("agents"),
    name: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (
    ctx: any,
    args: { agentId: string; name?: string; isActive?: boolean },
  ) => {
    const { org } = await getOrganizationForUser(ctx);
    const agent = await ctx.db.get(args.agentId);

    if (!agent || agent.orgId !== org._id) {
      throw new ConvexError("Agent not found");
    }

    const updates: Record<string, unknown> = {
      updatedAt: Date.now(),
    };

    if (args.name !== undefined) {
      const trimmedName = args.name.trim();
      if (!trimmedName) {
        throw new ConvexError("Agent name is required");
      }
      updates.name = trimmedName;
    }

    if (args.isActive !== undefined) {
      updates.isActive = args.isActive;
    }

    await ctx.db.patch(agent._id, updates);
    return await ctx.db.get(agent._id);
  },
});

export const deleteAgent = mutation({
  args: {
    agentId: v.id("agents"),
  },
  handler: async (ctx: any, args: { agentId: string }) => {
    const { org } = await getOrganizationForUser(ctx);
    const agent = await ctx.db.get(args.agentId);

    if (!agent || agent.orgId !== org._id) {
      throw new ConvexError("Agent not found");
    }

    // Soft delete by marking as inactive and adding deletedAt
    await ctx.db.patch(agent._id, {
      isActive: false,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });

    return { status: "deleted" };
  },
});

export const getAgentByKeyPrefix = internalQuery({
  args: {
    apiKeyPrefix: v.string(),
  },
  handler: async (ctx: any, args: { apiKeyPrefix: string }) => {
    return await ctx.db
      .query("agents")
      .withIndex("by_key_prefix", (q: any) =>
        q.eq("apiKeyPrefix", args.apiKeyPrefix),
      )
      .first();
  },
});
