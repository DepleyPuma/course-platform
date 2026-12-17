import { openLessonPdf } from "@/lib/lesson-pdf";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ moduleId: string; lessonId: string }> },
) {
  return openLessonPdf({ ...(await params), audience: "participant" });
}
