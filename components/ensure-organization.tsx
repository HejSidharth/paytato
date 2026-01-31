"use client";

import { useEffect, useRef } from "react";
import { useMutation } from "convex/react";
import { useAuth, useUser } from "@clerk/nextjs";
import { api } from "@/convex/_generated/api";

export function EnsureOrganization() {
  const { user } = useUser();
  const { isLoaded, isSignedIn } = useAuth();
  const ensureOrganization = useMutation(api.organizations.ensureOrganization);
  const hasRun = useRef(false);
  const isRunning = useRef(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user || hasRun.current || isRunning.current) {
      return;
    }
    isRunning.current = true;
    void ensureOrganization({})
      .then(() => {
        hasRun.current = true;
      })
      .finally(() => {
        isRunning.current = false;
      });
  }, [ensureOrganization, isLoaded, isSignedIn, user]);

  return null;
}
