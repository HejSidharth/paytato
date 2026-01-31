"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { Check, Copy, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { PageHeader } from "@/components/patterns/page-header";
import { PageSection } from "@/components/patterns/page-section";

type AgentSummary = {
  _id: string;
  name: string;
  apiKeyPrefix: string;
  isActive: boolean;
  budgetId?: string | null;
  createdAt?: number;
};

type BudgetOption = {
  _id: string;
  name: string;
  currency: string;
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

  const [name, setName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (org === undefined) {
    return <AgentsSkeleton />;
  }

  if (org === null) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
            <Users className="h-6 w-6 text-muted-foreground" />
          </div>
          <h2 className="text-lg font-semibold">Setting up workspace...</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Creating your organization record.
          </p>
        </div>
      </div>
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

  const defaultBudget = org.defaultBudgetId
    ? budgets?.find((budget) => budget._id === org.defaultBudgetId)
    : undefined;

  return (
    <div className="space-y-8">
      <PageHeader>
        <PageHeader.Breadcrumb items={[{ label: "Agents" }]} />
        <PageHeader.Title>Agents</PageHeader.Title>
        <PageHeader.Description>
          Create API keys and assign budgets to AI agents.
        </PageHeader.Description>
      </PageHeader>

      <PageSection>
        <PageSection.Header>
          <PageSection.Title>Create agent</PageSection.Title>
          <PageSection.Description>
            Generate a new API key for a sandbox agent.
          </PageSection.Description>
        </PageSection.Header>
        <PageSection.Content>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">New agent</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g., Purchasing agent"
                  />
                  <Button type="submit" disabled={!name.trim()}>
                    <Plus className="mr-2 h-4 w-4" />
                    Create agent
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">API key</CardTitle>
              </CardHeader>
              <CardContent>
                {createdKey ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <code className="block break-all rounded-lg border bg-muted/40 p-3 text-xs">
                        {createdKey}
                      </code>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleCopy}
                        className="absolute right-2 top-2"
                      >
                        {copied ? (
                          <>
                            <Check className="mr-1 h-4 w-4" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="mr-1 h-4 w-4" />
                            Copy
                          </>
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Copy this key now. You won’t see it again.
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Create an agent to generate a new API key.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </PageSection.Content>
      </PageSection>

      <PageSection.Divider />

      <PageSection>
        <PageSection.Header>
          <PageSection.Title>All agents</PageSection.Title>
          <PageSection.Description>
            Default budget: {defaultBudget ? defaultBudget.name : "Not set"}
          </PageSection.Description>
        </PageSection.Header>
        <PageSection.Content>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent</TableHead>
                    <TableHead>Key prefix</TableHead>
                    <TableHead>Budget</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(agents ?? []).map((agent) => (
                    <TableRow key={agent._id}>
                      <TableCell className="font-medium">
                        {agent.name}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {agent.apiKeyPrefix}…
                      </TableCell>
                      <TableCell>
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
                          <SelectTrigger className="w-[200px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="default">
                              Use org default
                              {defaultBudget ? ` (${defaultBudget.name})` : ""}
                            </SelectItem>
                            {(budgets ?? []).map((budget) => (
                              <SelectItem key={budget._id} value={budget._id}>
                                {budget.name} ({budget.currency})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Badge variant={agent.isActive ? "default" : "secondary"}>
                          {agent.isActive ? "Active" : "Paused"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {agents && agents.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center">
                        <p className="text-sm text-muted-foreground">
                          No agents yet. Create one above to start.
                        </p>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </PageSection.Content>
      </PageSection>
    </div>
  );
}

function AgentsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="p-6">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="mt-3 h-4 w-3/4" />
        </CardContent>
      </Card>
    </div>
  );
}
