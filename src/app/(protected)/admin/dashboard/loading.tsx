import { TableSkeleton } from "@/components/admin/skeletons/TableSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { statCards } from "@/utils/utils";

export default function DashboardLoading() {
  return (
    <div role="status" aria-label="Ładowanie dashboardu">
      <h1 className="mb-8 text-3xl font-bold">Dashboard</h1>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.key}
            className={`${card.bgColor} rounded-lg border border-gray-200 p-6`}
          >
            <div className="flex items-center gap-4">
              <div className={`rounded-lg bg-white p-3 ${card.iconColor}`}>
                <card.icon className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{card.label}</p>
                <Skeleton className="mt-1 h-8 w-12" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <TableSkeleton
        title="Postępy strażaków"
        columns={["Imię i nazwisko", "Ukończone", "Postęp", "Akcje"]}
      />
    </div>
  );
}
