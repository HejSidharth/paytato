"use client";

import { useState, useEffect, useRef } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { Check, Copy, Users, Bot, Key, ChevronRight } from "lucide-react";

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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { getAgentAvatarUrl } from "@/lib/agent-avatars";

import type { Id } from "@/convex/_generated/dataModel";
import type { KeywordsAiAgentMetrics } from "@/convex/keywordsAi";

interface AgentSummary {
  _id: string;
  name: string;
  apiKeyPrefix: string;
  isActive: boolean;
  budgetId?: string | null;
  avatarUrl?: string | null;
  createdAt?: number;
  currentRunStatus?: "started" | "request_submitted" | "completed" | null;
  currentRunStartedAt?: number;
  currentRunRequestedAt?: number;
  currentRunCompletedAt?: number;
}

interface BudgetOption {
  _id: string;
  name: string;
  currency: string;
}

const runStatusConfig: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  started: { label: "Shopping", variant: "secondary" },
  request_submitted: { label: "Request sent", variant: "outline" },
  completed: { label: "Completed", variant: "default" },
};

export function AgentsView() {
  const org = useQuery(api.organizations.getMyOrganization, {});
  const agents = useQuery(api.agents.listAgents, {}) as
    | AgentSummary[]
    | undefined;
  const budgets = useQuery(api.budgets.listBudgets, {}) as
    | BudgetOption[]
    | undefined;
  const createAgent = useMutation(api.agents.createAgent);
  const updateAgentBudget = useMutation(api.agents.updateAgentBudget);
  const getAgentMetrics = useAction(api.keywordsAi.getAgentMetrics);

  const [metricsByAgent, setMetricsByAgent] = useState<
    Record<string, KeywordsAiAgentMetrics | null | "loading">
  >({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const hasNotifiedShopping = useRef(false);

  useEffect(() => {
    if (!agents?.length || hasNotifiedShopping.current) return;
    const shopping = agents.filter((a) => a.currentRunStatus === "started");
    if (shopping.length > 0) {
      hasNotifiedShopping.current = true;
      toast("Hey you, your agent is shopping! 🛒", {
        description: shopping.length === 1
          ? `${shopping[0].name} is browsing.`
          : `${shopping.length} agents are browsing.`,
      });
    }
  }, [agents]);

  useEffect(() => {
    if (!agents?.length) return;
    agents.forEach((agent) => {
      setMetricsByAgent((prev) => ({ ...prev, [agent._id]: "loading" }));
      void getAgentMetrics({ agentId: agent._id as Id<"agents"> })
        .then((m) =>
          setMetricsByAgent((prev) => ({ ...prev, [agent._id]: m ?? null }))
        )
        .catch(() =>
          setMetricsByAgent((prev) => ({ ...prev, [agent._id]: null }))
        );
    });
  }, [agents, getAgentMetrics]);

  if (org === undefined) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Users className="h-6 w-6 animate-pulse" />
          </EmptyMedia>
          <EmptyTitle>Loading...</EmptyTitle>
          <EmptyDescription>Loading your workspace.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (org === null) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Users className="h-6 w-6 text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Setting up workspace...</EmptyTitle>
          <EmptyDescription>Creating your organization record.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }

    const result = await createAgent({ name: name.trim() });
    setCreatedKey(result.apiKey);
    setName("");
  };

  const handleCopy = async () => {
    if (!createdKey) {
      return;
    }
    await navigator.clipboard.writeText(createdKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setCreatedKey(null);
    setName("");
    setCopied(false);
  };

  const defaultBudget = org.defaultBudgetId
    ? budgets?.find((budget) => budget._id === org.defaultBudgetId)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Agents</p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
            Manage agents
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create API keys and assign budgets to AI agents
          </p>
        </div>

        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogTrigger asChild>
            <Button>New agent</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader className="space-y-3">
              <DialogTitle className="text-xl font-semibold tracking-tight">
                Create new agent
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
                Agents are AI workers that can submit payment requests through
                your API. Each agent gets its own API key for authentication.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 space-y-6">
              {!createdKey ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <label
                      htmlFor="agent-name"
                      className="text-sm font-medium"
                    >
                      Agent name
                    </label>
                    <Input
                      id="agent-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="e.g., Purchasing Assistant"
                      className="h-11"
                      autoFocus
                    />
                    <p className="text-xs text-muted-foreground">
                      Choose something descriptive to help you identify this
                      agent later.
                    </p>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={handleCloseModal}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={!name.trim()}
                      className="flex-1"
                    >
                      Create agent
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-lg bg-muted/50 p-4 space-y-3">
                    <div className="relative">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        API Key
                      </label>
                      <div className="mt-1.5 relative">
                        <code className="block break-all rounded-md border bg-background p-3 pr-20 text-sm font-mono">
                          {createdKey}
                        </code>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={handleCopy}
                          className="absolute right-2 top-1/2 -translate-y-1/2"
                        >
                          {copied ? (
                            <span className="text-xs">Copied</span>
                          ) : (
                            <span className="text-xs">Copy</span>
                          )}
                        </Button>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-md p-3">
                      <span className="mt-0.5">•</span>
                      <span>
                        This is the only time you will see this key. Please copy
                        it now and store it securely. If you lose it, you will
                        need to generate a new one.
                      </span>
                    </div>
                  </div>

                  <Button
                    onClick={handleCloseModal}
                    className="w-full"
                    variant="outline"
                  >
                    Done
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Agents Table */}
      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30 hover:bg-muted/30">
              <TableHead className="w-[280px]">Agent</TableHead>
              <TableHead className="w-[160px]">API Key</TableHead>
              <TableHead className="w-[220px]">Budget</TableHead>
              <TableHead className="w-[100px] text-center">Status</TableHead>
              <TableHead className="w-[120px] text-center">Run State</TableHead>
              <TableHead className="w-[140px] text-right">LLM</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(agents ?? []).map((agent) => {
              const runStatus = runStatusConfig[agent.currentRunStatus ?? ""];
              const agentBudget = agent.budgetId
                ? budgets?.find((b) => b._id === agent.budgetId)
                : defaultBudget;
              const avatarUrl = getAgentAvatarUrl(agent._id, agent.avatarUrl);

              return (
                <TableRow
                  key={agent._id}
                  className="group cursor-pointer transition-colors"
                >
                  <TableCell>
                    <Link
                      href={`/agents/${agent._id}`}
                      className="flex items-center gap-3 hover:opacity-80"
                    >
                      <Avatar className="h-10 w-10 rounded-lg">
                        <AvatarImage src={avatarUrl} alt={`${agent.name} avatar`} />
                        <AvatarFallback className="rounded-lg bg-primary/10 text-primary">
                          <Bot className="h-5 w-5" />
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-medium">{agent.name}</div>
                        <div className="text-xs text-muted-foreground">
                          Created {agent.createdAt ? new Date(agent.createdAt).toLocaleDateString() : "—"}
                        </div>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Key className="h-3.5 w-3.5 text-muted-foreground" />
                      <code className="text-xs font-mono text-muted-foreground bg-muted/50 px-2 py-1 rounded">
                        {agent.apiKeyPrefix}…
                      </code>
                    </div>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Select
                      value={agent.budgetId ?? "default"}
                      onValueChange={(value) => {
                        void updateAgentBudget({
                          agentId: agent._id as Id<"agents">,
                          budgetId:
                            value === "default"
                              ? undefined
                              : (value as Id<"budgets">),
                        });
                      }}
                    >
                      <SelectTrigger className="w-[180px] h-9 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="default">
                          <span className="text-muted-foreground">Org default</span>
                          {defaultBudget ? (
                            <span className="ml-1 text-xs text-muted-foreground">
                              ({defaultBudget.name})
                            </span>
                          ) : null}
                        </SelectItem>
                        {(budgets ?? []).map((budget) => (
                          <SelectItem key={budget._id} value={budget._id}>
                            {budget.name}
                            <span className="ml-1 text-xs text-muted-foreground">
                              ({budget.currency})
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant={agent.isActive ? "default" : "secondary"}
                      className="font-medium"
                    >
                      {agent.isActive ? "Active" : "Paused"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant={runStatus?.variant ?? "outline"}
                      className={
                        runStatus?.variant === "secondary"
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                          : ""
                      }
                    >
                      {agent.currentRunStatus === "started" ? (
                        <TextShimmer
                          as="span"
                          className="font-medium [--base-color:theme(colors.amber.700)] [--base-gradient-color:theme(colors.amber.400)] dark:[--base-color:theme(colors.amber.400)] dark:[--base-gradient-color:theme(colors.amber.200)]"
                          duration={1.5}
                        >
                          Shopping
                        </TextShimmer>
                      ) : (
                        runStatus?.label ?? "Idle"
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">
                    {(() => {
                      const m = metricsByAgent[agent._id];
                      if (m === "loading") return "…";
                      if (m) return `$${m.totalCost.toFixed(2)} · ${m.numberOfRequests} req`;
                      return "—";
                    })()}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/agents/${agent._id}`}
                      className="flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
            {agents && agents.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
                      <Bot className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      No agents yet. Create your first agent to get started.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function AgentsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-10 w-28" />
      </div>
      <div className="rounded-xl border overflow-hidden">
        <div className="p-4 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-6 w-16" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
