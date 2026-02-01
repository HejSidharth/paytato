"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";

const DASHBOARD_PATHS = ["/dashboard", "/requests", "/agents", "/budgets"];

export function ConditionalFooter() {
  const pathname = usePathname();
  const isDashboard =
    pathname &&
    DASHBOARD_PATHS.some(
      (path) => pathname === path || pathname.startsWith(`${path}/`),
    );

  if (isDashboard) {
    return null;
  }

  return <SiteFooter />;
}
