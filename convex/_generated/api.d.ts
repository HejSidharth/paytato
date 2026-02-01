/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agents from "../agents.js";
import type * as approvals from "../approvals.js";
import type * as audit from "../audit.js";
import type * as budgetHolds from "../budgetHolds.js";
import type * as budgets from "../budgets.js";
import type * as http from "../http.js";
import type * as http_agent_auth from "../http/agent_auth.js";
import type * as http_agent_runs from "../http/agent_runs.js";
import type * as http_credentials from "../http/credentials.js";
import type * as http_intents from "../http/intents.js";
import type * as intents from "../intents.js";
import type * as internal_approvalExpirations from "../internal/approvalExpirations.js";
import type * as internal_approvals from "../internal/approvals.js";
import type * as internal_webhooks from "../internal/webhooks.js";
import type * as keywordsAi from "../keywordsAi.js";
import type * as lib_agent_avatars from "../lib/agent_avatars.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_crypto from "../lib/crypto.js";
import type * as lib_holds from "../lib/holds.js";
import type * as lib_organization from "../lib/organization.js";
import type * as lib_policy from "../lib/policy.js";
import type * as lib_vault from "../lib/vault.js";
import type * as lib_verification from "../lib/verification.js";
import type * as organizations from "../organizations.js";
import type * as users from "../users.js";
import type * as verificationReports from "../verificationReports.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  agents: typeof agents;
  approvals: typeof approvals;
  audit: typeof audit;
  budgetHolds: typeof budgetHolds;
  budgets: typeof budgets;
  http: typeof http;
  "http/agent_auth": typeof http_agent_auth;
  "http/agent_runs": typeof http_agent_runs;
  "http/credentials": typeof http_credentials;
  "http/intents": typeof http_intents;
  intents: typeof intents;
  "internal/approvalExpirations": typeof internal_approvalExpirations;
  "internal/approvals": typeof internal_approvals;
  "internal/webhooks": typeof internal_webhooks;
  keywordsAi: typeof keywordsAi;
  "lib/agent_avatars": typeof lib_agent_avatars;
  "lib/auth": typeof lib_auth;
  "lib/crypto": typeof lib_crypto;
  "lib/holds": typeof lib_holds;
  "lib/organization": typeof lib_organization;
  "lib/policy": typeof lib_policy;
  "lib/vault": typeof lib_vault;
  "lib/verification": typeof lib_verification;
  organizations: typeof organizations;
  users: typeof users;
  verificationReports: typeof verificationReports;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
