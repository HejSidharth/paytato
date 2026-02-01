import { action } from "./_generated/server";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { v } from "convex/values";

const KEYWORDS_AI_SUMMARY_URL =
  "https://api.keywordsai.co/api/request-logs/summary/";

export type KeywordsAiAgentMetrics = {
  totalCost: number;
  totalTokens: number;
  numberOfRequests: number;
};

/**
 * Fetches LLM usage metrics for an agent from Keywords AI (logs summary).
 * Requires KEYWORDS_AI_API_KEY in Convex env. Agents must log to Keywords AI
 * with customer_identifier set to the Paytato agent ID for metrics to appear.
 */
export const getAgentMetrics = action({
  args: {
    agentId: v.id("agents"),
    startTime: v.optional(v.string()),
    endTime: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args: {
      agentId: Id<"agents">;
      startTime?: string;
      endTime?: string;
    }
  ): Promise<KeywordsAiAgentMetrics | null> => {
    const agent = await ctx.runQuery(api.agents.getAgent, {
      agentId: args.agentId,
    });
    if (!agent) {
      return null;
    }

    const apiKey = process.env.KEYWORDS_AI_API_KEY;
    if (!apiKey?.trim()) {
      return null;
    }

    const end = args.endTime
      ? new Date(args.endTime)
      : new Date();
    const start = args.startTime
      ? new Date(args.startTime)
      : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);

    const params = new URLSearchParams({
      customer_identifier: args.agentId,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
    });

    const url = `${KEYWORDS_AI_SUMMARY_URL}?${params.toString()}`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ filters: {} }),
      });
    } catch {
      return null;
    }

    if (!res.ok) {
      return null;
    }

    let data: {
      total_cost?: number;
      total_tokens?: number;
      number_of_requests?: number;
    };
    try {
      data = (await res.json()) as typeof data;
    } catch {
      return null;
    }

    return {
      totalCost: typeof data.total_cost === "number" ? data.total_cost : 0,
      totalTokens: typeof data.total_tokens === "number" ? data.total_tokens : 0,
      numberOfRequests:
        typeof data.number_of_requests === "number"
          ? data.number_of_requests
          : 0,
    };
  },
});
