import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import { paymentLinkType } from "./schema";
import { generateApprovalToken, hashString } from "./lib/crypto";
import { releaseHold, convertHoldToSpend } from "./lib/holds";
import { evaluatePolicy } from "./lib/policy";
import { getOrganizationForUser, getOrganizationForUserOrNull } from "./lib/organization";
import { verifyPaymentLink } from "./lib/verification";

const intentItemValidator = v.object({
  name: v.string(),
  quantity: v.number(),
  unitPriceCents: v.number(),
  currency: v.string(),
  sku: v.optional(v.string()),
  category: v.optional(v.string()),
});

export const listIntents = query({
  args: {},
  handler: async (ctx: any) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return [];
    }
    const intents = await ctx.db
      .query("paymentIntents")
      .withIndex("by_org", (q: any) => q.eq("orgId", org._id))
      .collect();
    return intents.filter((intent: any) => !intent.deletedAt);
  },
});

export const getIntent = query({
  args: {
    intentId: v.id("paymentIntents"),
  },
  handler: async (ctx: any, args: { intentId: string }) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return null;
    }
    const intent = await ctx.db.get(args.intentId);

    if (!intent || intent.orgId !== org._id) {
      return null;
    }

    return intent;
  },
});

export const getIntentForAgent = internalQuery({
  args: {
    intentId: v.id("paymentIntents"),
    agentId: v.id("agents"),
  },
  handler: async (ctx: any, args: { intentId: string; agentId: string }) => {
    const intent = await ctx.db.get(args.intentId);
    if (!intent || intent.agentId !== args.agentId || intent.deletedAt) {
      return null;
    }
    return intent;
  },
});

export const createIntentFromAgent = mutation({
  args: {
    orgId: v.id("organizations"),
    agentId: v.id("agents"),
    externalId: v.string(),
    agentRunId: v.optional(v.string()),
    items: v.array(intentItemValidator),
    totalAmountCents: v.number(),
    currency: v.string(),
    paymentLink: v.string(),
    paymentLinkType: paymentLinkType,
    merchantName: v.optional(v.string()),
    merchantDomain: v.optional(v.string()),
    constraints: v.optional(
      v.object({
        maxAmountCents: v.optional(v.number()),
        mustMatchCurrency: v.optional(v.boolean()),
        mustBeOneTime: v.optional(v.boolean()),
        deadline: v.optional(v.number()),
      }),
    ),
    callbackUrl: v.optional(v.string()),
  },
  handler: async (ctx: any, args: any) => {
    const now = Date.now();
    const internalAny = internal as any;

    if (!args.items.length) {
      throw new ConvexError("Intent must include at least one item");
    }

    if (args.totalAmountCents <= 0) {
      throw new ConvexError("Total amount must be greater than 0");
    }

    const currency = args.currency.toUpperCase();
    const itemsTotal = args.items.reduce(
      (sum: number, item: { unitPriceCents: number; quantity: number }) =>
        sum + item.unitPriceCents * item.quantity,
      0,
    );

    if (itemsTotal !== args.totalAmountCents) {
      throw new ConvexError("Item total does not match intent total");
    }

    for (const item of args.items) {
      if (item.currency.toUpperCase() !== currency) {
        throw new ConvexError("Item currency must match intent currency");
      }
    }

    const existing = await ctx.db
      .query("paymentIntents")
      .withIndex("by_external_id", (q: any) =>
        q.eq("orgId", args.orgId).eq("externalId", args.externalId),
      )
      .first();

    if (existing) {
      return {
        intentId: existing._id,
        status: existing.status,
        isDuplicate: true,
      };
    }

    const intentId = await ctx.db.insert("paymentIntents", {
      orgId: args.orgId,
      agentId: args.agentId,
      externalId: args.externalId,
      status: "received",
      agentRunId: args.agentRunId,
      items: args.items,
      totalAmountCents: args.totalAmountCents,
      currency,
      paymentLink: args.paymentLink,
      paymentLinkType: args.paymentLinkType,
      merchantName: args.merchantName,
      merchantDomain: args.merchantDomain,
      constraints: args.constraints,
      callbackUrl: args.callbackUrl,
      createdAt: now,
      updatedAt: now,
    });

    if (args.agentRunId) {
      const agent = await ctx.db.get(args.agentId);
      if (agent) {
        const hasActiveRun =
          agent.currentRunStatus && agent.currentRunStatus !== "completed";
        const runIdMatches =
          !agent.currentRunId || agent.currentRunId === args.agentRunId;

        if (!hasActiveRun || runIdMatches) {
          await ctx.db.patch(agent._id, {
            currentRunId: args.agentRunId,
            currentRunStatus: "request_submitted",
            currentRunRequestedAt: now,
            currentRunIntentId: intentId,
            currentRunStartedAt: agent.currentRunStartedAt ?? now,
            updatedAt: now,
          });
        }
      }
    }

    await ctx.scheduler.runAfter(0, internalAny.intents.processIntent, {
      intentId,
    });

    return { intentId, status: "received", isDuplicate: false };
  },
});

export const processIntent = internalMutation({
  args: {
    intentId: v.id("paymentIntents"),
  },
  handler: async (ctx: any, args: { intentId: string }) => {
    const internalAny = internal as any;
    const intent = await ctx.db.get(args.intentId);
    if (!intent || intent.status !== "received" || intent.deletedAt) {
      return null;
    }

    const now = Date.now();

    await ctx.db.patch(intent._id, {
      status: "verifying_link",
      updatedAt: now,
    });

    let verification;
    try {
      verification = verifyPaymentLink({
        paymentLink: intent.paymentLink,
        merchantDomain: intent.merchantDomain,
      });
    } catch (_error) {
      await ctx.db.patch(intent._id, {
        status: "cancelled",
        errorCode: "INVALID_PAYMENT_LINK",
        errorMessage: "Payment link could not be parsed",
        updatedAt: Date.now(),
      });
      return null;
    }

    const reportId = await ctx.db.insert("verificationReports", {
      orgId: intent.orgId,
      intentId: intent._id,
      originalUrl: verification.originalUrl,
      finalUrl: verification.finalUrl,
      redirectCount: verification.redirectCount,
      domain: verification.domain,
      extractedAmountCents: intent.totalAmountCents,
      extractedCurrency: intent.currency,
      extractedMerchantName: intent.merchantName,
      verified: verification.verified,
      flags: verification.flags,
      riskScore: verification.riskScore,
      createdAt: now,
    });

    await ctx.db.patch(intent._id, {
      status: "policy_check",
      verificationReportId: reportId,
      updatedAt: now,
    });

    const org = await ctx.db.get(intent.orgId);
    if (!org) {
      throw new ConvexError("Organization not found");
    }

    const policy = evaluatePolicy(
      {
        defaultCurrency: org.defaultCurrency,
        maxAmountCents: org.maxAmountCents,
        autoApproveThresholdCents: org.autoApproveThresholdCents,
        allowedMerchantDomains: org.allowedMerchantDomains,
        blockedMerchantDomains: org.blockedMerchantDomains,
      },
      {
        totalAmountCents: intent.totalAmountCents,
        currency: intent.currency,
        domain: verification.domain,
        verified: verification.verified,
        flags: verification.flags,
      },
    );

    await ctx.db.patch(intent._id, {
      policyDecision: policy.decision,
      policyReasons: policy.reasons,
      updatedAt: now,
    });

    if (policy.decision === "rejected") {
      await ctx.db.patch(intent._id, {
        status: "cancelled",
        errorCode: "POLICY_BLOCKED",
        errorMessage: "Rejected by policy",
        updatedAt: Date.now(),
      });
      return null;
    }

    await ctx.db.patch(intent._id, {
      status: "budget_hold",
      updatedAt: Date.now(),
    });

    const agent = await ctx.db.get(intent.agentId);
    const budgetId = agent?.budgetId ?? org.defaultBudgetId;

    if (!budgetId) {
      await ctx.db.patch(intent._id, {
        status: "cancelled",
        errorCode: "CONFIGURATION_REQUIRED",
        errorMessage: "No default budget configured",
        updatedAt: Date.now(),
      });
      return null;
    }

    const budget = await ctx.db.get(budgetId);
    if (!budget || budget.orgId !== org._id) {
      await ctx.db.patch(intent._id, {
        status: "cancelled",
        errorCode: "BUDGET_NOT_FOUND",
        errorMessage: "Budget not found",
        updatedAt: Date.now(),
      });
      return null;
    }

    if (budget.currency !== intent.currency) {
      await ctx.db.patch(intent._id, {
        status: "cancelled",
        errorCode: "CURRENCY_MISMATCH",
        errorMessage: "Budget currency mismatch",
        updatedAt: Date.now(),
      });
      return null;
    }

    const available =
      budget.limitAmountCents - budget.spentAmountCents - budget.holdAmountCents;
    if (available < intent.totalAmountCents) {
      await ctx.db.patch(intent._id, {
        status: "cancelled",
        errorCode: "INSUFFICIENT_BUDGET",
        errorMessage: "Insufficient budget available",
        updatedAt: Date.now(),
      });
      return null;
    }

    const holdId = await ctx.db.insert("budgetHolds", {
      orgId: org._id,
      budgetId: budget._id,
      intentId: intent._id,
      amountCents: intent.totalAmountCents,
      currency: intent.currency,
      status: "active",
      createdAt: Date.now(),
    });

    await ctx.db.patch(budget._id, {
      holdAmountCents: budget.holdAmountCents + intent.totalAmountCents,
      updatedAt: Date.now(),
    });

    const nextStatus =
      policy.decision === "approved" ? "approved" : "awaiting_approval";

    await ctx.db.patch(intent._id, {
      status: nextStatus,
      budgetHoldId: holdId,
      updatedAt: Date.now(),
    });

    if (nextStatus === "awaiting_approval") {
      const approvalToken = generateApprovalToken();
      const approvalTokenHash = hashString(approvalToken);
      const expiresAt = Date.now() + 30 * 60 * 1000;
      const approvers = await ctx.db
        .query("users")
        .withIndex("by_org", (q: any) => q.eq("orgId", org._id))
        .collect();
      const approver =
        approvers.find((user: any) => user.role === "admin") ??
        approvers[0];

      console.log("[processIntent] Found approvers:", approvers.length);
      console.log("[processIntent] Selected approver:", approver?._id, "email:", approver?.email);

      const approvalId = await ctx.db.insert("approvals", {
        intentId: intent._id,
        approvalTokenHash,
        requestedUserId: approver?._id,
        requestedAt: Date.now(),
        expiresAt,
        channel: "email",
      });

      await ctx.db.patch(intent._id, {
        approvalId,
        updatedAt: Date.now(),
      });

      if (approver?.email) {
        await ctx.scheduler.runAfter(
          0,
          internalAny["internal/approvals"].sendApprovalEmail,
          {
            to: approver.email,
            approvalToken,
            intentId: intent._id,
            amountCents: intent.totalAmountCents,
            currency: intent.currency,
            merchantName: intent.merchantName,
          },
        );
      }

      await ctx.scheduler.runAfter(
        expiresAt - Date.now(),
        internalAny["internal/approvalExpirations"].expireApproval,
        {
          approvalId,
        },
      );

      // Audit log
      await ctx.runMutation((internal as any).audit.recordAuditEvent, {
        orgId: org._id,
        actorType: "agent",
        actorId: intent.agentId,
        eventType: "payment_intent_created",
        details: {
          intentId: intent._id,
          externalId: intent.externalId,
          amountCents: intent.totalAmountCents,
          currency: intent.currency,
          merchantName: intent.merchantName,
          merchantDomain: intent.merchantDomain,
        },
      });
    } else if (nextStatus === "approved") {
      // Auto-approved by policy
      await ctx.runMutation((internal as any).audit.recordAuditEvent, {
        orgId: org._id,
        actorType: "system",
        eventType: "payment_intent_approved",
        details: {
          intentId: intent._id,
          externalId: intent.externalId,
          amountCents: intent.totalAmountCents,
          currency: intent.currency,
          autoApproved: true,
          policyDecision: policy.decision,
        },
      });
    }

    return { status: nextStatus };
  },
});

export const deleteIntent = mutation({
  args: {
    intentId: v.id("paymentIntents"),
  },
  handler: async (ctx: any, args: { intentId: string }) => {
    const { identity, org } = await getOrganizationForUser(ctx);
    const intent = await ctx.db.get(args.intentId);

    if (!intent || intent.orgId !== org._id) {
      throw new ConvexError("Intent not found");
    }

    if (intent.deletedAt) {
      return { status: "already_deleted" };
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_user_id", (q: any) =>
        q.eq("clerkUserId", identity.subject),
      )
      .first();

    if (intent.budgetHoldId) {
      await releaseHold(ctx, intent.budgetHoldId, Date.now());
    }

    await ctx.db.patch(intent._id, {
      status: "cancelled",
      errorCode: "DELETED",
      errorMessage: "Intent deleted by admin",
      deletedAt: Date.now(),
      deletedByUserId: user?._id,
      updatedAt: Date.now(),
    });

    return { status: "deleted" };
  },
});

export const bulkDeleteIntents = mutation({
  args: {
    intentIds: v.array(v.id("paymentIntents")),
  },
  handler: async (ctx: any, args: { intentIds: string[] }) => {
    const { identity, org } = await getOrganizationForUser(ctx);
    const now = Date.now();

    // Limit to 50 at once to prevent accidents
    if (args.intentIds.length > 50) {
      throw new ConvexError("Cannot delete more than 50 requests at once");
    }

    if (args.intentIds.length === 0) {
      return { deleted: 0, skipped: 0 };
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_user_id", (q: any) =>
        q.eq("clerkUserId", identity.subject),
      )
      .first();

    let deleted = 0;
    let skipped = 0;

    for (const intentId of args.intentIds) {
      const intent = await ctx.db.get(intentId);

      // Skip if not found, wrong org, or already deleted
      if (!intent || intent.orgId !== org._id) {
        skipped++;
        continue;
      }

      if (intent.deletedAt) {
        skipped++;
        continue;
      }

      // Release budget hold if exists
      if (intent.budgetHoldId) {
        await releaseHold(ctx, intent.budgetHoldId, now);
      }

      // Mark as deleted
      await ctx.db.patch(intent._id, {
        status: "cancelled",
        errorCode: "DELETED",
        errorMessage: "Intent deleted by admin",
        deletedAt: now,
        deletedByUserId: user?._id,
        updatedAt: now,
      });

      deleted++;
    }

    return { deleted, skipped };
  },
});

export const acknowledgeIntent = internalMutation({
  args: {
    intentId: v.id("paymentIntents"),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx: any, args: { intentId: string; metadata?: unknown }) => {
    const intent = await ctx.db.get(args.intentId);
    
    if (!intent) {
      throw new ConvexError("Intent not found");
    }

    // Idempotent: if already acknowledged, return success
    if (intent.acknowledgedAt) {
      return { 
        status: "already_acknowledged", 
        intentId: args.intentId,
        spentAmountCents: intent.totalAmountCents 
      };
    }

    // Can only acknowledge approved intents
    if (intent.status !== "approved") {
      throw new ConvexError(`Cannot acknowledge intent with status: ${intent.status}`);
    }

    // Convert hold to actual spend
    if (intent.budgetHoldId) {
      await convertHoldToSpend(ctx, intent.budgetHoldId, Date.now());
    }

    // Update intent status
    await ctx.db.patch(args.intentId, {
      status: "payment_success",
      acknowledgedAt: Date.now(),
      acknowledgmentMetadata: args.metadata,
      updatedAt: Date.now(),
    });

    // Create ledger entry for the spend
    await ctx.db.insert("ledgerEntries", {
      orgId: intent.orgId,
      intentId: args.intentId,
      type: "spend",
      amountCents: intent.totalAmountCents,
      currency: intent.currency,
      createdAt: Date.now(),
    });

    // Audit log
    await ctx.runMutation((internal as any).audit.recordAuditEvent, {
      orgId: intent.orgId,
      actorType: "agent",
      actorId: intent.agentId,
      eventType: "payment_intent_completed",
      details: {
        intentId: intent._id,
        externalId: intent.externalId,
        amountCents: intent.totalAmountCents,
        currency: intent.currency,
        metadata: args.metadata,
      },
    });

    return {
      status: "acknowledged",
      intentId: args.intentId,
      spentAmountCents: intent.totalAmountCents
    };
  },
});
