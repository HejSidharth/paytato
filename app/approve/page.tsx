"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";

type ApprovalState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success"; decision: string }
  | { status: "error"; message: string };

export default function ApprovePage() {
  const searchParams = useSearchParams();
  const apiAny = api as any;
  const recordDecision = useMutation(apiAny.approvals.recordDecision);
  const tokenParam = searchParams.get("token");
  const intentSummary = useQuery(
    apiAny.approvals.getIntentSummaryByToken,
    tokenParam ? { token: tokenParam } : "skip",
  ) as
    | {
        intentId: string;
        externalId?: string;
        merchantName?: string;
        merchantDomain?: string;
        totalAmountCents: number;
        currency: string;
        status: string;
        createdAt: number;
        decision?: string | null;
        expiresAt?: number | null;
      }
    | null
    | undefined;
  const [state, setState] = useState<ApprovalState>({ status: "idle" });

  const token = tokenParam ?? "";
  const decisionParam = searchParams.get("decision");

  const submitDecision = async (decision: "approved" | "rejected") => {
    if (!token) {
      setState({ status: "error", message: "Missing approval token." });
      return;
    }
    setState({ status: "submitting" });
    try {
      const result = await recordDecision({ token, decision });
      const status =
        result.status === "approved" || result.status === "rejected"
          ? result.status
          : decision;
      setState({ status: "success", decision: status });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Approval failed.";
      setState({ status: "error", message });
    }
  };

  useEffect(() => {
    if (decisionParam === "approved" || decisionParam === "rejected") {
      void submitDecision(decisionParam);
    }
  }, [decisionParam]);

  const amount = intentSummary
    ? (intentSummary.totalAmountCents / 100).toLocaleString()
    : "";

  return (
    <div className="min-h-screen bg-background px-6 py-16">
      <div className="mx-auto max-w-xl">
        <Card>
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
                <Clock className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <CardTitle>Approval request</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Review the payment details and respond.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {intentSummary === undefined && (
              <p className="text-sm text-muted-foreground">Loading request…</p>
            )}

            {intentSummary && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">
                      {intentSummary.merchantName ?? "Unknown merchant"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {intentSummary.merchantDomain ?? "No domain"}
                    </p>
                  </div>
                  <Badge variant="outline">
                    {amount} {intentSummary.currency}
                  </Badge>
                </div>
                <Separator />
                <div className="grid gap-2 text-xs text-muted-foreground md:grid-cols-2">
                  <div>
                    <p>Request ID</p>
                    <p className="font-mono text-foreground">
                      {intentSummary.externalId ?? intentSummary.intentId}
                    </p>
                  </div>
                  <div>
                    <p>Status</p>
                    <p className="font-medium text-foreground">
                      {intentSummary.status}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {state.status === "idle" && (
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => void submitDecision("approved")}>
                  Approve
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => void submitDecision("rejected")}
                >
                  Reject
                </Button>
              </div>
            )}

            {state.status === "submitting" && (
              <p className="text-sm text-muted-foreground">
                Submitting decision…
              </p>
            )}

            {state.status === "success" && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Decision recorded: {state.decision}
              </div>
            )}

            {state.status === "error" && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                <AlertTriangle className="mt-0.5 h-4 w-4" />
                {state.message}
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              This link expires in 30 minutes.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
