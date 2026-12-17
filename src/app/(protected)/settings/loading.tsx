import { SidebarSkeleton } from "@/components/SidebarSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3, Lock, LucideIcon, User } from "lucide-react";

export default function SettingsLoading() {
  return (
    <div
      role="status"
      aria-label="Ładowanie ustawień"
      className="flex flex-1 overflow-hidden"
    >
      <SidebarSkeleton variant="links" count={2} />
      <div className="flex-1 overflow-y-scroll">
        <div className="mx-auto max-w-4xl space-y-8 p-4 md:p-8">
          <h1 className="mb-6 text-4xl font-bold">Ustawienia</h1>

          <SectionSkeleton icon={User} title="Profil">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-8">
              <FieldSkeleton />
              <FieldSkeleton />
            </div>
            <FieldSkeleton hasHint />
            <FieldSkeleton hasHint />
            <Skeleton className="h-9 w-32 self-end" />
          </SectionSkeleton>

          <SectionSkeleton icon={Lock} title="Bezpieczeństwo">
            <FieldSkeleton />
            <FieldSkeleton />
            <FieldSkeleton />
            <Skeleton className="h-9 w-32 self-end" />
          </SectionSkeleton>

          <SectionSkeleton icon={BarChart3} title="Twój postęp">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-5 w-12" />
            </div>
            <Skeleton className="h-3 w-full rounded-full" />
          </SectionSkeleton>
        </div>
      </div>
    </div>
  );
}

function SectionSkeleton({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-5 w-5 text-gray-600" />
        <h2 className="text-xl font-bold">{title}</h2>
      </div>
      <div className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-6 md:gap-5">
        {children}
      </div>
    </section>
  );
}

function FieldSkeleton({ hasHint }: { hasHint?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-9 w-full" />
      {hasHint && <Skeleton className="mt-2 h-5 w-64" />}
    </div>
  );
}
