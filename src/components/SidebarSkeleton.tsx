import { Skeleton } from "@/components/ui/skeleton";

type SidebarSkeletonProps = {
  variant: "links" | "modules";
  count: number;
};

// Hidden on mobile, where the sidebar is an overlay and takes no space.
export function SidebarSkeleton({ variant, count }: SidebarSkeletonProps) {
  const items = Array.from({ length: count }, (_, index) => index);

  return (
    <>
      <aside className="hidden w-80 overflow-hidden border-r border-gray-200 bg-gray-50 p-4 md:block 2xl:w-100">
        {variant === "links" ? (
          <div className="space-y-2">
            {items.map((item) => (
              <div key={item} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-5 shrink-0" />
                <Skeleton className="h-6 w-32" />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            <Skeleton className="mb-4 h-7 w-32" />
            <Skeleton className="mb-6 h-5 w-16" />
            {items.map((item) => (
              <div
                key={item}
                className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-4 py-6"
              >
                <Skeleton className="h-7 w-2/3" />
                <Skeleton className="size-5 shrink-0" />
              </div>
            ))}
          </div>
        )}
      </aside>
      <div className="hidden border-b border-gray-200 bg-white p-4 md:block">
        <Skeleton className="h-10 w-10" />
      </div>
    </>
  );
}
