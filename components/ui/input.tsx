import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Supabase Design System Input Component
 * 
 * Form input field with Supabase styling.
 * Uses bg-control and border-control for consistent form element styling.
 */

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-control)] px-3 py-2 text-sm text-[var(--foreground)] shadow-sm transition-colors",
          "placeholder:text-[var(--foreground-muted)]",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "aria-invalid:border-destructive aria-invalid:ring-destructive/20",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
