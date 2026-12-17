import { Logo } from "@/components/ui/logo";
import { Skeleton } from "@/components/ui/skeleton";

export default function HomeLoading() {
  return (
    <div
      role="status"
      aria-label="Ładowanie strony głównej"
      className="flex flex-col items-center justify-center px-6 py-24 md:py-32"
    >
      <div className="mb-12">
        <Logo heigth={128} width={128} />
      </div>

      <h1 className="mb-8 text-center text-4xl font-bold text-black md:text-6xl">
        Szkolenie Online
        <br />
        OSP Marki
      </h1>

      <p className="mb-12 max-w-2xl text-center text-lg text-gray-600">
        Praktyczne umiejętności, które wniosą twoje umiejętności poziom wyżej
      </p>

      <Skeleton className="h-12 w-44" />
    </div>
  );
}
