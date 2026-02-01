"use client";

import * as React from "react";
import { Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

export type BudgetCardData = {
  name: string;
  currency: string;
  limitAmountCents: number;
  spentAmountCents: number;
  holdAmountCents: number;
  limitPeriod: "daily" | "weekly" | "monthly" | "total";
};

const periodLabel: Record<BudgetCardData["limitPeriod"], string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  total: "Total",
};

interface BudgetFlippableCardProps extends React.HTMLAttributes<HTMLDivElement> {
  budget: BudgetCardData;
}

const BudgetFlippableCard = React.forwardRef<HTMLDivElement, BudgetFlippableCardProps>(
  ({ className, budget, ...props }, ref) => {
    const { name, currency, limitAmountCents, spentAmountCents, holdAmountCents, limitPeriod } = budget;
    const limit = limitAmountCents;
    const spent = spentAmountCents;
    const hold = holdAmountCents;
    const spentPct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
    const holdPct = limit > 0 ? Math.min((hold / limit) * 100, 100) : 0;
    const remaining = limit - spent;

    return (
      <div
        className={cn("group h-40 w-64 [perspective:1000px]", className)}
        ref={ref}
        {...props}
      >
        <div className="relative h-full w-full rounded-xl shadow-xl transition-transform duration-700 [transform-style:preserve-3d] group-hover:[transform:rotateY(180deg)]">
          {/* Front: budget as card */}
          <div className="absolute inset-0 rounded-xl bg-card text-card-foreground [backface-visibility:hidden]">
            <div className="relative flex h-full flex-col justify-between p-4">
              <div className="flex items-start justify-between">
                <Wallet className="h-9 w-9 text-muted-foreground" />
                <p className="text-xs font-bold tracking-widest text-muted-foreground">BUDGET</p>
              </div>
              <div className="text-center font-mono text-lg tracking-wider">
                ${(limit / 100).toLocaleString()}
              </div>
              <div className="flex items-end justify-between">
                <div className="text-left">
                  <p className="text-xs font-semibold uppercase opacity-70">Budget</p>
                  <p className="truncate font-mono text-sm font-medium max-w-[100px]" title={name}>
                    {name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold uppercase opacity-70">Period</p>
                  <p className="font-mono text-sm font-medium">{periodLabel[limitPeriod]}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Back: progress bars */}
          <div className="absolute inset-0 rounded-xl bg-card text-card-foreground [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <div className="flex h-full flex-col p-4">
              <div className="mt-4 h-8 w-full rounded bg-muted" />
              <div className="mt-4 space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Spent</span>
                    <span className="font-medium">{Math.round(spentPct)}%</span>
                  </div>
                  <Progress value={spentPct} className="h-2" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">On hold</span>
                    <span className="font-medium">{Math.round(holdPct)}%</span>
                  </div>
                  <Progress value={holdPct} className="h-2" />
                </div>
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-2 text-xs">
                <div>
                  <p className="text-muted-foreground">Spent</p>
                  <p className="font-mono font-medium">${(spent / 100).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Remaining</p>
                  <p className="font-mono font-medium">${(remaining / 100).toLocaleString()}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
BudgetFlippableCard.displayName = "BudgetFlippableCard";

export { BudgetFlippableCard };
