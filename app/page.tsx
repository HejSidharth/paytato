"use client";

import Link from "next/link";
import { SignInButton, SignedIn, SignedOut } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50">
      <div className="mx-auto max-w-3xl px-6 py-24 sm:py-32">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Monitor Your Agent Payments
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          One place to approve, track, and control spend from your AI agents.
        </p>

        <div className="mt-10">
          <p className="mb-2 text-sm font-medium text-slate-500">
            Try it
          </p>
          <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-sm text-slate-100">
            <code>
              {`curl -X POST https://api.paytato.io/v1/intents \\
  -H "Authorization: Bearer <API_KEY>" \\
  -d '{"amount_cents": 1999, "currency": "USD"}'`}
            </code>
          </pre>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-3">
          <SignedOut>
            <SignInButton mode="modal">
              <Button size="lg" className="bg-slate-900 hover:bg-slate-800">
                Get started
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </SignInButton>
          </SignedOut>
          <SignedIn>
            <Button size="lg" asChild className="bg-slate-900 hover:bg-slate-800">
              <Link href="/requests">
                Open dashboard
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </SignedIn>
          <Button size="lg" variant="outline" asChild className="border-slate-300 text-slate-700 hover:bg-slate-100">
            <Link href="https://docs.convex.dev" target="_blank" rel="noreferrer">
              Docs
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
