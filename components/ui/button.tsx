import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Supabase Design System Button Component
 * 
 * Variants:
 * - primary: Data insertion, confirming purchases, strong positive actions
 * - default: Opening dialogs, navigating pages, non-CRUD actions (most common)
 * - secondary: Data/config changes (less serious than primary)
 * - warning: Actions with side effects (not destructive)
 * - danger/destructive: Serious destructive actions (deleting data)
 * - outline: Secondary actions, less important actions
 * - text/ghost: Least important actions
 * - link: Link-like appearance
 * 
 * Sizes:
 * - tiny: 24px height
 * - small: 32px height  
 * - medium: 40px height (default)
 * - large: 48px height
 * - huge: 56px height
 */

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  {
    variants: {
      variant: {
        primary: "bg-[var(--brand)] text-primary-foreground hover:bg-[var(--brand-600)] shadow-sm",
        default: "bg-[var(--surface-200)] text-[var(--foreground)] hover:bg-[var(--surface-300)] border border-[var(--border)]",
        secondary: "bg-[var(--bg-alternative)] text-[var(--foreground)] hover:bg-[var(--surface-200)] border border-[var(--border)]",
        warning: "bg-[var(--warning)] text-background hover:bg-[var(--warning-600)] shadow-sm",
        danger: "bg-destructive text-white hover:bg-[var(--destructive-600)] shadow-sm",
        destructive: "bg-destructive text-white hover:bg-[var(--destructive-600)] shadow-sm",
        outline: "bg-transparent border border-[var(--border-strong)] text-[var(--foreground)] hover:bg-[var(--surface-100)] hover:border-[var(--border-stronger)]",
        ghost: "bg-transparent text-[var(--foreground)] hover:bg-[var(--surface-100)]",
        text: "bg-transparent text-[var(--foreground)] hover:bg-[var(--surface-100)]",
        link: "text-[var(--brand-link)] underline-offset-4 hover:underline bg-transparent",
      },
      size: {
        default: "h-10 px-4 py-2",
        tiny: "h-6 px-2 text-xs gap-1",
        small: "h-8 px-3 text-sm gap-1.5",
        sm: "h-8 px-3 text-sm gap-1.5",
        medium: "h-10 px-4 py-2",
        large: "h-12 px-6 text-base gap-2",
        lg: "h-12 px-6 text-base gap-2",
        huge: "h-14 px-8 text-base gap-2",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
  icon?: React.ReactNode
  iconRight?: React.ReactNode
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, icon, iconRight, children, disabled, ...props }, ref) => {
    // Handle tabIndex based on disabled state for accessibility
    const tabIndex = disabled || loading ? -1 : props.tabIndex ?? 0
    
    // Build the content with icons
    const content = (
      <>
        {loading && <Loader2 className="size-4 animate-spin" />}
        {!loading && icon}
        <span className="inline-flex items-center gap-2">{children}</span>
        {!loading && iconRight}
      </>
    )
    
    // When asChild is true, we need to be careful not to create nested anchor tags
    // The child (e.g., Link) should be the outer element, and we just apply styles
    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<{
        className?: string
        children?: React.ReactNode
      }>
      const childProps = child.props
      const childClassName = childProps.className
      
      // Merge the child's children with our icon content
      const childChildren = childProps.children
      const mergedChildren = (
        <>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {!loading && icon}
          {childChildren}
          {!loading && iconRight}
        </>
      )
      
      return React.cloneElement(child, {
        className: cn(buttonVariants({ variant, size, className }), childClassName),
        ref,
        disabled: disabled || loading,
        tabIndex,
        children: mergedChildren,
      } as React.Attributes)
    }
    
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        tabIndex={tabIndex}
        {...props}
      >
        {content}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
