import { TableSkeleton } from "@/components/admin/skeletons/TableSkeleton";

export default function UsersLoading() {
  return (
    <div role="status" aria-label="Ładowanie użytkowników">
      <h1 className="mb-8 text-3xl font-bold">Użytkownicy</h1>
      <TableSkeleton
        title="Postępy strażaków"
        columns={["Imię i nazwisko", "Rola", "Ukończone", "Postęp", "Akcje"]}
      />
    </div>
  );
}
