import "server-only";
import { createPrivilegedSupabase } from "@/lib/supabase/privileged";
import { createServerSupabase } from "@/lib/supabase/server";
import { isUuid, LESSONS_MATERIALS_BUCKET } from "@/utils/storage";

const SIGNED_URL_TTL_SECONDS = 15 * 60;

type LessonPdfRequest = {
  moduleId: string;
  lessonId: string;
  audience: "participant" | "admin";
};

function errorResponse(status: number, message: string) {
  return new Response(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function openLessonPdf({
  moduleId,
  lessonId,
  audience,
}: LessonPdfRequest): Promise<Response> {
  const notFound = () => errorResponse(404, "Nie znaleziono pliku PDF.");

  if (!isUuid(moduleId) || !isUuid(lessonId)) return notFound();

  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return errorResponse(
        401,
        "Sesja wygasła. Odśwież stronę i zaloguj się ponownie.",
      );
    }

    if (audience === "admin") {
      const { data: isAdmin, error } = await supabase.rpc("is_admin");

      if (error) throw new Error(error.message);
      if (!isAdmin) return errorResponse(403, "Brak uprawnień administratora.");
    }

    let query = supabase
      .from("lessons")
      .select("pdf_path, modules!inner(status)")
      .eq("id", lessonId)
      .eq("module_id", moduleId)
      .eq("type", "pdf");

    if (audience === "participant") {
      query = query.eq("status", "published").eq("modules.status", "published");
    }

    const { data: lesson, error } = await query.maybeSingle();

    if (error) throw new Error(error.message);
    if (!lesson?.pdf_path) return notFound();

    const { data: signed, error: signError } = await createPrivilegedSupabase()
      .storage.from(LESSONS_MATERIALS_BUCKET)
      .createSignedUrl(lesson.pdf_path, SIGNED_URL_TTL_SECONDS);

    if (signError) throw new Error(signError.message);

    return new Response(null, {
      status: 302,
      headers: {
        Location: signed.signedUrl,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    console.error(`Nie udało się udostępnić PDF lekcji ${lessonId}:`, error);
    return errorResponse(
      502,
      "Nie udało się wczytać pliku PDF. Spróbuj ponownie za chwilę.",
    );
  }
}
