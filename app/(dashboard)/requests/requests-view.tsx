"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { format } from "date-fns";
import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { generateRequestsListPDF } from "@/lib/export-pdf";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type IntentSummary = {
  _id: string;
  status: string;
  totalAmountCents: number;
  currency: string;
  paymentLinkType: string;
  merchantName?: string;
  merchantDomain?: string;
  createdAt: number;
};

type SortField = "createdAt" | "totalAmountCents" | "merchantName";
type SortOrder = "asc" | "desc";

const statusConfig: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" | "success" }
> = {
  received: { label: "Received", variant: "secondary" },
  verifying_link: { label: "Verifying", variant: "outline" },
  policy_check: { label: "Policy Check", variant: "outline" },
  budget_hold: { label: "Budget Hold", variant: "outline" },
  awaiting_approval: { label: "Awaiting Approval", variant: "secondary" },
  approved: { label: "Approved", variant: "success" },
  executing_payment: { label: "Executing", variant: "outline" },
  payment_success: { label: "Payment Success", variant: "default" },
  payment_failed: { label: "Payment Failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "destructive" },
  expired: { label: "Expired", variant: "destructive" },
};

export function RequestsView() {
  const org = useQuery(api.organizations.getMyOrganization, {});
  const intents = useQuery(api.intents.listIntents, {}) as
    | IntentSummary[]
    | undefined;
  const deleteIntent = useMutation(api.intents.deleteIntent);
  const bulkDeleteIntents = useMutation(api.intents.bulkDeleteIntents);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [selectedIntent, setSelectedIntent] = React.useState<IntentSummary | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [sortField, setSortField] = React.useState<SortField>("createdAt");
  const [sortOrder, setSortOrder] = React.useState<SortOrder>("desc");
  const [selectedRows, setSelectedRows] = React.useState<Set<string>>(new Set());

  // All useMemo hooks must be called before any conditional returns
  const filteredIntents = React.useMemo(() => {
    let result = [...(intents ?? [])];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (intent) =>
          intent.merchantName?.toLowerCase().includes(query) ||
          intent.merchantDomain?.toLowerCase().includes(query) ||
          intent.paymentLinkType.toLowerCase().includes(query)
      );
    }

    if (statusFilter !== "all") {
      result = result.filter((intent) => intent.status === statusFilter);
    }

    result.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "createdAt":
          comparison = a.createdAt - b.createdAt;
          break;
        case "totalAmountCents":
          comparison = a.totalAmountCents - b.totalAmountCents;
          break;
        case "merchantName":
          comparison = (a.merchantName || "").localeCompare(b.merchantName || "");
          break;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    return result;
  }, [intents, searchQuery, statusFilter, sortField, sortOrder]);

  const uniqueStatuses = React.useMemo(() => {
    const statuses = new Set(intents?.map((i) => i.status) ?? []);
    return Array.from(statuses);
  }, [intents]);

  // Early returns AFTER all hooks
  if (org === undefined) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText className="h-6 w-6 animate-pulse text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Loading...</EmptyTitle>
          <EmptyDescription>Loading your requests.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (org === null) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText className="h-6 w-6 text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Setting up workspace...</EmptyTitle>
          <EmptyDescription>Creating your organization record.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const toggleAllRows = () => {
    if (selectedRows.size === filteredIntents.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(filteredIntents.map((i) => i._id)));
    }
  };

  const toggleRow = (id: string) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRows(newSelected);
  };

  const handleDeleteClick = (intent: IntentSummary) => {
    setSelectedIntent(intent);
    setIsDeleteOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedIntent) return;

    try {
      await deleteIntent({
        intentId: selectedIntent._id as Id<"paymentIntents">,
      });
      setIsDeleteOpen(false);
      setSelectedIntent(null);
      toast.success("Request deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete request");
    }
  };

  const handleBulkDeleteClick = () => {
    if (selectedRows.size > 50) {
      toast.error("Cannot delete more than 50 requests at once");
      return;
    }
    setIsBulkDeleteOpen(true);
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedRows.size === 0) return;

    setIsDeleting(true);
    try {
      const result = await bulkDeleteIntents({
        intentIds: Array.from(selectedRows) as Id<"paymentIntents">[],
      });
      setIsBulkDeleteOpen(false);
      setSelectedRows(new Set());
      toast.success(`${result.deleted} request${result.deleted !== 1 ? "s" : ""} deleted`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete requests");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = () => {
    if (!filteredIntents.length) {
      toast.error("No requests to export");
      return;
    }
    generateRequestsListPDF(filteredIntents);
    toast.success("Export generated");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Requests</p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight">Payment requests</h1>
          <p className="mt-1 text-sm text-muted-foreground">Track and manage payment requests from your agents.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>Export</Button>
          <Button size="sm">New request</Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Input
              placeholder="Search merchants, domains..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {uniqueStatuses.map((status) => (
                <SelectItem key={status} value={status}>
                  <span className="capitalize">{status}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {(searchQuery || statusFilter !== "all") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>

        <div className="text-sm text-muted-foreground">
          {filteredIntents.length} of {intents?.length ?? 0} requests
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedRows.size > 0 && (
        <div className="flex items-center justify-between rounded-lg border bg-muted/50 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">
              {selectedRows.size} selected
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedRows(new Set())}
            >
              Clear selection
            </Button>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleBulkDeleteClick}
          >
            Delete selected
          </Button>
        </div>
      )}

      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[40px]">
                <Checkbox
                  checked={
                    filteredIntents.length > 0 &&
                    selectedRows.size === filteredIntents.length
                  }
                  onCheckedChange={toggleAllRows}
                />
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleSort("merchantName")}
                  className="-ml-2 h-8"
                >
                  Merchant
                </Button>
              </TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleSort("totalAmountCents")}
                  className="-ml-2 h-8"
                >
                  Amount
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleSort("createdAt")}
                  className="-ml-2 h-8"
                >
                  Created
                </Button>
              </TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredIntents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center">
                    <p className="text-sm text-muted-foreground">
                      {searchQuery || statusFilter !== "all"
                        ? "No requests match your filters"
                        : "No payment requests yet"}
                    </p>
                    {(searchQuery || statusFilter !== "all") && (
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => {
                          setSearchQuery("");
                          setStatusFilter("all");
                        }}
                        className="mt-1"
                      >
                        Clear filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredIntents.map((intent) => {
                const amount = (intent.totalAmountCents / 100).toLocaleString("en-US", {
                  style: "currency",
                  currency: intent.currency,
                });
                const createdAt = format(new Date(intent.createdAt), "MMM d, yyyy");
                const createdTime = format(new Date(intent.createdAt), "h:mm a");
                const status = statusConfig[intent.status] || {
                  label: intent.status,
                  variant: "outline",
                };

                return (
                  <TableRow
                    key={intent._id}
                    className={cn(
                      "cursor-pointer transition-colors",
                      selectedRows.has(intent._id) && "bg-muted/50"
                    )}
                    onClick={() => toggleRow(intent._id)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedRows.has(intent._id)}
                        onCheckedChange={() => toggleRow(intent._id)}
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/requests/${intent._id}`}
                        className="block hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="font-medium">
                          {intent.merchantName || "Unknown merchant"}
                        </div>
                        {intent.merchantDomain && (
                          <div className="text-xs text-muted-foreground">
                            {intent.merchantDomain}
                          </div>
                        )}
                      </Link>
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Badge variant={status.variant}>
                        {status.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="capitalize text-muted-foreground">
                        {intent.paymentLinkType}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">
                      {amount}
                    </TableCell>
                    <TableCell>
                      <div>{createdAt}</div>
                      <div className="text-xs text-muted-foreground">{createdTime}</div>
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            •••
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem asChild>
                            <Link href={`/requests/${intent._id}`}>View details</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            className="text-destructive"
                            onClick={() => handleDeleteClick(intent)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Delete Request Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Delete request</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this payment request for{" "}
              <strong>{selectedIntent?.merchantName || "Unknown merchant"}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm}>
              Delete request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Dialog */}
      <Dialog open={isBulkDeleteOpen} onOpenChange={setIsBulkDeleteOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Delete {selectedRows.size} requests</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {selectedRows.size} payment request{selectedRows.size !== 1 ? "s" : ""}?
              This will release any associated budget holds. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => setIsBulkDeleteOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleBulkDeleteConfirm}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : `Delete ${selectedRows.size} requests`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RequestsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>

      <div className="flex gap-2">
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-10 w-36" />
      </div>

      <div className="rounded-xl border overflow-hidden">
        <div className="p-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-4 py-3">
              <Skeleton className="h-4 w-4" />
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-8" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
