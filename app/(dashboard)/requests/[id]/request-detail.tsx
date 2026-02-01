"use client";

import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { FileText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { generateRequestPDF } from "@/lib/export-pdf";

type IntentDetailData = {
  _id: string;
  status: string;
  totalAmountCents: number;
  currency: string;
  paymentLink: string;
  paymentLinkType: string;
  merchantName?: string;
  merchantDomain?: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPriceCents: number;
    currency: string;
    sku?: string;
    category?: string;
  }>;
  createdAt: number;
  updatedAt: number;
  policyDecision?: string | null;
  policyReasons?: string[] | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  externalId?: string;
  callbackUrl?: string | null;
  constraints?: {
    maxAmountCents?: number | null;
    mustMatchCurrency?: boolean | null;
    mustBeOneTime?: boolean | null;
    deadline?: number | null;
  } | null;
  agentId?: string;
  approvalId?: string | null;
  deletedAt?: number | null;
  deletedByUserId?: string | null;
};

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

export function RequestDetail({ intentId }: { intentId: string }) {
  const router = useRouter();
  const org = useQuery(api.organizations.getMyOrganization, {});
  const deleteIntent = useMutation(api.intents.deleteIntent);
  const intentArgs = intentId
    ? ({ intentId: intentId as Id<"paymentIntents"> } as const)
    : "skip";
  const verification = useQuery(
    api.verificationReports.getReportForIntent,
    intentArgs,
  ) as
    | {
        verified: boolean;
        flags: string[];
        domain: string;
        riskScore: number;
      }
    | null
    | undefined;
  const hold = useQuery(api.budgetHolds.getHoldForIntent, intentArgs) as
    | {
        status: string;
        amountCents: number;
        currency: string;
      }
    | null
    | undefined;
  const intent = useQuery(api.intents.getIntent, intentArgs) as
    | IntentDetailData
    | null
    | undefined;

  if (org === undefined || intent === undefined) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText className="h-6 w-6 animate-pulse text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Loading...</EmptyTitle>
          <EmptyDescription>Loading request details.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (!intentId) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText className="h-6 w-6 text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Missing request ID</EmptyTitle>
          <EmptyDescription>No request ID was provided.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/requests">Back to requests</Link>
          </Button>
        </EmptyContent>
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

  if (intent === null) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText className="h-6 w-6 text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Request not found</EmptyTitle>
          <EmptyDescription>
            The request you&apos;re looking for doesn&apos;t exist or has been deleted.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link href="/requests">Back to requests</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const status = statusConfig[intent.status] || {
    label: intent.status,
    variant: "outline",
  };

  const total = (intent.totalAmountCents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: intent.currency,
  });

  const createdAt = format(new Date(intent.createdAt), "MMM d, yyyy");
  const createdTime = format(new Date(intent.createdAt), "h:mm a");
  const updatedAt = format(new Date(intent.updatedAt), "MMM d, yyyy");
  const updatedTime = format(new Date(intent.updatedAt), "h:mm a");

  const handleDelete = async () => {
    if (intent.deletedAt) return;
    
    try {
      await deleteIntent({
        intentId: intent._id as Id<"paymentIntents">,
      });
      toast.success("Request deleted");
      router.push("/requests");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete request");
    }
  };

  const handleExport = () => {
    generateRequestPDF(
      intent,
      verification ?? undefined,
      hold ?? undefined
    );
    toast.success("Export generated");
  };

  return (
    <div className="space-y-6">
      {/* Deleted Banner */}
      {intent.deletedAt && (
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-600">
          This request was deleted on {format(new Date(intent.deletedAt), "MMM d, yyyy")}. 
          Audit information is still available below.
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link href="/requests" className="hover:underline">Requests</Link>
            <span className="mx-2">/</span>
            <span className="text-foreground">{intent.externalId || intent._id.slice(0, 8)}</span>
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight">
            {intent.merchantName || "Unknown merchant"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {intent.merchantDomain || "No domain specified"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            Export
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/requests">Back</Link>
          </Button>
          {!intent.deletedAt && (
            <Button 
              variant="destructive" 
              size="sm"
              onClick={handleDelete}
            >
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Amount</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{total}</div>
            <p className="text-xs text-muted-foreground capitalize">{intent.paymentLinkType}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Status</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant={status.variant}>{status.label}</Badge>
            {intent.policyDecision && (
              <p className="mt-1 text-xs text-muted-foreground">
                Decision: {intent.policyDecision}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Created</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{createdAt}</div>
            <p className="text-xs text-muted-foreground">{createdTime}</p>
          </CardContent>
        </Card>
      </div>

      {/* Details Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Payment Link */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment Link</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <a
              href={intent.paymentLink}
              target="_blank"
              rel="noreferrer"
              className="break-all text-sm text-primary hover:underline"
            >
              {intent.paymentLink}
            </a>
            {intent.merchantDomain && (
              <p className="text-xs text-muted-foreground">
                Domain: {intent.merchantDomain}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Timeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Created</span>
              <span>{createdAt} at {createdTime}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Updated</span>
              <span>{updatedAt} at {updatedTime}</span>
            </div>
            {intent.deletedAt && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Deleted</span>
                <span>{format(new Date(intent.deletedAt), "MMM d, yyyy")}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Items */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Items</CardTitle>
          <CardDescription>{intent.items.length} item(s) in this request</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {intent.items.map((item, index) => (
              <div key={`${item.name}-${index}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Qty {item.quantity}
                      {item.sku ? ` • SKU: ${item.sku}` : ""}
                      {item.category ? ` • ${item.category}` : ""}
                    </p>
                  </div>
                  <p className="font-medium">
                    {((item.unitPriceCents * item.quantity) / 100).toLocaleString("en-US", {
                      style: "currency",
                      currency: item.currency,
                    })}
                  </p>
                </div>
                {index < intent.items.length - 1 && <Separator className="mt-3" />}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Verification & Policy */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Verification</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {verification === undefined ? (
              <p className="text-sm text-muted-foreground">Verifying link...</p>
            ) : verification === null ? (
              <p className="text-sm text-muted-foreground">No verification report available.</p>
            ) : (
              <>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant={verification.verified ? "default" : "secondary"}>
                    {verification.verified ? "Verified" : "Needs Review"}
                  </Badge>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Domain</span>
                  <span>{verification.domain}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Risk Score</span>
                  <span>{verification.riskScore}/100</span>
                </div>
                {verification.flags.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs text-muted-foreground mb-1">Flags</p>
                    <div className="flex flex-wrap gap-1">
                      {verification.flags.map((flag) => (
                        <Badge key={flag} variant="outline" className="text-xs">
                          {flag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Budget Hold</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {hold ? (
              <>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant={hold.status === "active" ? "default" : "secondary"}>
                    {hold.status}
                  </Badge>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Amount</span>
                  <span>
                    {(hold.amountCents / 100).toLocaleString("en-US", {
                      style: "currency",
                      currency: hold.currency,
                    })}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No active budget hold.</p>
            )}
            {intent.policyReasons && intent.policyReasons.length > 0 && (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground mb-1">Policy Reasons</p>
                <div className="flex flex-wrap gap-1">
                  {intent.policyReasons.map((reason) => (
                    <Badge key={reason} variant="outline" className="text-xs">
                      {reason}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {intent.errorMessage && (
              <div className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
                {intent.errorMessage}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Metadata */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Metadata</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 text-sm md:grid-cols-2">
            <div className="space-y-3">
              <div>
                <p className="text-xs text-muted-foreground">Request ID</p>
                <p className="break-all font-mono text-xs">{intent.externalId || intent._id}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Agent ID</p>
                <p className="break-all font-mono text-xs">{intent.agentId || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Approval ID</p>
                <p className="break-all font-mono text-xs">{intent.approvalId || "—"}</p>
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-muted-foreground">Callback URL</p>
                <p className="break-all text-xs">{intent.callbackUrl || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Constraints</p>
                <div className="text-xs space-y-0.5">
                  <p>
                    {intent.constraints?.maxAmountCents
                      ? `Max ${(intent.constraints.maxAmountCents / 100).toLocaleString()} ${intent.currency}`
                      : "No max amount"}
                  </p>
                  <p className="text-muted-foreground">
                    {intent.constraints?.mustMatchCurrency
                      ? "Must match currency"
                      : "Currency flexible"}
                    {intent.constraints?.mustBeOneTime ? " • One-time only" : ""}
                  </p>
                  {intent.constraints?.deadline && (
                    <p>
                      Deadline: {format(new Date(intent.constraints.deadline), "MMM d, yyyy")}
                    </p>
                  )}
                </div>
              </div>
              {intent.deletedAt && (
                <div>
                  <p className="text-xs text-muted-foreground">Deleted By</p>
                  <p className="break-all font-mono text-xs">{intent.deletedByUserId || "—"}</p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RequestDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-20" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-4 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-4 w-full" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-3 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
