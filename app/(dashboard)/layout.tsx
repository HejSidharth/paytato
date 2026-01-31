import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ConvexAuthGate } from "@/components/convex-auth-gate";
import { EnsureOrganization } from "@/components/ensure-organization";
import { Sidebar } from "@/components/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <div className="container mx-auto max-w-6xl p-6">
          <ConvexAuthGate>
            <EnsureOrganization />
            {children}
          </ConvexAuthGate>
        </div>
      </main>
    </div>
  );
}
