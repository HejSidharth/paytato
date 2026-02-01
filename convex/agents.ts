import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import { generateApiKey } from "./lib/crypto";
import { isValidPublicKey } from "./lib/vault";
import { getOrganizationForUser, getOrganizationForUserOrNull } from "./lib/organization";
import { pickRandomAgentAvatar } from "./lib/agent_avatars";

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

    const visibleAgents = agents.filter((agent: any) => !agent.deletedAt);

    return visibleAgents.map((agent: any) => {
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
    const avatarUrl = pickRandomAgentAvatar();

    const agentId = await ctx.db.insert("agents", {
      orgId: org._id,
      name: trimmedName,
      apiKeyHash,
      apiKeyPrefix,
      isActive: true,
      avatarUrl,
      createdAt: now,
      updatedAt: now,
    });

    // Audit log
    await ctx.runMutation((internal as any).audit.recordAuditEvent, {
      orgId: org._id,
      actorType: "user",
      actorId: (await ctx.auth.getUserIdentity())?.subject,
      eventType: "agent_created",
      details: { agentId, agentName: trimmedName },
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

    if (!agent || agent.orgId !== org._id || agent.deletedAt) {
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

    if (!agent || agent.orgId !== org._id || agent.deletedAt) {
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

    // Audit log
    const eventType = args.isActive !== undefined
      ? (args.isActive ? "agent_activated" : "agent_paused")
      : "agent_updated";
    await ctx.runMutation((internal as any).audit.recordAuditEvent, {
      orgId: org._id,
      actorType: "user",
      actorId: (await ctx.auth.getUserIdentity())?.subject,
      eventType,
      details: { agentId: agent._id, agentName: agent.name, updates },
    });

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

    if (!agent || agent.orgId !== org._id || agent.deletedAt) {
      throw new ConvexError("Agent not found");
    }

    // Soft delete by marking as inactive and adding deletedAt
    await ctx.db.patch(agent._id, {
      isActive: false,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Audit log
    await ctx.runMutation((internal as any).audit.recordAuditEvent, {
      orgId: org._id,
      actorType: "user",
      actorId: (await ctx.auth.getUserIdentity())?.subject,
      eventType: "agent_deleted",
      details: { agentId: agent._id, agentName: agent.name },
    });

    return { status: "deleted" };
  },
});

export const getAgentByKeyPrefix = internalQuery({
  args: {
    apiKeyPrefix: v.string(),
  },
  handler: async (ctx: any, args: { apiKeyPrefix: string }) => {
    const agent = await ctx.db
      .query("agents")
      .withIndex("by_key_prefix", (q: any) =>
        q.eq("apiKeyPrefix", args.apiKeyPrefix),
      )
      .first();

    if (!agent || agent.deletedAt) {
      return null;
    }

    return agent;
  },
});

export const getAgent = query({
  args: {
    agentId: v.id("agents"),
  },
  handler: async (ctx: any, args: { agentId: string }) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return null;
    }

    const agent = await ctx.db.get(args.agentId);
    if (!agent || agent.orgId !== org._id || agent.deletedAt) {
      return null;
    }

    const { apiKeyHash, ...safeAgent } = agent;
    return safeAgent;
  },
});

export const getAgentIntents = query({
  args: {
    agentId: v.id("agents"),
  },
  handler: async (ctx: any, args: { agentId: string }) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return [];
    }

    const agent = await ctx.db.get(args.agentId);
    if (!agent || agent.orgId !== org._id || agent.deletedAt) {
      return [];
    }

    const intents = await ctx.db
      .query("paymentIntents")
      .withIndex("by_agent", (q: any) => q.eq("agentId", args.agentId))
      .collect();

    return intents.filter((intent: any) => !intent.deletedAt);
  },
});

export const recordAgentRunStart = internalMutation({
  args: {
    agentId: v.id("agents"),
    runId: v.string(),
    force: v.optional(v.boolean()),
  },
  handler: async (ctx: any, args: { agentId: string; runId: string; force?: boolean }) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent || agent.deletedAt) {
      throw new ConvexError("Agent not found");
    }

    // If agent has an active run and not forcing, return it (idempotent)
    if (
      !args.force &&
      agent.currentRunStatus &&
      agent.currentRunStatus !== "completed" &&
      agent.currentRunId
    ) {
      // Return existing run for resumption
      return {
        status: "resumed",
        runId: agent.currentRunId,
        startedAt: agent.currentRunStartedAt,
        runStatus: agent.currentRunStatus,
        intentId: agent.currentRunIntentId,
      };
    }

    const now = Date.now();

    await ctx.db.patch(agent._id, {
      currentRunId: args.runId,
      currentRunStatus: "started",
      currentRunStartedAt: now,
      currentRunRequestedAt: undefined,
      currentRunCompletedAt: undefined,
      currentRunIntentId: undefined,
      updatedAt: now,
    });

    return { status: "started", runId: args.runId, startedAt: now };
  },
});

export const recordAgentRunRequest = internalMutation({
  args: {
    agentId: v.id("agents"),
    runId: v.optional(v.string()),
    intentId: v.id("paymentIntents"),
  },
  handler: async (
    ctx: any,
    args: { agentId: string; runId?: string; intentId: string },
  ) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent || agent.deletedAt) {
      throw new ConvexError("Agent not found");
    }

    const now = Date.now();
    const runId = args.runId || agent.currentRunId;

    await ctx.db.patch(agent._id, {
      currentRunId: runId,
      currentRunStatus: "request_submitted",
      currentRunRequestedAt: now,
      currentRunIntentId: args.intentId,
      updatedAt: now,
    });

    return { status: "request_submitted", runId };
  },
});

export const recordAgentRunComplete = internalMutation({
  args: {
    agentId: v.id("agents"),
    runId: v.optional(v.string()),
    intentId: v.optional(v.id("paymentIntents")),
  },
  handler: async (
    ctx: any,
    args: { agentId: string; runId?: string; intentId?: string },
  ) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent || agent.deletedAt) {
      throw new ConvexError("Agent not found");
    }

    const now = Date.now();
    const runId = args.runId || agent.currentRunId;

    await ctx.db.patch(agent._id, {
      currentRunId: runId,
      currentRunStatus: "completed",
      currentRunCompletedAt: now,
      currentRunIntentId: args.intentId ?? agent.currentRunIntentId,
      updatedAt: now,
    });

    return { status: "completed", runId };
  },
});

/**
 * Register an encryption public key for an agent.
 * This enables Vault Protocol v1 encrypted payment data delivery.
 *
 * IMPORTANT: This can only be set once. Agents cannot rotate their keypair.
 * If the private key is lost, a new agent must be created.
 */
export const registerEncryptionKey = mutation({
  args: {
    agentId: v.id("agents"),
    publicKey: v.string(),
  },
  handler: async (
    ctx: any,
    args: { agentId: string; publicKey: string }
  ) => {
    const { org } = await getOrganizationForUser(ctx);
    const agent = await ctx.db.get(args.agentId);

    if (!agent || agent.orgId !== org._id || agent.deletedAt) {
      throw new ConvexError("Agent not found");
    }

    // Validate the public key format
    if (!isValidPublicKey(args.publicKey)) {
      throw new ConvexError("Invalid public key format. Expected Base64URL-encoded X25519 public key (32 bytes)");
    }

    // Check if key is already set - no rotation allowed
    if (agent.encryptionPublicKey) {
      throw new ConvexError("Encryption key already registered. Key rotation is not supported. Create a new agent if you need a new keypair.");
    }

    await ctx.db.patch(agent._id, {
      encryptionPublicKey: args.publicKey,
      updatedAt: Date.now(),
    });

    return {
      status: "registered",
      message: "Encryption key registered. Agent can now receive encrypted payment data.",
    };
  },
});

/**
 * Check if an agent has encryption enabled.
 */
export const hasEncryptionKey = query({
  args: {
    agentId: v.id("agents"),
  },
  handler: async (ctx: any, args: { agentId: string }) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return false;
    }

    const agent = await ctx.db.get(args.agentId);
    if (!agent || agent.orgId !== org._id || agent.deletedAt) {
      return false;
    }

    return !!agent.encryptionPublicKey;
  },
});
