import { ListSkeleton } from "@/components/admin/skeletons/ListSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function ModulesLoading() {
  return (
    <div role="status" aria-label="Ładowanie modułów">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Zarządzanie modułami</h1>
        <Skeleton className="h-9 w-32" />
      </div>
      <ListSkeleton />
    </div>
  );
}
