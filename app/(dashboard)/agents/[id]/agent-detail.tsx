"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Edit2,
  Key,
  MoreHorizontal,
  Pause,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { toast } from "sonner";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getAgentAvatarUrl } from "@/lib/agent-avatars";

import type { Id } from "@/convex/_generated/dataModel";

interface AgentDetailProps {
  agentId: Id<"agents">;
}

interface Intent {
  _id: string;
  status: string;
  totalAmountCents: number;
  currency: string;
  merchantName?: string;
  merchantDomain?: string;
  createdAt: number;
}

interface Budget {
  _id: string;
  name: string;
  currency: string;
}

interface Agent {
  _id: string;
  name: string;
  apiKeyPrefix: string;
  isActive: boolean;
  budgetId?: string;
  avatarUrl?: string | null;
  createdAt: number;
  currentRunStatus?: "started" | "request_submitted" | "completed" | null;
  currentRunStartedAt?: number;
  currentRunRequestedAt?: number;
  currentRunCompletedAt?: number;
  currentRunIntentId?: string | null;
}

export function AgentDetail({ agentId }: AgentDetailProps) {
  const agent = useQuery(api.agents.getAgent, { agentId }) as Agent | null | undefined;
  const intents = useQuery(api.agents.getAgentIntents, { agentId }) as Intent[] | undefined;
  const budgets = useQuery(api.budgets.listBudgets, {}) as Budget[] | undefined;
  const updateAgent = useMutation(api.agents.updateAgent);
  const deleteAgent = useMutation(api.agents.deleteAgent);
  const getAgentMetrics = useAction(api.keywordsAi.getAgentMetrics);

  const [keywordsMetrics, setKeywordsMetrics] = useState<{
    totalCost: number;
    totalTokens: number;
    numberOfRequests: number;
  } | null | "loading">("loading");
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [newApiKey, setNewApiKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const hasNotifiedShopping = useRef(false);

  useEffect(() => {
    if (agent?.currentRunStatus !== "started" || hasNotifiedShopping.current) return;
    hasNotifiedShopping.current = true;
    toast("Hey you, your agent is shopping! 🛒", {
      description: `${agent.name} is browsing.`,
    });
  }, [agent?.currentRunStatus, agent?.name]);

  useEffect(() => {
    if (!agent) return;
    setKeywordsMetrics("loading");
    void getAgentMetrics({ agentId })
      .then((m) => setKeywordsMetrics(m ?? null))
      .catch(() => setKeywordsMetrics(null));
  }, [agentId, agent, getAgentMetrics]);

  if (agent === undefined || intents === undefined || budgets === undefined) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Bot className="h-6 w-6 animate-pulse text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Loading...</EmptyTitle>
          <EmptyDescription>Loading agent details.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (agent === null) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Bot className="h-6 w-6 text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Agent not found</EmptyTitle>
          <EmptyDescription>
            This agent may have been deleted or you don&apos;t have access.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/agents">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to agents
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const assignedBudget = agent.budgetId
    ? budgets.find((b) => b._id === agent.budgetId)
    : null;
  const avatarUrl = getAgentAvatarUrl(agent._id, agent.avatarUrl);

  const runStatusLabel = agent.currentRunStatus
    ? {
        started: "Shopping",
        request_submitted: "Request sent",
        completed: "Completed",
      }[agent.currentRunStatus]
    : "Idle";

  const runStatusMeta = agent.currentRunStatus === "started"
    ? agent.currentRunStartedAt
    : agent.currentRunStatus === "request_submitted"
      ? agent.currentRunRequestedAt
      : agent.currentRunStatus === "completed"
        ? agent.currentRunCompletedAt
        : undefined;

  const totalSpentCents = intents
    .filter(
      (i) =>
        i.status === "approved" ||
        i.status === "executing_payment" ||
        i.status === "payment_success",
    )
    .reduce((sum, i) => sum + i.totalAmountCents, 0);

  const handleStartEdit = () => {
    setEditName(agent.name);
    setIsEditing(true);
  };

  const handleSaveName = async () => {
    if (!editName.trim() || editName.trim() === agent.name) {
      setIsEditing(false);
      return;
    }
    await updateAgent({ agentId, name: editName.trim() });
    setIsEditing(false);
  };

  const handleToggleActive = async () => {
    await updateAgent({ agentId, isActive: !agent.isActive });
  };

  const handleCopyKey = async () => {
    if (!newApiKey) return;
    await navigator.clipboard.writeText(newApiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    await deleteAgent({ agentId });
    window.location.href = "/agents";
  };

  const getStatusDot = (status: string) => {
    const colors: Record<string, string> = {
      received: "bg-blue-500",
      verifying_link: "bg-blue-500",
      policy_check: "bg-blue-500",
      budget_hold: "bg-blue-500",
      awaiting_approval: "bg-amber-500",
      approved: "bg-emerald-500",
      executing_payment: "bg-emerald-500",
      payment_success: "bg-emerald-500",
      cancelled: "bg-slate-400",
      expired: "bg-slate-400",
    };
    return (
      <span className={`inline-block h-2 w-2 rounded-full ${colors[status] || "bg-slate-400"}`} />
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link href="/agents" className="hover:underline">Agents</Link>
            <span className="mx-2">/</span>
            <span className="text-foreground">{agent.name}</span>
          </p>
          
          {isEditing ? (
            <div className="flex items-center gap-3 mt-1">
              <Avatar className="h-10 w-10 rounded-lg">
                <AvatarImage src={avatarUrl} alt={`${agent.name} avatar`} />
                <AvatarFallback className="rounded-lg bg-primary/10 text-primary">
                  <Bot className="h-5 w-5" />
                </AvatarFallback>
              </Avatar>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-64"
                autoFocus
              />
              <Button size="sm" variant="ghost" onClick={handleSaveName}>
                <Check className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-3 mt-1">
              <Avatar className="h-10 w-10 rounded-lg">
                <AvatarImage src={avatarUrl} alt={`${agent.name} avatar`} />
                <AvatarFallback className="rounded-lg bg-primary/10 text-primary">
                  <Bot className="h-5 w-5" />
                </AvatarFallback>
              </Avatar>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-2xl font-semibold tracking-tight">{agent.name}</h1>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleStartEdit}
                  className="h-8 w-8"
                >
                  <Edit2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          
          <p className="mt-1 text-sm text-muted-foreground">
            {agent.apiKeyPrefix}… • Created {formatDate(agent.createdAt)} •{" "}
            <span className={agent.isActive ? "text-emerald-600" : "text-slate-400"}>
              {agent.isActive ? "Active" : "Paused"}
            </span>
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/agents">Back</Link>
          </Button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleToggleActive}>
                {agent.isActive ? (
                  <>
                    <Pause className="mr-2 h-4 w-4" />
                    Pause agent
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Activate agent
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete agent
                  </DropdownMenuItem>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete agent?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete &quot;{agent.name}&quot;. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground">Total Requests</p>
          <p className="mt-1 text-2xl font-bold">{intents.length}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground">Total Spent</p>
          <p className="mt-1 text-2xl font-bold">{formatCurrency(totalSpentCents, "USD")}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground">Budget</p>
          <p className="mt-1 text-2xl font-bold">
            {assignedBudget ? assignedBudget.name : "Default"}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground">Run Status</p>
          <div className="mt-1 text-2xl font-bold">
            {agent.currentRunStatus === "started" ? (
              <TextShimmer
                className="[--base-color:theme(colors.blue.600)] [--base-gradient-color:theme(colors.blue.200)] dark:[--base-color:theme(colors.blue.400)] dark:[--base-gradient-color:theme(colors.blue.600)]"
                duration={1.2}
              >
                Shopping
              </TextShimmer>
            ) : (
              runStatusLabel
            )}
          </div>
          {runStatusMeta && (
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(runStatusMeta)}
            </p>
          )}
        </div>
      </div>

      {/* Keywords AI metrics */}
      <div className="rounded-lg border">
        <div className="border-b bg-muted/50 px-4 py-3">
          <h2 className="text-sm font-medium">LLM metrics</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Powered by Keywords AI</p>
        </div>
        <div className="p-4">
          {keywordsMetrics === "loading" ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : keywordsMetrics ? (
            <>
              <p className="text-xs text-muted-foreground mb-3">Last 30 days</p>
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Total cost</p>
                  <p className="mt-0.5 text-lg font-semibold">
                    ${keywordsMetrics.totalCost.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Total tokens</p>
                  <p className="mt-0.5 text-lg font-semibold">
                    {keywordsMetrics.totalTokens.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Requests</p>
                  <p className="mt-0.5 text-lg font-semibold">
                    {keywordsMetrics.numberOfRequests.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Avg cost / request</p>
                  <p className="mt-0.5 text-lg font-semibold">
                    {keywordsMetrics.numberOfRequests > 0
                      ? `$${(keywordsMetrics.totalCost / keywordsMetrics.numberOfRequests).toFixed(4)}`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Avg tokens / request</p>
                  <p className="mt-0.5 text-lg font-semibold">
                    {keywordsMetrics.numberOfRequests > 0
                      ? Math.round(keywordsMetrics.totalTokens / keywordsMetrics.numberOfRequests).toLocaleString()
                      : "—"}
                  </p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                <a
                  href="https://platform.keywordsai.co"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:no-underline"
                >
                  Open Keywords AI dashboard →
                </a>
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Metrics unavailable. Set <code className="text-xs bg-muted px-1 rounded">KEYWORDS_AI_API_KEY</code> in Convex and ensure your agent logs to Keywords AI with <code className="text-xs bg-muted px-1 rounded">customer_identifier</code> set to this agent&apos;s ID.
            </p>
          )}
        </div>
      </div>

      {/* Activity Log */}
      <div className="rounded-lg border">
        <div className="border-b bg-muted/50 px-4 py-3">
          <h2 className="text-sm font-medium">Activity Log</h2>
        </div>
        <div>
          {intents.length === 0 ? (
            <div className="px-4 py-12 text-center text-muted-foreground">
              <p>No activity yet</p>
              <p className="text-sm mt-1">This agent hasn&apos;t submitted any requests</p>
            </div>
          ) : (
            <div className="divide-y">
              {intents
                .sort((a, b) => b.createdAt - a.createdAt)
                .map((intent) => (
                  <Link
                    key={intent._id}
                    href={`/intents/${intent._id}`}
                    className="flex items-center justify-between px-4 py-4 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {getStatusDot(intent.status)}
                      <div>
                        <p className="font-medium">
                          {formatCurrency(intent.totalAmountCents, intent.currency)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {intent.merchantName || intent.merchantDomain || "Unknown merchant"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">
                        {formatDate(intent.createdAt)}
                      </p>
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">
                        {intent._id.slice(-8)}
                      </p>
                    </div>
                  </Link>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* API Key Section */}
      <div className="rounded-lg border">
        <div className="border-b bg-muted/50 px-4 py-3">
          <h2 className="text-sm font-medium">API Key</h2>
        </div>
        <div className="p-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 px-4 py-2 bg-muted rounded-md">
              <Key className="h-4 w-4 text-muted-foreground" />
              <span className="font-mono text-sm">{agent.apiKeyPrefix}…</span>
            </div>
            
            <Button variant="outline" size="sm">
              <RefreshCw className="mr-2 h-4 w-4" />
              Regenerate
            </Button>
          </div>

          {newApiKey && (
            <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-950/30 rounded-md border border-amber-200 dark:border-amber-900">
              <p className="text-sm font-medium text-amber-900 dark:text-amber-200 mb-2">
                New API Key
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 font-mono text-sm bg-white dark:bg-black px-3 py-2 rounded">
                  {newApiKey}
                </code>
                <Button size="sm" variant="secondary" onClick={handleCopyKey}>
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-2">
                Copy this now. You won&apos;t see it again.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AgentDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-lg border bg-card p-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16 mt-1" />
          </div>
        ))}
      </div>

      <div className="rounded-lg border">
        <div className="border-b bg-muted/50 px-4 py-3">
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="divide-y">
          {[1, 2, 3].map((i) => (
            <div key={i} className="px-4 py-4">
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
