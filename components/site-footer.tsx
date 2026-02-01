import Link from "next/link";
import { PageContainer } from "@/components/patterns/page-container";

const footerLinks = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Requests", href: "/requests" },
  { label: "Agents", href: "/agents" },
  { label: "Budgets", href: "/budgets" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <PageContainer size="large" className="py-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold">Paytato</p>
            <p className="text-xs text-muted-foreground">
              Payment orchestration for AI agents.
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {footerLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </PageContainer>
    </footer>
  );
}
