import { Skeleton } from "@/components/ui/skeleton";

export default function LessonLoading() {
  return (
    <div role="status" aria-label="Ładowanie lekcji" className="w-full">
      <header className="px-2 py-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-1 h-7 w-64 md:w-96" />
      </header>

      <div className="flex w-full justify-center">
        <Skeleton className="mb-6 aspect-video w-full max-w-350 rounded-lg" />
      </div>

      <div className="px-2 py-8">
        <h2 className="mb-4 text-xl font-semibold">Opis lekcji</h2>
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>

      <div className="flex w-full flex-col justify-between gap-4 border-t pt-6 sm:flex-row">
        <Skeleton className="h-12 w-full sm:w-48" />
        <Skeleton className="h-12 w-full sm:w-80" />
      </div>
    </div>
  );
}
