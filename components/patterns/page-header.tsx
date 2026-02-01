import * as React from "react"
import Link from "next/link"
import { ChevronRight, Home } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

/**
 * Page Header Component
 * 
 * A compound component for consistent page headers across the application.
 * 
 * Structure:
 * - PageHeader: Container
 * - PageHeader.Breadcrumb: Navigation breadcrumb
 * - PageHeader.Meta: Metadata (e.g., "Last updated")
 * - PageHeader.Icon: Icon or visual element
 * - PageHeader.Title: Main heading
 * - PageHeader.Description: Subtitle/description
 * - PageHeader.Aside: Right-aligned content (actions, etc.)
 */

interface BreadcrumbItem {
  label: string
  href?: string
}

interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

function PageHeader({ className, children, ...props }: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className
      )}
      {...props}
    >
      <div className="space-y-3">{children}</div>
    </div>
  )
}

interface PageHeaderBreadcrumbProps {
  items: BreadcrumbItem[]
  className?: string
}

function PageHeaderBreadcrumb({ items, className }: PageHeaderBreadcrumbProps) {
  return (
    <nav className={cn("flex items-center gap-1 text-sm text-[var(--foreground-muted)]", className)}>
      <Link
        href="/dashboard"
        className="flex items-center gap-1 hover:text-[var(--foreground)] transition-colors"
      >
        <Home className="size-4" />
      </Link>
      {items.map((item, index) => (
        <React.Fragment key={index}>
          <ChevronRight className="size-4" />
          {item.href ? (
            <Link
              href={item.href}
              className="hover:text-[var(--foreground)] transition-colors"
            >
              {item.label}
            </Link>
          ) : (
            <span className="text-[var(--foreground)]">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  )
}

interface PageHeaderMetaProps {
  children: React.ReactNode
  className?: string
}

function PageHeaderMeta({ children, className }: PageHeaderMetaProps) {
  return (
    <div className={cn("text-xs text-[var(--foreground-muted)]", className)}>
      {children}
    </div>
  )
}

interface PageHeaderIconProps {
  children: React.ReactNode
  className?: string
}

function PageHeaderIcon({ children, className }: PageHeaderIconProps) {
  return (
    <div
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--surface-200)]",
        className
      )}
    >
      {children}
    </div>
  )
}

interface PageHeaderTitleProps {
  children: React.ReactNode
  className?: string
  badge?: string
  badgeVariant?: React.ComponentProps<typeof Badge>["variant"]
}

function PageHeaderTitle({
  children,
  className,
  badge,
  badgeVariant = "default",
}: PageHeaderTitleProps) {
  return (
    <div className="flex items-center gap-3">
      <h1
        className={cn(
          "font-serif text-2xl font-semibold tracking-tight text-[var(--foreground)]",
          className
        )}
      >
        {children}
      </h1>
      {badge && <Badge variant={badgeVariant}>{badge}</Badge>}
    </div>
  )
}

interface PageHeaderDescriptionProps {
  children: React.ReactNode
  className?: string
}

function PageHeaderDescription({ children, className }: PageHeaderDescriptionProps) {
  return (
    <p className={cn("text-sm text-[var(--foreground-muted)] max-w-2xl", className)}>
      {children}
    </p>
  )
}

interface PageHeaderAsideProps {
  children: React.ReactNode
  className?: string
}

function PageHeaderAside({ children, className }: PageHeaderAsideProps) {
  return (
    <div className={cn("flex items-center gap-2 sm:pt-0 pt-4", className)}>
      {children}
    </div>
  )
}

PageHeader.Breadcrumb = PageHeaderBreadcrumb
PageHeader.Meta = PageHeaderMeta
PageHeader.Icon = PageHeaderIcon
PageHeader.Title = PageHeaderTitle
PageHeader.Description = PageHeaderDescription
PageHeader.Aside = PageHeaderAside

export { PageHeader }
export type {
  PageHeaderProps,
  PageHeaderBreadcrumbProps,
  PageHeaderMetaProps,
  PageHeaderIconProps,
  PageHeaderTitleProps,
  PageHeaderDescriptionProps,
  PageHeaderAsideProps,
}
