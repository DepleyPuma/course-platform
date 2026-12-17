import { Skeleton } from "@/components/ui/skeleton";

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3 pt-10">
      {Array.from({ length: rows }, (_, row) => (
        <div
          key={row}
          className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-3 sm:flex-1">
            <Skeleton className="mx-3 h-5 w-5 shrink-0" />
            <Skeleton className="size-8 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-5.5 w-32" />
            </div>
          </div>
          <div className="flex gap-1 self-end sm:self-auto">
            <Skeleton className="size-9" />
            <Skeleton className="size-9" />
          </div>
        </div>
      ))}
    </div>
  );
}
