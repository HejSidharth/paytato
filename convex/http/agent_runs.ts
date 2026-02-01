import { httpAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { z } from "zod";
import { generateRunId } from "../lib/crypto";
import { authenticateAgent, errorResponse, jsonResponse } from "./agent_auth";

const startRunSchema = z.object({
  run_id: z.string().min(8).optional(),
  force: z.boolean().optional(),
});

export const startAgentRun = httpAction(async (ctx, request) => {
  if (request.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  const authResult = await authenticateAgent(ctx, request);
  if (authResult instanceof Response) {
    return authResult;
  }

  let payload: unknown = {};
  try {
    payload = await request.json();
  } catch (_error) {
    return errorResponse("Invalid JSON body", 400);
  }

  const parsed = startRunSchema.safeParse(payload);
  if (!parsed.success) {
    return errorResponse("Invalid start payload", 400, parsed.error.flatten());
  }

  const runId = parsed.data.run_id ?? generateRunId();

  try {
    const result = await ctx.runMutation(
      (internal as any).agents.recordAgentRunStart,
      {
        agentId: authResult.agentId,
        runId,
        force: parsed.data.force,
      },
    );

    // Include additional fields for resume flow
    const response: Record<string, unknown> = {
      runId: result.runId,
      status: result.status,
      startedAt: result.startedAt,
    };

    // Add resume-specific fields if returning existing run
    if (result.status === "resumed") {
      response.runStatus = result.runStatus;
      if (result.intentId) {
        response.intentId = result.intentId;
      }
    }

    return jsonResponse(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to start run";
    return errorResponse(message, 500);
  }
});
