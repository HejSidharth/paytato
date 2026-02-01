import { httpAction } from "../_generated/server";
import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { z } from "zod";
import { authenticateAgent, errorResponse, jsonResponse } from "./agent_auth";

const intentItemSchema = z.object({
  name: z.string().min(1),
  qty: z.number().int().positive(),
  unit_price_cents: z.number().int().nonnegative(),
  currency: z.string().length(3),
  sku: z.string().optional(),
  category: z.string().optional(),
});

const intentSchema = z.object({
  intent_id: z.string().min(8),
  run_id: z.string().min(8).optional(),
  items: z.array(intentItemSchema).min(1),
  total_amount_cents: z.number().int().positive(),
  currency: z.string().length(3),
  payment_link: z.string().url(),
  payment_link_type: z
    .enum(["invoice", "checkout", "cart", "subscription", "unknown"])
    .optional(),
  merchant: z
    .object({
      name: z.string().optional(),
      domain: z.string().optional(),
    })
    .optional(),
  constraints: z
    .object({
      max_amount_cents: z.number().int().positive().optional(),
      must_match_currency: z.boolean().optional(),
      must_be_one_time: z.boolean().optional(),
      deadline: z.number().optional(),
    })
    .optional(),
  callback_url: z.string().url().optional(),
});


export const submitIntent = httpAction(async (ctx, request) => {
  if (request.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  const authResult = await authenticateAgent(ctx, request);
  if (authResult instanceof Response) {
    return authResult;
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch (_error) {
    return errorResponse("Invalid JSON body", 400);
  }

  const parsed = intentSchema.safeParse(payload);
  if (!parsed.success) {
    return errorResponse("Invalid intent payload", 400, parsed.error.flatten());
  }

  const { agentId, orgId } = authResult;
  const body = parsed.data;
  const paymentLinkType = body.payment_link_type ?? "unknown";

  const items = body.items.map((item) => ({
    name: item.name,
    quantity: item.qty,
    unitPriceCents: item.unit_price_cents,
    currency: item.currency.toUpperCase(),
    sku: item.sku,
    category: item.category,
  }));

  const result = await ctx.runMutation(api.intents.createIntentFromAgent, {
    orgId,
    agentId,
    externalId: body.intent_id,
    agentRunId: body.run_id,
    items,
    totalAmountCents: body.total_amount_cents,
    currency: body.currency.toUpperCase(),
    paymentLink: body.payment_link,
    paymentLinkType,
    merchantName: body.merchant?.name,
    merchantDomain: body.merchant?.domain,
    constraints: body.constraints
      ? {
          maxAmountCents: body.constraints.max_amount_cents,
          mustMatchCurrency: body.constraints.must_match_currency,
          mustBeOneTime: body.constraints.must_be_one_time,
          deadline: body.constraints.deadline,
        }
      : undefined,
    callbackUrl: body.callback_url,
  });

  return jsonResponse({
    intentId: result.intentId,
    status: result.status,
    isDuplicate: result.isDuplicate,
  });
});

export const getIntentStatus = httpAction(async (ctx, request) => {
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

  const intentId = url.pathname.slice(prefix.length) as Id<"paymentIntents">;
  if (!intentId) {
    return errorResponse("Intent ID required", 400);
  }

  const intent = await ctx.runQuery(internal.intents.getIntentForAgent, {
    intentId,
    agentId: authResult.agentId,
  });

  if (!intent) {
    return errorResponse("Intent not found", 404);
  }

  return jsonResponse({
    intentId: intent._id,
    status: intent.status,
    totalAmountCents: intent.totalAmountCents,
    currency: intent.currency,
    paymentLink: intent.paymentLink,
    createdAt: intent.createdAt,
    updatedAt: intent.updatedAt,
  });
});

const acknowledgeSchema = z.object({
  metadata: z.object({}).passthrough().optional(),
});

export const acknowledgeIntent = httpAction(async (ctx, request) => {
  if (request.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  const authResult = await authenticateAgent(ctx, request);
  if (authResult instanceof Response) {
    return authResult;
  }

  const url = new URL(request.url);
  const prefix = "/api/v1/intents/";
  const suffixes = ["/acknowledge", "/complete"];
  const matchedSuffix = suffixes.find((suffix) => url.pathname.endsWith(suffix));

  if (!url.pathname.startsWith(prefix) || !matchedSuffix) {
    return errorResponse("Not found", 404);
  }

  const intentId = url.pathname.slice(prefix.length, -matchedSuffix.length) as Id<"paymentIntents">;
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

  // Parse optional metadata
  let metadata: unknown;
  try {
    const body = await request.json();
    const parsed = acknowledgeSchema.safeParse(body);
    if (parsed.success) {
      metadata = parsed.data.metadata;
    }
  } catch {
    // No body or invalid body is okay, metadata is optional
  }

  // Acknowledge the intent (idempotent)
  const result = await ctx.runMutation(internal.intents.acknowledgeIntent, {
    intentId,
    metadata,
  });

  await ctx.runMutation((internal as any).agents.recordAgentRunComplete, {
    agentId: authResult.agentId,
    runId: intent.agentRunId,
    intentId,
  });

  return jsonResponse({
    intentId: result.intentId,
    status: result.status,
    spentAmountCents: result.spentAmountCents,
  });
});
