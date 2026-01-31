"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/patterns/page-header";
import { PageSection } from "@/components/patterns/page-section";
import { Admonition } from "@/components/patterns/admonition";
import { toast } from "sonner";

type BudgetSummary = {
  _id: string;
  name: string;
  limitAmountCents: number;
  limitPeriod: "daily" | "weekly" | "monthly" | "total";
  currency: string;
  spentAmountCents: number;
  holdAmountCents: number;
};

const periodLabel: Record<BudgetSummary["limitPeriod"], string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  total: "Total",
};

export function BudgetsView() {
  const org = useQuery(api.organizations.getMyOrganization, {});
  const budgets = useQuery(api.budgets.listBudgets, {}) as
    | BudgetSummary[]
    | undefined;
  const createBudget = useMutation(api.budgets.createBudget);
  const updateBudget = useMutation(api.budgets.updateBudget);
  const deleteBudget = useMutation(api.budgets.deleteBudget);
  const setDefaultBudget = useMutation(api.organizations.setDefaultBudget);
  const updatePolicySettings = useMutation(api.organizations.updatePolicySettings);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPolicyOpen, setIsPolicyOpen] = useState(false);
  const [selectedBudget, setSelectedBudget] = useState<BudgetSummary | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState<BudgetSummary["limitPeriod"]>("monthly");
  const [currency, setCurrency] = useState("USD");
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editPeriod, setEditPeriod] = useState<BudgetSummary["limitPeriod"]>("monthly");
  const [editCurrency, setEditCurrency] = useState("USD");
  const [defaultCurrency, setDefaultCurrency] = useState("USD");
  const [maxAmount, setMaxAmount] = useState("");
  const [autoApproveThreshold, setAutoApproveThreshold] = useState("");
  const [allowedDomains, setAllowedDomains] = useState("");
  const [blockedDomains, setBlockedDomains] = useState("");

  useEffect(() => {
    if (!org) return;
    setDefaultCurrency(org.defaultCurrency ?? "USD");
    setMaxAmount(org.maxAmountCents ? String(org.maxAmountCents / 100) : "");
    setAutoApproveThreshold(
      org.autoApproveThresholdCents ? String(org.autoApproveThresholdCents / 100) : ""
    );
    setAllowedDomains(org.allowedMerchantDomains?.join(", ") ?? "");
    setBlockedDomains(org.blockedMerchantDomains?.join(", ") ?? "");
  }, [org]);

  if (org === undefined) {
    return <BudgetsSkeleton />;
  }

  if (org === null) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="text-center">
          <h2 className="text-lg font-semibold">Setting up workspace...</h2>
          <p className="mt-2 text-sm text-[var(--foreground-muted)]">
            Creating your organization record.
          </p>
        </div>
      </div>
    );
  }

  const handleCreate = async () => {
    if (!name.trim() || !amount.trim()) return;

    const parsed = Number.parseFloat(amount);
    if (Number.isNaN(parsed)) return;

    const limitAmountCents = Math.round(parsed * 100);
    await createBudget({
      name: name.trim(),
      limitAmountCents,
      limitPeriod: period,
      currency,
    });

    setName("");
    setAmount("");
    setIsCreateOpen(false);
    toast.success("Budget created successfully");
  };

  const handleEdit = (budget: BudgetSummary) => {
    setSelectedBudget(budget);
    setEditName(budget.name);
    setEditAmount(String(budget.limitAmountCents / 100));
    setEditPeriod(budget.limitPeriod);
    setEditCurrency(budget.currency);
    setIsEditOpen(true);
  };

  const handleUpdate = async () => {
    if (!selectedBudget || !editName.trim() || !editAmount.trim()) return;

    const parsed = Number.parseFloat(editAmount);
    if (Number.isNaN(parsed)) return;

    const limitAmountCents = Math.round(parsed * 100);
    await updateBudget({
      budgetId: selectedBudget._id as Id<"budgets">,
      name: editName.trim(),
      limitAmountCents,
      limitPeriod: editPeriod,
      currency: editCurrency,
    });

    setIsEditOpen(false);
    setSelectedBudget(null);
    setEditName("");
    setEditAmount("");
    toast.success("Budget updated");
  };

  const handleDeleteClick = (budget: BudgetSummary) => {
    setSelectedBudget(budget);
    setIsDeleteOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedBudget) return;

    try {
      await deleteBudget({
        budgetId: selectedBudget._id as Id<"budgets">,
      });
      setIsDeleteOpen(false);
      setSelectedBudget(null);
      toast.success("Budget deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete budget");
    }
  };

  const handlePolicySave = async () => {
    const parsedMaxAmount = Number.parseFloat(maxAmount);
    const parsedThreshold = Number.parseFloat(autoApproveThreshold);
    const maxAmountCents = Number.isNaN(parsedMaxAmount)
      ? undefined
      : Math.round(parsedMaxAmount * 100);
    const autoApproveThresholdCents = Number.isNaN(parsedThreshold)
      ? undefined
      : Math.round(parsedThreshold * 100);
    const parseDomains = (value: string) =>
      value.split(",").map((d) => d.trim()).filter(Boolean);

    await updatePolicySettings({
      defaultCurrency: defaultCurrency.trim() || undefined,
      maxAmountCents,
      autoApproveThresholdCents,
      allowedMerchantDomains: parseDomains(allowedDomains),
      blockedMerchantDomains: parseDomains(blockedDomains),
    });

    setIsPolicyOpen(false);
    toast.success("Policy settings saved");
  };

  const totalBudgeted = budgets?.reduce((acc, b) => acc + b.limitAmountCents, 0) ?? 0;
  const totalSpent = budgets?.reduce((acc, b) => acc + b.spentAmountCents, 0) ?? 0;

  return (
    <div className="space-y-8">
      {/* Header with PageHeader pattern */}
      <PageHeader>
        <PageHeader.Breadcrumb 
          items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Budgets" }
          ]} 
        />
        <PageHeader.Title>Manage spend limits</PageHeader.Title>
        <PageHeader.Description>
          Set budgets and policies to control agent spending.
        </PageHeader.Description>
        <PageHeader.Aside>
          <div className="flex gap-2">
            <Dialog open={isPolicyOpen} onOpenChange={setIsPolicyOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="small">Policies</Button>
              </DialogTrigger>
            </Dialog>

            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button size="small">New Budget</Button>
              </DialogTrigger>
            </Dialog>
          </div>
        </PageHeader.Aside>
      </PageHeader>

      {/* Policy Settings Dialog */}
      <Dialog open={isPolicyOpen} onOpenChange={setIsPolicyOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Policy Settings</DialogTitle>
            <DialogDescription>
              Configure currency, spending limits, and domain controls.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Default currency</label>
                <Input
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value.toUpperCase())}
                  maxLength={3}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Max amount (USD)</label>
                <Input
                  type="number"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  placeholder="1000"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Auto-approve under</label>
                <Input
                  type="number"
                  value={autoApproveThreshold}
                  onChange={(e) => setAutoApproveThreshold(e.target.value)}
                  placeholder="200"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Allowed domains</label>
                <textarea
                  value={allowedDomains}
                  onChange={(e) => setAllowedDomains(e.target.value)}
                  placeholder="stripe.com, notion.so"
                  className="min-h-[80px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-control)] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Blocked domains</label>
                <textarea
                  value={blockedDomains}
                  onChange={(e) => setBlockedDomains(e.target.value)}
                  placeholder="example.com, scam.site"
                  className="min-h-[80px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-control)] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPolicyOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePolicySave}>Save policies</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Budget Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Budget</DialogTitle>
            <DialogDescription>Set a spending limit for your agents.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Budget name</label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Tools & subscriptions"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Amount (USD)</label>
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Period</label>
                <Select value={period} onValueChange={(v) => setPeriod(v as BudgetSummary["limitPeriod"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="total">Total</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Currency</label>
                <Input
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  placeholder="USD"
                  maxLength={3}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!name.trim() || !amount.trim()}>
              Create budget
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stats */}
      <PageSection>
        <PageSection.Content>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-[var(--foreground-muted)]">Total Budgeted</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${(totalBudgeted / 100).toLocaleString()}</div>
                <p className="text-xs text-[var(--foreground-muted)]">Across {budgets?.length ?? 0} budgets</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-[var(--foreground-muted)]">Total Spent</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${(totalSpent / 100).toLocaleString()}</div>
                <p className="text-xs text-[var(--foreground-muted)]">{totalBudgeted > 0 ? Math.round((totalSpent / totalBudgeted) * 100) : 0}% of budget</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-[var(--foreground-muted)]">On Hold</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${((budgets?.reduce((acc, b) => acc + b.holdAmountCents, 0) ?? 0) / 100).toLocaleString()}</div>
                <p className="text-xs text-[var(--foreground-muted)]">Pending approvals</p>
              </CardContent>
            </Card>
          </div>
        </PageSection.Content>
      </PageSection>

      <PageSection.Divider />

      {/* Default Budget */}
      {org.defaultBudgetId && (
        <Admonition variant="success" title="Default Budget">
          <div className="flex items-center justify-between">
            <span>
              {budgets?.find((b) => b._id === org.defaultBudgetId)?.name ?? "Assigned"} is set as the default budget for all agents.
            </span>
            <Button variant="ghost" size="small" onClick={() => setDefaultBudget({ budgetId: undefined })}>
              Clear default
            </Button>
          </div>
        </Admonition>
      )}

      {/* Budgets Grid */}
      <PageSection>
        <PageSection.Header className="flex flex-row items-center justify-between">
          <PageSection.Title>Your Budgets</PageSection.Title>
          <span className="text-sm text-[var(--foreground-muted)]">{budgets ? `${budgets.length} total` : "Loading..."}</span>
        </PageSection.Header>
        <PageSection.Content className="mt-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(budgets ?? []).map((budget) => {
              const spent = budget.spentAmountCents;
              const limit = budget.limitAmountCents;
              const percentage = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
              const remaining = limit - spent;

              return (
                <Card key={budget._id} className="relative overflow-hidden">
                  {org.defaultBudgetId === budget._id && (
                    <div className="absolute right-4 top-4">
                      <Badge variant="success">Default</Badge>
                    </div>
                  )}
                  <CardHeader>
                    <CardTitle className="text-lg">{budget.name}</CardTitle>
                    <CardDescription>{budget.currency} • {periodLabel[budget.limitPeriod]}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 p-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-[var(--foreground-muted)]">Progress</span>
                        <span className="font-medium">{Math.round(percentage)}%</span>
                      </div>
                      <Progress value={percentage} className="h-2" />
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-[var(--foreground-muted)]">Spent</p>
                        <p className="font-medium">${(spent / 100).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-[var(--foreground-muted)]">Remaining</p>
                        <p className="font-medium">${(remaining / 100).toLocaleString()}</p>
                      </div>
                    </div>

                    <Separator />

                    <div className="flex items-center justify-between">
                      <div className="text-sm">
                        <span className="text-[var(--foreground-muted)]">Limit: </span>
                        <span className="font-medium">${(limit / 100).toLocaleString()} {budget.currency}</span>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="small">Actions</Button>
                        </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(budget)}>
                          Edit budget
                        </DropdownMenuItem>
                        {org.defaultBudgetId !== budget._id && (
                          <DropdownMenuItem
                            onClick={() => setDefaultBudget({ budgetId: budget._id as Id<"budgets"> })}
                          >
                            Set as default
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem 
                          className="text-destructive"
                          onClick={() => handleDeleteClick(budget)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            {budgets && budgets.length === 0 && (
              <Card className="col-span-full flex flex-col items-center justify-center py-16">
                <PageHeader.Icon className="mb-4">
                  <span className="text-2xl">💰</span>
                </PageHeader.Icon>
                <h3 className="text-lg font-semibold">No budgets yet</h3>
                <p className="mt-2 max-w-sm text-center text-sm text-[var(--foreground-muted)]">Create your first budget to start tracking agent spending.</p>
                <Button className="mt-4" onClick={() => setIsCreateOpen(true)}>Create budget</Button>
              </Card>
            )}
          </div>
        </PageSection.Content>
      </PageSection>

      {/* Edit Budget Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Budget</DialogTitle>
            <DialogDescription>Update budget settings.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Budget name</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g., Tools & subscriptions"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Amount (USD)</label>
                <Input
                  type="number"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Period</label>
                <Select value={editPeriod} onValueChange={(v) => setEditPeriod(v as BudgetSummary["limitPeriod"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="total">Total</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Currency</label>
                <Input
                  value={editCurrency}
                  onChange={(e) => setEditCurrency(e.target.value.toUpperCase())}
                  placeholder="USD"
                  maxLength={3}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={!editName.trim() || !editAmount.trim()}>
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Budget Alert Dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete budget</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedBudget?.name}</strong>?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} variant="danger">
              Delete budget
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BudgetsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-2"><Skeleton className="h-4 w-24" /></CardHeader>
            <CardContent><Skeleton className="h-8 w-20" /></CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
