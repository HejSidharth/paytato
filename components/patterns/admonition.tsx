import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { AlertTriangle, CheckCircle, HelpCircle, Info, XCircle } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Admonition Component
 * 
 * A callout component designed to grab user attention for important messages.
 * Use sparingly and only when necessary.
 * 
 * Variants:
 * - default: General information
 * - info: Helpful information
 * - success: Positive outcomes
 * - warning: Cautionary messages
 * - destructive: Critical errors/danger
 * 
 * Guidelines:
 * - Use for important messages only
 * - Keep content concise
 * - Place near relevant content
 * - Don't nest admonitions
 */

const admonitionVariants = cva(
  "relative w-full rounded-lg border p-4 text-sm",
  {
    variants: {
      variant: {
        default: "bg-[var(--surface-100)] border-[var(--border)] text-[var(--foreground)]",
        info: "bg-blue-500/10 border-blue-500/20 text-blue-400",
        success: "bg-[var(--brand-200)] border-[var(--brand-300)] text-[var(--brand-600)]",
        warning: "bg-[var(--warning-200)] border-[var(--warning-300)] text-[var(--warning)]",
        destructive: "bg-[var(--destructive-200)] border-[var(--destructive-300)] text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

const iconVariants = cva("size-5 shrink-0", {
  variants: {
    variant: {
      default: "text-[var(--foreground-lighter)]",
      info: "text-blue-400",
      success: "text-[var(--brand-600)]",
      warning: "text-[var(--warning)]",
      destructive: "text-destructive",
    },
  },
  defaultVariants: {
    variant: "default",
  },
})

const iconMap = {
  default: HelpCircle,
  info: Info,
  success: CheckCircle,
  warning: AlertTriangle,
  destructive: XCircle,
}

export interface AdmonitionProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof admonitionVariants> {
  title?: string
  icon?: React.ReactNode
  showIcon?: boolean
}

const Admonition = React.forwardRef<HTMLDivElement, AdmonitionProps>(
  ({ className, variant = "default", title, icon, showIcon = true, children, ...props }, ref) => {
    const Icon = iconMap[variant ?? "default"]

    return (
      <div
        ref={ref}
        role="alert"
        className={cn(admonitionVariants({ variant }), className)}
        {...props}
      >
        <div className="flex gap-3">
          {showIcon && (
            <div className="mt-0.5">
              {icon ?? <Icon className={cn(iconVariants({ variant }))} />}
            </div>
          )}
          <div className="flex-1 space-y-1">
            {title && (
              <h5 className="font-medium leading-none tracking-tight">{title}</h5>
            )}
            <div className={cn("text-sm", !title && "leading-5")}>{children}</div>
          </div>
        </div>
      </div>
    )
  }
)
Admonition.displayName = "Admonition"

export { Admonition, admonitionVariants }
