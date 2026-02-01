"use client";

import { usePathname } from "next/navigation";
import { SiteNavbar } from "@/components/site-navbar";

export function ConditionalNavbar() {
  const pathname = usePathname();

  if (pathname !== "/") {
    return null;
  }

  return <SiteNavbar />;
}

export function MainContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <div className={isHome ? "min-h-screen" : "min-h-screen"}>
      {children}
    </div>
  );
}
