import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { requireUser } from "./auth";

type Ctx = MutationCtx | QueryCtx;

export async function getOrganizationForUser(ctx: Ctx) {
  const identity = await requireUser(ctx);
  const org = await ctx.db
    .query("organizations")
    .withIndex("by_owner", (q: any) =>
      q.eq("ownerClerkUserId", identity.subject),
    )
    .first();

  if (!org) {
    throw new ConvexError("Organization not found");
  }

  return { identity, org };
}

export async function getOrganizationForUserOrNull(ctx: Ctx) {
  const identity = await requireUser(ctx);
  const org = await ctx.db
    .query("organizations")
    .withIndex("by_owner", (q: any) =>
      q.eq("ownerClerkUserId", identity.subject),
    )
    .first();

  return { identity, org: org ?? null };
}
