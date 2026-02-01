import { Sidebar } from "@/components/sidebar";

/**
 * Approval page layout: same shell as dashboard (sidebar + main) so the page
 * looks consistent. No auth required so magic-link approval works.
 */
export default function ApproveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <div className="container mx-auto max-w-6xl p-6">{children}</div>
      </main>
    </div>
  );
}
