"use client";

import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { AgentDetail } from "./agent-detail";

export default function AgentDetailPage() {
  const params = useParams();
  const agentId = params.id as Id<"agents">;

  return <AgentDetail agentId={agentId} />;
}
