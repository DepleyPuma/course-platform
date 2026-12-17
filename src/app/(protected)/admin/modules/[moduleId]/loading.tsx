import { ListSkeleton } from "@/components/admin/skeletons/ListSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, Folder } from "lucide-react";
import Link from "next/link";

export default function ModuleLoading() {
  return (
    <div role="status" aria-label="Ładowanie modułu">
      <Link
        href="/admin/modules"
        className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
      >
        <ChevronLeft className="h-4 w-4" />
        Wróć do modułów
      </Link>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Folder
            className="h-8 w-8 shrink-0 text-yellow-500"
            fill="currentColor"
          />
          <div>
            <Skeleton className="h-9 w-48 sm:w-72" />
            <Skeleton className="mt-1 h-4 w-16" />
          </div>
        </div>
        <Skeleton className="h-9 w-44" />
      </div>

      <ListSkeleton />
    </div>
  );
}
