import { Suspense } from "react";
import Page403 from "@/app/forbidden";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { SidebarSkeleton } from "@/components/SidebarSkeleton";
import { Toaster } from "@/components/ui/sonner";
import { requireAdmin } from "@/actions";

const sidebarSkeleton = <SidebarSkeleton variant="links" count={4} />;

export default function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 overflow-hidden">{sidebarSkeleton}</div>
      }
    >
      <AdminOnly>{children}</AdminOnly>
    </Suspense>
  );
}

async function AdminOnly({ children }: { children: React.ReactNode }) {
  const result = await requireAdmin();

  if (!result.success) {
    return <Page403 />;
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      <Suspense fallback={sidebarSkeleton}>
        <AdminSidebar />
      </Suspense>
      <main className="mx-auto max-w-7xl flex-1 overflow-y-auto px-4 py-12">
        {children}
      </main>
      <Toaster />
    </div>
  );
}
