import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="w-full max-w-md rounded-[24px] border border-[color:var(--stroke)] bg-white/80 p-8 shadow-[var(--shadow)]">
        <h1 className="font-serif text-2xl font-semibold text-foreground">Welcome back</h1>
        <p className="mt-2 text-sm text-foreground/60">
          Sign in to manage agent budgets and approvals.
        </p>
        <div className="mt-6">
          <SignIn path="/sign-in" routing="path" />
        </div>
      </div>
    </div>
  );
}
