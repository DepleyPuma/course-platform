import { createClient } from "@/lib/supabase/client";
import { buildLessonPdfPath, LESSONS_MATERIALS_BUCKET } from "@/utils/storage";
import { ActionResult } from "@/utils/types";

export async function uploadLessonPdf(
  file: File,
  moduleId: string,
): Promise<ActionResult<{ uploadId: string }>> {
  const supabase = createClient();
  const uploadId = crypto.randomUUID();

  const { error } = await supabase.storage
    .from(LESSONS_MATERIALS_BUCKET)
    .upload(buildLessonPdfPath(moduleId, uploadId), file, {
      upsert: false,
      cacheControl: "0",
      contentType: "application/pdf",
    });

  if (error) {
    return {
      success: false,
      error: `Nie udało się przesłać pliku PDF: ${error.message}`,
    };
  }

  return { success: true, data: { uploadId } };
}
