"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";

const navItems = [
  { label: "Requests", href: "/requests" },
  { label: "Agents", href: "/agents" },
  { label: "Budgets", href: "/budgets" },
  { label: "Activity", href: "/activity" },
  { label: "Docs", href: "http://localhost:3005", external: true },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-64 flex-col border-r border-border bg-card">
      <div className="flex h-16 items-center border-b border-border px-6">
        <Link
          href="/requests"
          className="flex items-center gap-3 rounded-lg outline-none ring-offset-2 ring-offset-card focus-visible:ring-2 focus-visible:ring-ring"
        >
          
          <span className="font-serif text-lg font-semibold tracking-tight">Paytato</span>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 p-4">
        {navItems.map((item) => {
          const isActive = !("external" in item && item.external) && (pathname === item.href || pathname?.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              {...("external" in item && item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium outline-none ring-offset-2 ring-offset-card transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3">
          <UserButton 
            appearance={{
              elements: {
                avatarBox: "h-8 w-8",
              },
            }}
          />
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground">Signed in</span>
            <span className="text-sm font-medium">Workspace</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
