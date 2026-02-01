"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { PageHeader } from "@/components/patterns/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AuditEvent {
  _id: string;
  _creationTime: number;
  actorType: "user" | "agent" | "system";
  actorId?: string;
  actorName?: string;
  actorAvatar?: string;
  eventType: string;
  details?: Record<string, unknown>;
  createdAt: number;
}

const eventTypeLabels: Record<string, string> = {
  agent_created: "Agent created",
  agent_updated: "Agent updated",
  agent_deleted: "Agent deleted",
  agent_paused: "Agent paused",
  agent_activated: "Agent activated",
  api_key_regenerated: "API key regenerated",
  budget_created: "Budget created",
  budget_updated: "Budget updated",
  budget_deleted: "Budget deleted",
  payment_intent_created: "Payment request submitted",
  payment_intent_approved: "Payment approved",
  payment_intent_rejected: "Payment rejected",
  payment_intent_completed: "Payment completed",
  policy_updated: "Policy settings updated",
  webhook_delivered: "Webhook delivered",
  webhook_failed: "Webhook failed",
};

function getEventLabel(eventType: string): string {
  return eventTypeLabels[eventType] ?? eventType;
}

function EventDetailsCell({
  details,
  onOpen,
}: {
  details?: Record<string, unknown>;
  onOpen: () => void;
}) {
  if (!details || Object.keys(details).length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <Button
      variant="link"
      size="sm"
      className="h-auto p-0 text-muted-foreground hover:text-foreground"
      onClick={onOpen}
    >
      Details
    </Button>
  );
}

function ActivitySkeleton() {
  return (
    <div className="rounded-xl border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Actor</TableHead>
            <TableHead>Event</TableHead>
            <TableHead>Time</TableHead>
            <TableHead className="w-[80px]">Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {[1, 2, 3, 4, 5].map((i) => (
            <TableRow key={i}>
              <TableCell><Skeleton className="h-4 w-32" /></TableCell>
              <TableCell><Skeleton className="h-5 w-40" /></TableCell>
              <TableCell><Skeleton className="h-4 w-28" /></TableCell>
              <TableCell><Skeleton className="h-4 w-14" /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function ActivityPage() {
  const [cursor, setCursor] = useState<number | undefined>(undefined);
  const [detailsModal, setDetailsModal] = useState<{
    details: Record<string, unknown>;
    eventLabel: string;
  } | null>(null);
  const result = useQuery(api.audit.listAuditEvents, { limit: 20, cursor });

  return (
    <div className="space-y-6">
      <PageHeader>
        <PageHeader.Title>Activity</PageHeader.Title>
        <PageHeader.Description>Track all actions across your organization</PageHeader.Description>
      </PageHeader>

      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Actor</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Time</TableHead>
              <TableHead className="w-[80px]">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!result ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-14" /></TableCell>
                </TableRow>
              ))
            ) : result.events.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center gap-1">
                    <p className="text-sm text-muted-foreground">No activity yet</p>
                    <p className="text-xs text-muted-foreground">
                      Actions will appear here as your team and agents work
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              result.events.map((event) => {
                const ev = event as AuditEvent;
                const eventLabel = getEventLabel(ev.eventType);
                const createdAt = format(new Date(ev.createdAt), "MMM d, yyyy");
                const createdTime = format(new Date(ev.createdAt), "h:mm a");
                return (
                  <TableRow key={ev._id} className="transition-colors">
                    <TableCell>
                      <div className="font-medium">{ev.actorName || "System"}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{eventLabel}</Badge>
                    </TableCell>
                    <TableCell>
                      <div>{createdAt}</div>
                      <div className="text-xs text-muted-foreground">{createdTime}</div>
                    </TableCell>
                    <TableCell>
                      <EventDetailsCell
                        details={ev.details}
                        onOpen={() =>
                          ev.details &&
                          Object.keys(ev.details).length > 0 &&
                          setDetailsModal({
                            details: ev.details,
                            eventLabel,
                          })
                        }
                      />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {result?.hasMore && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => setCursor(result.nextCursor)}
            disabled={!result.hasMore}
          >
            Load more
          </Button>
        </div>
      )}

      <Dialog open={!!detailsModal} onOpenChange={(open) => !open && setDetailsModal(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{detailsModal?.eventLabel ?? "Event details"}</DialogTitle>
          </DialogHeader>
          {detailsModal && (
            <pre className="max-h-[60vh] overflow-auto rounded-md bg-muted p-4 text-xs text-muted-foreground">
              {JSON.stringify(detailsModal.details, null, 2)}
            </pre>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
