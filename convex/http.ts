import { httpRouter } from "convex/server";
import { startAgentRun } from "./http/agent_runs";
import { acknowledgeIntent, submitIntent } from "./http/intents";
import { getIntentWithCredentials } from "./http/credentials";

const http = httpRouter();

http.route({
  path: "/api/v1/intents",
  method: "POST",
  handler: submitIntent,
});

http.route({
  path: "/api/v1/agent-runs/start",
  method: "POST",
  handler: startAgentRun,
});

// Combined GET handler for /api/v1/intents/{id} and /api/v1/intents/{id}/credentials
http.route({
  pathPrefix: "/api/v1/intents/",
  method: "GET",
  handler: getIntentWithCredentials,
});

http.route({
  pathPrefix: "/api/v1/intents/",
  method: "POST",
  handler: acknowledgeIntent,
});

export default http;
