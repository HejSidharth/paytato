import { httpAction } from "../_generated/server";
import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { z } from "zod";
import { verifyApiKey } from "../lib/crypto";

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

type AgentAuthResult = {
  agentId: Id<"agents">;
  orgId: Id<"organizations">;
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json",
    },
  });
}

function errorResponse(message: string, status = 400, details?: unknown) {
  return jsonResponse({ error: message, details }, status);
}

function getBearerToken(request: Request) {
  const header = request.headers.get("authorization");
  if (!header) {
    return null;
  }
  const [scheme, token] = header.split(" ");
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) {
    return null;
  }
  return token.trim();
}

async function authenticateAgent(
  ctx: { runQuery: any },
  request: Request,
): Promise<AgentAuthResult | Response> {
  const apiKey = getBearerToken(request);
  if (!apiKey) {
    return errorResponse("Missing bearer token", 401);
  }

  const apiKeyPrefix = apiKey.slice(0, 10);
  const agent = await ctx.runQuery(internal.agents.getAgentByKeyPrefix, {
    apiKeyPrefix,
  });

  if (!agent || !agent.isActive) {
    return errorResponse("Invalid API key", 401);
  }

  if (!verifyApiKey(apiKey, agent.apiKeyHash)) {
    return errorResponse("Invalid API key", 401);
  }

  return {
    agentId: agent._id as Id<"agents">,
    orgId: agent.orgId as Id<"organizations">,
  };
}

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
