import { httpAction } from "../_generated/server";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { authenticateAgent, errorResponse, jsonResponse } from "./agent_auth";

/**
 * Rate limiting: Track last request time per intentId
 * In production, use Redis or similar. For MVP, in-memory with 1 req/sec limit.
 */
const rateLimitMap = new Map<string, number>();
const RATE_LIMIT_MS = 1000; // 1 second

/**
 * Combined GET handler for intent status and credentials.
 * Routes based on URL path:
 * - /api/v1/intents/{id} -> returns basic status
 * - /api/v1/intents/{id}/credentials -> returns encrypted credentials (if approved)
 */
export const getIntentWithCredentials = httpAction(async (ctx, request) => {
  if (request.method !== "GET") {
    return errorResponse("Method not allowed", 405);
  }

  const authResult = await authenticateAgent(ctx, request);
  if (authResult instanceof Response) {
    return authResult;
  }

  const url = new URL(request.url);
  const prefix = "/api/v1/intents/";

  if (!url.pathname.startsWith(prefix)) {
    return errorResponse("Not found", 404);
  }

  const pathAfterPrefix = url.pathname.slice(prefix.length);

  // Check if this is a credentials request
  const credentialsSuffix = "/credentials";
  const isCredentialsRequest = pathAfterPrefix.endsWith(credentialsSuffix);

  // Extract intentId
  const intentId = isCredentialsRequest
    ? (pathAfterPrefix.slice(0, -credentialsSuffix.length) as Id<"paymentIntents">)
    : (pathAfterPrefix as Id<"paymentIntents">);

  if (!intentId) {
    return errorResponse("Intent ID required", 400);
  }

  // Verify the intent belongs to this agent
  const intent = await ctx.runQuery(internal.intents.getIntentForAgent, {
    intentId,
    agentId: authResult.agentId,
  });

  if (!intent) {
    return errorResponse("Intent not found", 404);
  }

  // If not credentials request, return basic status (original behavior)
  if (!isCredentialsRequest) {
    return jsonResponse({
      intentId: intent._id,
      status: intent.status,
      totalAmountCents: intent.totalAmountCents,
      currency: intent.currency,
      paymentLink: intent.paymentLink,
      createdAt: intent.createdAt,
      updatedAt: intent.updatedAt,
    });
  }

  // Rate limiting: 1 req/sec per intentId for credentials endpoint
  const now = Date.now();
  const lastRequest = rateLimitMap.get(intentId);
  if (lastRequest && now - lastRequest < RATE_LIMIT_MS) {
    return errorResponse("Rate limit exceeded. Max 1 request per second.", 429);
  }
  rateLimitMap.set(intentId, now);

  // Check if intent is approved
  if (intent.status !== "approved") {
    return jsonResponse(
      {
        intentId: intent._id,
        status: intent.status,
        ready: false,
        message:
          intent.status === "awaiting_approval"
            ? "Intent is awaiting approval"
            : `Intent status: ${intent.status}`,
        retryAfterMs: 5000,
      },
      202
    );
  }

  // Get encrypted payment method from budget
  const budgetPaymentMethod = await ctx.runQuery(
    (internal as any).internal.webhooks.getBudgetEncryptedPaymentMethod,
    { intentId }
  );

  if (!budgetPaymentMethod?.encryptedPaymentMethod) {
    return errorResponse(
      "No encrypted payment method configured for this budget",
      409
    );
  }

  // Check if credentials have expired (3 min window from approval)
  const approval = intent.approvalId
    ? await ctx.runQuery((internal as any).approvals.getApprovalById, {
        approvalId: intent.approvalId,
      })
    : null;

  const expiresAt = approval?.expiresAt || intent.updatedAt + 3 * 60 * 1000;

  if (Date.now() > expiresAt) {
    return errorResponse(
      "Credentials have expired. Intent must be re-approved.",
      410,
      { errorCode: "CREDENTIALS_EXPIRED" }
    );
  }

  // Return encrypted credentials
  return jsonResponse({
    intentId: intent._id,
    status: "approved",
    ready: true,
    expiresAt,
    paymentLink: intent.paymentLink,
    paymentLinkType: intent.paymentLinkType,
    currency: intent.currency,
    totalAmountCents: intent.totalAmountCents,
    merchant: {
      name: intent.merchantName,
      domain: intent.merchantDomain,
    },
    encryptedPaymentMethod: budgetPaymentMethod.encryptedPaymentMethod,
  });
});
