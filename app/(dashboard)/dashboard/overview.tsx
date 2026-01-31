"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import Link from "next/link";
import { CreditCard, Users, Wallet, ArrowUpRight, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/patterns/page-header";
import { PageSection } from "@/components/patterns/page-section";

export function DashboardOverview() {
  const org = useQuery(api.organizations.getMyOrganization, {});
  const agents = useQuery(api.agents.listAgents, {});
  const budgets = useQuery(api.budgets.listBudgets, {});

  if (org === undefined) {
    return <OverviewSkeleton />;
  }

  if (org === null) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="text-center">
          <PageHeader.Icon>
            <Clock className="h-6 w-6 text-[var(--foreground-muted)]" />
          </PageHeader.Icon>
          <h2 className="mt-4 text-lg font-semibold">Setting up workspace...</h2>
          <p className="mt-2 text-sm text-[var(--foreground-muted)]">
            Creating your organization record.
          </p>
        </div>
      </div>
    );
  }

  const agentCount = agents?.length ?? 0;
  const budgetCount = budgets?.length ?? 0;
  const totalSpent = budgets?.reduce(
    (acc: number, b: { spentAmountCents: number }) => acc + b.spentAmountCents,
    0
  ) ?? 0;

  return (
    <div className="space-y-8">
      {/* Header with PageHeader pattern */}
      <PageHeader>
        <PageHeader.Breadcrumb items={[{ label: "Dashboard" }]} />
        <PageHeader.Title>{org?.name ?? "Your workspace"}</PageHeader.Title>
        <PageHeader.Description>
          Track agent spend, approvals, and sandbox executions.
        </PageHeader.Description>
        <PageHeader.Aside>
          <Button asChild>
            <Link href="/requests">
              View Requests
              <ArrowUpRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </PageHeader.Aside>
      </PageHeader>

      {/* Stats Grid */}
      <PageSection>
        <PageSection.Content>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-[var(--foreground-muted)]">
                  Active Agents
                </CardTitle>
                <Users className="h-4 w-4 text-[var(--foreground-muted)]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{agentCount}</div>
                <p className="text-xs text-[var(--foreground-muted)]">Ready to process payments</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-[var(--foreground-muted)]">
                  Budgets
                </CardTitle>
                <Wallet className="h-4 w-4 text-[var(--foreground-muted)]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{budgetCount}</div>
                <p className="text-xs text-[var(--foreground-muted)]">Spend limits configured</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-[var(--foreground-muted)]">
                  Total Spent
                </CardTitle>
                <CreditCard className="h-4 w-4 text-[var(--foreground-muted)]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ${(totalSpent / 100).toLocaleString()}
                </div>
                <p className="text-xs text-[var(--foreground-muted)]">Across all budgets</p>
              </CardContent>
            </Card>
          </div>
        </PageSection.Content>
      </PageSection>

      <PageSection.Divider />

      {/* Quick Actions */}
      <PageSection>
        <PageSection.Header>
          <PageSection.Title>Quick Actions</PageSection.Title>
          <PageSection.Description>Common tasks to get started</PageSection.Description>
        </PageSection.Header>
        <PageSection.Content className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Button variant="outline" className="justify-start" asChild>
              <Link href="/agents">
                <Users className="mr-2 h-4 w-4" />
                Create Agent
              </Link>
            </Button>
            <Button variant="outline" className="justify-start" asChild>
              <Link href="/budgets">
                <Wallet className="mr-2 h-4 w-4" />
                Add Budget
              </Link>
            </Button>
          </div>
        </PageSection.Content>
      </PageSection>

      <PageSection.Divider />

      {/* How it works */}
      <PageSection>
        <PageSection.Header>
          <PageSection.Title>How it works</PageSection.Title>
        </PageSection.Header>
        <PageSection.Content className="mt-4">
          <Card>
            <CardContent className="grid gap-4 sm:grid-cols-3 pt-6">
              {[
                {
                  step: "1",
                  title: "Verify",
                  description: "Normalize links and capture merchant data",
                },
                {
                  step: "2",
                  title: "Approve",
                  description: "Email and voice approval workflows",
                },
                {
                  step: "3",
                  title: "Execute",
                  description: "Issue virtual cards with spend limits",
                },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface-200)] text-xs font-medium">
                    {item.step}
                  </div>
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-[var(--foreground-muted)]">{item.description}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </PageSection.Content>
      </PageSection>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
