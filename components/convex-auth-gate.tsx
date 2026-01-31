"use client";

import { Authenticated, AuthLoading, Unauthenticated } from "convex/react";

export function ConvexAuthGate({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AuthLoading>
        <p className="text-sm text-foreground/60">Connecting to Convex...</p>
      </AuthLoading>
      <Authenticated>{children}</Authenticated>
      <Unauthenticated>
        <div className="rounded-2xl border border-[color:var(--stroke)] bg-white/70 p-6">
          <p className="text-sm font-semibold text-foreground">Convex auth missing</p>
          <p className="mt-2 text-sm text-foreground/60">
            Clerk is signed in, but Convex did not receive a JWT. Confirm that
            your Clerk JWT template is named "convex" and
            `CLERK_JWT_ISSUER_DOMAIN` is set in the Convex environment.
          </p>
        </div>
      </Unauthenticated>
    </>
  );
}
