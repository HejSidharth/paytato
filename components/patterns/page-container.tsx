import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Page Container Component
 * 
 * A container component for consistent page layout with size variants.
 * 
 * Sizes:
 * - default: max-w-5xl (1280px)
 * - small: max-w-3xl (768px)
 * - large: max-w-7xl (1536px)
 * - full: w-full (no max-width)
 */

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  size?: "default" | "small" | "large" | "full"
  centered?: boolean
}

const sizeMap = {
  default: "max-w-5xl",
  small: "max-w-3xl",
  large: "max-w-7xl",
  full: "max-w-none",
}

function PageContainer({
  className,
  children,
  size = "default",
  centered = false,
  ...props
}: PageContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 sm:px-6 lg:px-8",
        sizeMap[size],
        centered && "flex flex-col items-center",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export { PageContainer }
export type { PageContainerProps }
