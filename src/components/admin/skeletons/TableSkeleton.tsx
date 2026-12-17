import { Skeleton } from "@/components/ui/skeleton";

type TableSkeletonProps = {
  title: string;
  // The first column is the user and the last one the action button.
  columns: string[];
  rows?: number;
};

export function TableSkeleton({
  title,
  columns,
  rows = 6,
}: TableSkeletonProps) {
  const lastIndex = columns.length - 1;

  return (
    <div className="rounded-lg border border-gray-200 bg-white">
      <div className="border-b border-gray-200 p-6">
        <h2 className="text-xl font-bold">{title}</h2>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column}
                  className={`px-6 py-3 text-sm font-semibold text-gray-700 ${
                    index === lastIndex ? "text-right" : "text-left"
                  }`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {Array.from({ length: rows }, (_, row) => (
              <tr key={row}>
                {columns.map((column, index) => (
                  <td key={column} className="px-6 py-4">
                    {index === 0 ? (
                      <div className="space-y-1">
                        <Skeleton className="h-5 w-32" />
                        <Skeleton className="h-5 w-44" />
                      </div>
                    ) : index === lastIndex ? (
                      <Skeleton className="ml-auto h-8 w-28" />
                    ) : (
                      <Skeleton className="h-5 w-16" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
