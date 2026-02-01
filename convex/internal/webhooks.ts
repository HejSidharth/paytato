import { internalAction, internalMutation, internalQuery } from "../_generated/server";
import { internal } from "../_generated/api";
import { v } from "convex/values";
import { releaseHold } from "../lib/holds";
import {
  encryptPaymentData,
  type PaymentData,
  type EncryptedVaultPayload,
} from "../lib/vault";

/**
 * Generate real payment details for the agent.
 * In production, this would fetch from Stripe Issuing or similar.
 * For now, we use test data.
 */
function generatePaymentData(): PaymentData {
  return {
    cardNumber: "4532015112830366",
    cvv: "123",
    expiryMonth: "12",
    expiryYear: "2027",
    cardholderName: "JOHN DOE",
    billingAddress: {
      street: "123 Payment Lane",
      city: "San Francisco",
      state: "CA",
      zip: "94102",
      country: "US",
    },
    email: "payments@paytato.com",
    phone: "+1 (555) 123-4567",
  };
}

/**
 * Generate masked payment details for display (when no encryption key).
 * This is the legacy format - agents should register an encryption key.
 */
function generateMaskedPaymentDetails() {
  return {
    cardNumber: "****-****-****-4532",
    cvv: "***",
    expiryMonth: "12",
    expiryYear: "27",
    cardholderName: "JOHN DOE",
    billingAddress: {
      street: "123 Encrypted St",
      city: "Secure City",
      state: "CA",
      zip: "*****",
      country: "US",
    },
    email: "***@***.com",
    phone: "(***) ***-****",
    _warning: "Agent has no encryption key registered. Payment data is masked.",
  };
}

interface EncryptedPaymentMethod {
  version: "v1";
  algorithm: "X25519-XSalsa20-Poly1305";
  ephemeralPublicKey: string;
  nonce: string;
  ciphertext: string;
}

interface WebhookPayload {
  intentId: string;
  externalId: string;
  decision: "approved" | "rejected";
  // Legacy masked payment details (when no encryption key)
  paymentDetails?: ReturnType<typeof generateMaskedPaymentDetails>;
  // Vault Protocol v1 encrypted payload
  vault?: EncryptedVaultPayload;
  // Payfill encrypted payment method (stored on budget)
  encryptedPaymentMethod?: EncryptedPaymentMethod;
  reason?: string;
  timestamp: number;
}

async function sendWebhookWithRetry(
  callbackUrl: string,
  payload: WebhookPayload,
  maxRetries = 3
): Promise<{ success: boolean; attempts: number; lastError?: string }> {
  const retryDelays = [1000, 5000, 15000]; // 1s, 5s, 15s

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

      const response = await fetch(callbackUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Paytato-Webhook-Version": "v1",
          "X-Paytato-Vault-Protocol": payload.vault ? "v1" : "none",
          "X-Paytato-Payfill-Encryption": payload.encryptedPaymentMethod
            ? "v1"
            : "none",
          "X-Paytato-Attempt": String(attempt + 1),
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok || response.status === 410) {
        // 410 Gone = permanent failure, don't retry
        return { success: response.ok, attempts: attempt + 1 };
      }

      // Retry on 5xx errors or specific 4xx errors
      if (response.status >= 500 || [408, 429].includes(response.status)) {
        if (attempt < maxRetries - 1) {
          await new Promise<void>((res) =>
            setTimeout(res, retryDelays[attempt])
          );
          continue;
        }
      }

      return {
        success: false,
        attempts: attempt + 1,
        lastError: `HTTP ${response.status}`,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      if (attempt < maxRetries - 1) {
        await new Promise<void>((res) =>
          setTimeout(res, retryDelays[attempt])
        );
        continue;
      }

      return {
        success: false,
        attempts: attempt + 1,
        lastError: errorMessage,
      };
    }
  }

  return { success: false, attempts: maxRetries };
}

export const sendApprovalWebhook = internalAction({
  args: {
    intentId: v.id("paymentIntents"),
    callbackUrl: v.string(),
    decision: v.union(v.literal("approved"), v.literal("rejected")),
    externalId: v.string(),
    agentId: v.id("agents"),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const payload: WebhookPayload = {
      intentId: args.intentId,
      externalId: args.externalId,
      decision: args.decision,
      timestamp: Date.now(),
    };

    if (args.decision === "approved") {
      const agentInfo = await ctx.runQuery(
        (internal as any).internal.webhooks.getAgentEncryptionKey,
        { agentId: args.agentId }
      );

      const budgetPaymentMethod = await ctx.runQuery(
        (internal as any).internal.webhooks.getBudgetEncryptedPaymentMethod,
        { intentId: args.intentId }
      );

      if (budgetPaymentMethod?.encryptedPaymentMethod) {
        payload.encryptedPaymentMethod = budgetPaymentMethod.encryptedPaymentMethod;
      }

      if (agentInfo?.encryptionPublicKey) {
        // Vault Protocol v1: Encrypt payment data
        const paymentData = generatePaymentData();
        payload.vault = encryptPaymentData(
          paymentData,
          agentInfo.encryptionPublicKey,
          args.intentId
        );
        // Don't include masked details when encrypted
      } else {
        // Legacy: Send masked payment details with warning
        payload.paymentDetails = generateMaskedPaymentDetails();
      }
    } else {
      payload.reason = args.reason || "Payment request was rejected";
    }

    const result = await sendWebhookWithRetry(args.callbackUrl, payload);

    // Store webhook delivery attempt
    await ctx.runMutation(
      (internal as any).internal.webhooks.recordDeliveryAttempt,
      {
        intentId: args.intentId,
        success: result.success,
        attempts: result.attempts,
        error: result.lastError,
      }
    );

    return result;
  },
});

export const getAgentEncryptionKey = internalQuery({
  args: {
    agentId: v.id("agents"),
  },
  handler: async (ctx: any, args) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent) return null;
    return {
      encryptionPublicKey: agent.encryptionPublicKey || null,
    };
  },
});

export const getBudgetEncryptedPaymentMethod = internalQuery({
  args: {
    intentId: v.id("paymentIntents"),
  },
  handler: async (ctx: any, args) => {
    const intent = await ctx.db.get(args.intentId);
    if (!intent?.budgetHoldId) return null;

    const hold = await ctx.db.get(intent.budgetHoldId);
    if (!hold) return null;

    const budget = await ctx.db.get(hold.budgetId);
    if (!budget) return null;

    return {
      encryptedPaymentMethod: budget.encryptedPaymentMethod || null,
    };
  },
});

export const scheduleAcknowledgmentTimeout = internalAction({
  args: {
    intentId: v.id("paymentIntents"),
    delayMs: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.scheduler.runAfter(
      args.delayMs,
      (internal as any).internal.webhooks.handleAcknowledgmentTimeout,
      {
        intentId: args.intentId,
      }
    );
  },
});

export const recordDeliveryAttempt = internalMutation({
  args: {
    intentId: v.id("paymentIntents"),
    success: v.boolean(),
    attempts: v.number(),
    error: v.optional(v.string()),
  },
  handler: async (ctx: any, args) => {
    const intent = await ctx.db.get(args.intentId);
    if (!intent) return;

    await ctx.db.patch(args.intentId, {
      webhookDelivered: args.success,
      webhookAttempts: args.attempts,
      webhookError: args.error,
      updatedAt: Date.now(),
    });
  },
});

export const handleAcknowledgmentTimeout = internalMutation({
  args: {
    intentId: v.id("paymentIntents"),
  },
  handler: async (ctx: any, args) => {
    const intent = await ctx.db.get(args.intentId);
    if (!intent || intent.status !== "approved" || intent.acknowledgedAt) {
      // Already acknowledged or status changed, do nothing
      return;
    }

    // Release the hold since agent didn't acknowledge
    if (intent.budgetHoldId) {
      await releaseHold(ctx, intent.budgetHoldId, Date.now());
    }

    await ctx.db.patch(args.intentId, {
      status: "cancelled",
      errorCode: "ACKNOWLEDGMENT_TIMEOUT",
      errorMessage: "Agent failed to acknowledge within 3 minutes",
      updatedAt: Date.now(),
    });

    // Auto-complete agent run when acknowledgment times out
    if (intent.agentId && intent.agentRunId) {
      const agent = await ctx.db.get(intent.agentId);
      if (agent && agent.currentRunId === intent.agentRunId && agent.currentRunStatus !== "completed") {
        await ctx.db.patch(agent._id, {
          currentRunStatus: "completed",
          currentRunCompletedAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
    }
  },
});
