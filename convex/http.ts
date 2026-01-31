import { httpRouter } from "convex/server";
import { getIntentStatus, submitIntent } from "./http/intents";

const http = httpRouter();

http.route({
  path: "/api/v1/intents",
  method: "POST",
  handler: submitIntent,
});

http.route({
  pathPrefix: "/api/v1/intents/",
  method: "GET",
  handler: getIntentStatus,
});

export default http;
