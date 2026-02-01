import * as React from "react"

import { cn } from "@/lib/utils"
import { Separator } from "@/components/ui/separator"

/**
 * Page Section Component
 * 
 * A component for creating consistent page sections with optional titles,
 * descriptions, and actions.
 * 
 * Layouts:
 * - vertical: Default, content stacks vertically
 * - horizontal: Content and aside are side by side
 */

interface PageSectionProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  orientation?: "vertical" | "horizontal"
}

function PageSection({
  className,
  children,
  orientation = "vertical",
  ...props
}: PageSectionProps) {
  return (
    <section
      className={cn(
        "space-y-4",
        orientation === "horizontal" && "sm:flex sm:items-start sm:justify-between sm:gap-8 sm:space-y-0",
        className
      )}
      {...props}
    >
      {children}
    </section>
  )
}

interface PageSectionHeaderProps {
  children: React.ReactNode
  className?: string
}

function PageSectionHeader({ children, className }: PageSectionHeaderProps) {
  return (
    <div className={cn("space-y-1", className)}>
      {children}
    </div>
  )
}

interface PageSectionTitleProps {
  children: React.ReactNode
  className?: string
}

function PageSectionTitle({ children, className }: PageSectionTitleProps) {
  return (
    <h2
      className={cn(
        "font-serif text-lg font-semibold tracking-tight text-[var(--foreground)]",
        className
      )}
    >
      {children}
    </h2>
  )
}

interface PageSectionDescriptionProps {
  children: React.ReactNode
  className?: string
}

function PageSectionDescription({ children, className }: PageSectionDescriptionProps) {
  return (
    <p className={cn("text-sm text-[var(--foreground-muted)]", className)}>
      {children}
    </p>
  )
}

interface PageSectionContentProps {
  children: React.ReactNode
  className?: string
}

function PageSectionContent({ children, className }: PageSectionContentProps) {
  return (
    <div className={cn("flex-1", className)}>
      {children}
    </div>
  )
}

interface PageSectionAsideProps {
  children: React.ReactNode
  className?: string
}

function PageSectionAside({ children, className }: PageSectionAsideProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {children}
    </div>
  )
}

interface PageSectionDividerProps {
  className?: string
}

function PageSectionDivider({ className }: PageSectionDividerProps) {
  return <Separator className={cn("my-6", className)} />
}

PageSection.Header = PageSectionHeader
PageSection.Title = PageSectionTitle
PageSection.Description = PageSectionDescription
PageSection.Content = PageSectionContent
PageSection.Aside = PageSectionAside
PageSection.Divider = PageSectionDivider

export { PageSection }
export type {
  PageSectionProps,
  PageSectionHeaderProps,
  PageSectionTitleProps,
  PageSectionDescriptionProps,
  PageSectionContentProps,
  PageSectionAsideProps,
  PageSectionDividerProps,
}
