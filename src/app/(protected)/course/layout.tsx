import { Suspense } from "react";
import { CourseSidebar } from "@/components/course/CourseSidebar";
import { SidebarSkeleton } from "@/components/SidebarSkeleton";
import { getAllModules, getCompletedLessons } from "@/actions";

// The layout must not wait for data itself, because that would also hold back
// the lesson's loading.tsx.
export default function CourseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 overflow-hidden">
      <Suspense fallback={<SidebarSkeleton variant="modules" count={5} />}>
        <CourseSidebarWithData />
      </Suspense>
      <main className="flex h-full flex-1 flex-col items-start justify-start overflow-y-scroll p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}

async function CourseSidebarWithData() {
  const [modulesResult, completedLessonsResult] = await Promise.all([
    getAllModules(),
    getCompletedLessons(),
  ]);

  if (!modulesResult.success) return;
  if (!completedLessonsResult.success) return;

  return (
    <CourseSidebar
      sidebarCourseContent={modulesResult.data}
      completedLessonsIds={completedLessonsResult.data}
    />
  );
}
