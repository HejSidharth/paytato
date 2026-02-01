import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const budgetPeriod = v.union(
  v.literal("daily"),
  v.literal("weekly"),
  v.literal("monthly"),
  v.literal("total"),
);

export const paymentIntentStatus = v.union(
  v.literal("received"),
  v.literal("validating"),
  v.literal("verifying_link"),
  v.literal("policy_check"),
  v.literal("budget_hold"),
  v.literal("awaiting_approval"),
  v.literal("approved"),
  v.literal("executing_payment"),
  v.literal("payment_success"),
  v.literal("payment_failed"),
  v.literal("cancelled"),
  v.literal("expired"),
);

export const paymentLinkType = v.union(
  v.literal("invoice"),
  v.literal("checkout"),
  v.literal("cart"),
  v.literal("subscription"),
  v.literal("unknown"),
);

export default defineSchema({
  organizations: defineTable({
    name: v.string(),
    ownerClerkUserId: v.string(),
    defaultBudgetId: v.optional(v.id("budgets")),
    defaultCurrency: v.optional(v.string()),
    maxAmountCents: v.optional(v.number()),
    autoApproveThresholdCents: v.optional(v.number()),
    allowedMerchantDomains: v.optional(v.array(v.string())),
    blockedMerchantDomains: v.optional(v.array(v.string())),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_owner", ["ownerClerkUserId"]),

  users: defineTable({
    orgId: v.id("organizations"),
    clerkUserId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    role: v.union(
      v.literal("admin"),
      v.literal("approver"),
      v.literal("viewer"),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_user_id", ["clerkUserId"])
    .index("by_org", ["orgId"]),

  agents: defineTable({
    orgId: v.id("organizations"),
    name: v.string(),
    apiKeyHash: v.string(),
    apiKeyPrefix: v.string(),
    isActive: v.boolean(),
    budgetId: v.optional(v.id("budgets")),
    avatarUrl: v.optional(v.string()),
    // Vault Protocol v1: X25519 public key for encrypted payment data
    encryptionPublicKey: v.optional(v.string()),
    // Agent run tracking
    currentRunId: v.optional(v.string()),
    currentRunStatus: v.optional(
      v.union(
        v.literal("started"),
        v.literal("request_submitted"),
        v.literal("completed"),
      ),
    ),
    currentRunStartedAt: v.optional(v.number()),
    currentRunRequestedAt: v.optional(v.number()),
    currentRunCompletedAt: v.optional(v.number()),
    currentRunIntentId: v.optional(v.id("paymentIntents")),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_org", ["orgId"])
    .index("by_key_prefix", ["apiKeyPrefix"]),

  budgets: defineTable({
    orgId: v.id("organizations"),
    name: v.string(),
    limitAmountCents: v.number(),
    limitPeriod: budgetPeriod,
    currency: v.string(),
    spentAmountCents: v.number(),
    holdAmountCents: v.number(),
    // Encrypted payment method (only Payfill can decrypt)
    encryptedPaymentMethod: v.optional(
      v.object({
        version: v.literal("v1"),
        algorithm: v.literal("X25519-XSalsa20-Poly1305"),
        ephemeralPublicKey: v.string(),
        nonce: v.string(),
        ciphertext: v.string(),
      })
    ),
    cardLast4: v.optional(v.string()),
    cardBrand: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_org", ["orgId"]),

  budgetHolds: defineTable({
    orgId: v.id("organizations"),
    budgetId: v.id("budgets"),
    intentId: v.id("paymentIntents"),
    amountCents: v.number(),
    currency: v.string(),
    status: v.union(
      v.literal("active"),
      v.literal("released"),
      v.literal("converted"),
    ),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
  })
    .index("by_budget", ["budgetId"])
    .index("by_intent", ["intentId"])
    .index("by_org", ["orgId"]),

  auditEvents: defineTable({
    orgId: v.id("organizations"),
    actorType: v.union(
      v.literal("user"),
      v.literal("agent"),
      v.literal("system"),
    ),
    actorId: v.optional(v.string()),
    eventType: v.string(),
    details: v.optional(v.any()),
    createdAt: v.number(),
  }).index("by_org", ["orgId", "createdAt"]),

  paymentIntents: defineTable({
    orgId: v.id("organizations"),
    agentId: v.id("agents"),
    externalId: v.string(),
    status: paymentIntentStatus,
    agentRunId: v.optional(v.string()),
    items: v.array(
      v.object({
        name: v.string(),
        quantity: v.number(),
        unitPriceCents: v.number(),
        currency: v.string(),
        sku: v.optional(v.string()),
        category: v.optional(v.string()),
      }),
    ),
    totalAmountCents: v.number(),
    currency: v.string(),
    paymentLink: v.string(),
    paymentLinkType: paymentLinkType,
    merchantName: v.optional(v.string()),
    merchantDomain: v.optional(v.string()),
    verificationReportId: v.optional(v.id("verificationReports")),
    budgetHoldId: v.optional(v.id("budgetHolds")),
    approvalId: v.optional(v.id("approvals")),
    policyDecision: v.optional(
      v.union(v.literal("approved"), v.literal("needs_approval"), v.literal("rejected")),
    ),
    policyReasons: v.optional(v.array(v.string())),
    errorCode: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
    deletedAt: v.optional(v.number()),
    deletedByUserId: v.optional(v.id("users")),
    constraints: v.optional(
      v.object({
        maxAmountCents: v.optional(v.number()),
        mustMatchCurrency: v.optional(v.boolean()),
        mustBeOneTime: v.optional(v.boolean()),
        deadline: v.optional(v.number()),
      }),
    ),
    callbackUrl: v.optional(v.string()),
    webhookDelivered: v.optional(v.boolean()),
    webhookAttempts: v.optional(v.number()),
    webhookError: v.optional(v.string()),
    acknowledgedAt: v.optional(v.number()),
    acknowledgmentMetadata: v.optional(v.any()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_org", ["orgId"])
    .index("by_agent", ["agentId"])
    .index("by_external_id", ["orgId", "externalId"])
    .index("by_status", ["status"]),

  verificationReports: defineTable({
    orgId: v.id("organizations"),
    intentId: v.id("paymentIntents"),
    originalUrl: v.string(),
    finalUrl: v.string(),
    redirectCount: v.number(),
    domain: v.string(),
    extractedAmountCents: v.optional(v.number()),
    extractedCurrency: v.optional(v.string()),
    extractedMerchantName: v.optional(v.string()),
    verified: v.boolean(),
    flags: v.array(v.string()),
    riskScore: v.number(),
    createdAt: v.number(),
  }).index("by_intent", ["intentId"]),

  approvals: defineTable({
    intentId: v.id("paymentIntents"),
    approvalTokenHash: v.string(),
    requestedUserId: v.optional(v.id("users")),
    decision: v.optional(
      v.union(v.literal("approved"), v.literal("rejected")),
    ),
    decisionReason: v.optional(v.string()),
    decidedAt: v.optional(v.number()),
    requestedAt: v.number(),
    expiresAt: v.optional(v.number()),
    channel: v.optional(v.string()),
  })
    .index("by_intent", ["intentId"])
    .index("by_token_hash", ["approvalTokenHash"]),

  ledgerEntries: defineTable({
    orgId: v.id("organizations"),
    intentId: v.id("paymentIntents"),
    type: v.union(v.literal("spend"), v.literal("refund")),
    amountCents: v.number(),
    currency: v.string(),
    createdAt: v.number(),
  })
    .index("by_org", ["orgId"])
    .index("by_intent", ["intentId"]),
});
