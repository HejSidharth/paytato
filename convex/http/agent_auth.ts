import type { Id } from "../_generated/dataModel";
import { internal } from "../_generated/api";
import { verifyApiKey } from "../lib/crypto";

type AgentAuthResult = {
  agentId: Id<"agents">;
  orgId: Id<"organizations">;
};

export function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json",
    },
  });
}

export function errorResponse(message: string, status = 400, details?: unknown) {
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

export async function authenticateAgent(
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
