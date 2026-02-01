import { query, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { getOrganizationForUser, getOrganizationForUserOrNull } from "./lib/organization";

export const listAuditEvents = query({
  args: {
    limit: v.optional(v.number()),
    cursor: v.optional(v.number()),
  },
  handler: async (ctx: any, args: { limit?: number; cursor?: number }) => {
    const { org } = await getOrganizationForUserOrNull(ctx);
    if (!org) {
      return { events: [], hasMore: false };
    }

    const limit = args.limit ?? 50;
    const cursor = args.cursor ?? Date.now();

    const events = await ctx.db
      .query("auditEvents")
      .withIndex("by_org", (q: any) =>
        q.eq("orgId", org._id).lt("createdAt", cursor)
      )
      .order("desc")
      .take(limit + 1);

    const hasMore = events.length > limit;
    const trimmedEvents = hasMore ? events.slice(0, limit) : events;

    // Enrich events with actor names
    const enrichedEvents = await Promise.all(
      trimmedEvents.map(async (event: any) => {
        let actorName = event.actorId;
        let actorAvatar: string | undefined;

        if (event.actorType === "user" && event.actorId) {
          const user = await ctx.db
            .query("users")
            .withIndex("by_clerk_user_id", (q: any) =>
              q.eq("clerkUserId", event.actorId)
            )
            .first();
          if (user) {
            actorName = user.name || user.email || "Unknown user";
          }
        } else if (event.actorType === "agent" && event.actorId) {
          const agent = await ctx.db.get(event.actorId as any);
          if (agent) {
            actorName = agent.name;
            actorAvatar = agent.avatarUrl;
          }
        }

        return {
          ...event,
          actorName,
          actorAvatar,
        };
      })
    );

    return {
      events: enrichedEvents,
      hasMore,
      nextCursor: hasMore ? trimmedEvents[trimmedEvents.length - 1].createdAt : undefined,
    };
  },
});

export const recordAuditEvent = internalMutation({
  args: {
    orgId: v.id("organizations"),
    actorType: v.union(v.literal("user"), v.literal("agent"), v.literal("system")),
    actorId: v.optional(v.string()),
    eventType: v.string(),
    details: v.optional(v.any()),
  },
  handler: async (ctx: any, args: any) => {
    await ctx.db.insert("auditEvents", {
      orgId: args.orgId,
      actorType: args.actorType,
      actorId: args.actorId,
      eventType: args.eventType,
      details: args.details,
      createdAt: Date.now(),
    });
  },
});
