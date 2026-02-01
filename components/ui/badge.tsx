import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * Supabase Design System Badge Component
 * 
 * Variants:
 * - default: Default state
 * - secondary: Content-only variant
 * - warning: Warning state
 * - success: Success state  
 * - destructive: Destructive state
 * 
 * Guidelines:
 * - Keep to 1-2 words
 * - Use sparingly (designed to stand out)
 * - Don't alter style (text case, roundedness)
 */

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[var(--surface-200)] text-[var(--foreground)] hover:bg-[var(--surface-300)]",
        secondary: "border-transparent bg-transparent text-[var(--foreground-muted)] hover:text-[var(--foreground)]",
        success: "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900/50",
        warning: "border-transparent bg-[var(--warning-200)] text-[var(--warning)] hover:bg-[var(--warning-300)]",
        destructive: "border-transparent bg-[var(--destructive-200)] text-destructive hover:bg-[var(--destructive-300)]",
        outline: "border-[var(--border-strong)] text-[var(--foreground)] hover:bg-[var(--surface-100)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
