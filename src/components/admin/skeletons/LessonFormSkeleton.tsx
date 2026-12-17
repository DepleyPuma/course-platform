import { FormField } from "@/components/ui/form-field";
import { Skeleton } from "@/components/ui/skeleton";

export function LessonFormSkeleton({ title }: { title: string }) {
  return (
    <div role="status" aria-label="Ładowanie formularza lekcji">
      <Skeleton className="mb-4 h-5 w-56" />

      <h1 className="mb-6 text-3xl font-bold">{title}</h1>

      <div className="flex flex-col gap-6 rounded-lg border border-gray-200 bg-white p-6">
        <FormField label="Tytuł lekcji" required>
          <Skeleton className="h-9 w-full" />
        </FormField>

        <FormField label="Typ lekcji" required>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Skeleton className="h-26 rounded-lg" />
            <Skeleton className="h-26 rounded-lg" />
            <Skeleton className="h-26 rounded-lg" />
          </div>
        </FormField>

        {/* The label depends on the lesson type, which is not known yet. */}
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-9 w-full" />
        </div>

        <FormField label="Opis lekcji (opcjonalny)">
          <Skeleton className="h-16 w-full" />
        </FormField>

        <FormField label="Status">
          <div className="grid gap-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-20" />
          </div>
        </FormField>

        <div className="flex justify-end gap-2">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-32" />
        </div>
      </div>
    </div>
  );
}
