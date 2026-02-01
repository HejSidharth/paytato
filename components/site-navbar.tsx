import Link from "next/link";
import {
  SignedIn,
  SignedOut,
  SignInButton,
  UserButton,
} from "@clerk/nextjs";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const signedInLinks = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Requests", href: "/requests" },
  { label: "Agents", href: "/agents" },
  { label: "Budgets", href: "/budgets" },
];

export function SiteNavbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="flex items-center justify-between px-2 py-3 sm:px-3">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <span className="text-sm font-bold">P</span>
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight">Paytato</p>
              <p className="text-xs text-muted-foreground">Payment orchestration</p>
            </div>
          </Link>
          <SignedIn>
            <nav className="hidden items-center gap-4 text-sm text-muted-foreground md:flex">
              {signedInLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="transition-colors hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </SignedIn>
        </div>
        <div className="flex items-center gap-3">
          <SignedIn>
            <Button size="sm" variant="outline" asChild>
              <Link href="/requests">
                View requests
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <UserButton />
          </SignedIn>
          <SignedOut>
            <SignInButton mode="modal">
              <Button size="sm">Sign in</Button>
            </SignInButton>
          </SignedOut>
        </div>
      </div>
    </header>
  );
}
