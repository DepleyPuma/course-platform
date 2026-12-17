"use server";

import { createServerSupabase } from "@/lib/supabase/server";
import { buildLessonPdfPath, LESSONS_MATERIALS_BUCKET } from "@/utils/storage";
import { ActionResult, FormState, Lesson } from "@/utils/types";
import { requireAdmin } from "../users.actions";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function getModuleLessonsAdmin(
  moduleId: string,
): Promise<ActionResult<Lesson[]>> {
  try {
    const result = await requireAdmin();

    if (!result.success) {
      return { success: false, error: result.error };
    }

    const supabase = await createServerSupabase();

    const { data, error } = await supabase
      .from("lessons")
      .select("*")
      .eq("module_id", moduleId)
      .order("order_index");

    if (error) {
      return { success: false, error: "Nie udało się pobrać listy lekcji" };
    }

    return { success: true, data: (data as Lesson[]) ?? [] };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

export async function getLessonByIdAdmin(
  id: string,
): Promise<ActionResult<Lesson>> {
  try {
    const result = await requireAdmin();

    if (!result.success) {
      return { success: false, error: result.error };
    }

    const supabase = await createServerSupabase();

    const { data, error } = await supabase
      .from("lessons")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      return { success: false, error: "Nie udało się pobrać lekcji" };
    }

    return { success: true, data };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

type SupabaseClient = Awaited<ReturnType<typeof createServerSupabase>>;

async function removeUnusedPdf(supabase: SupabaseClient, path: string | null) {
  if (!path) return;

  const { count, error: countError } = await supabase
    .from("lessons")
    .select("id", { count: "exact", head: true })
    .eq("pdf_path", path);

  if (countError || count !== 0) {
    if (countError) console.error("Plik PDF nie został usunięty:", path);
    return;
  }

  const { data, error } = await supabase.storage
    .from(LESSONS_MATERIALS_BUCKET)
    .remove([path]);

  if (error || data.length === 0) {
    console.error(`Nie udało się usunąć pliku ${path}:`, error?.message);
  }
}

function getUploadedPdfPath(formData: FormData, moduleId: string) {
  const uploadId = formData.get("pdf_upload_id");

  return formData.get("type") === "pdf" && uploadId
    ? buildLessonPdfPath(moduleId, String(uploadId))
    : null;
}

function parseLessonPayload(formData: FormData) {
  const type = formData.get("type") as Lesson["type"];

  return {
    title: formData.get("title"),
    type,
    status: formData.get("status") as Lesson["status"],
    description: formData.get("description") || null,
    video_url: type === "video" ? formData.get("video_url") : null,
    text_content: type === "text" ? formData.get("text_content") : null,
  };
}

export async function addLessonAction(
  prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const moduleId = String(formData.get("moduleId") ?? "");
  const payload = parseLessonPayload(formData);

  try {
    const result = await requireAdmin();

    if (!result.success) {
      return { success: false, error: result.error };
    }

    const supabase = await createServerSupabase();

    const uploadedPdfPath = getUploadedPdfPath(formData, moduleId);

    if (payload.type === "pdf" && !uploadedPdfPath) {
      return { success: false, error: "Wybierz plik PDF" };
    }

    const { count, error: countError } = await supabase
      .from("lessons")
      .select("id", { count: "exact", head: true })
      .eq("module_id", moduleId);

    if (countError) {
      await removeUnusedPdf(supabase, uploadedPdfPath);
      return { success: false, error: "Nie udało się dodać lekcji" };
    }

    const { error } = await supabase.from("lessons").insert({
      ...payload,
      pdf_path: uploadedPdfPath,
      module_id: moduleId,
      order_index: (count ?? 0) + 1,
    });

    if (error) {
      await removeUnusedPdf(supabase, uploadedPdfPath);
      return { success: false, error: "Nie udało się dodać lekcji" };
    }

    revalidatePath(`/admin/modules/${moduleId}`);
    revalidatePath("/admin/modules");
  } catch (error) {
    return { success: false, error: String(error) };
  }

  redirect(`/admin/modules/${moduleId}`);
}

export async function updateLessonAction(
  prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const moduleId = String(formData.get("moduleId") ?? "");
  const id = String(formData.get("id") ?? "");
  const payload = parseLessonPayload(formData);

  try {
    const result = await requireAdmin();

    if (!result.success) {
      return { success: false, error: result.error };
    }

    const supabase = await createServerSupabase();

    const uploadedPdfPath = getUploadedPdfPath(formData, moduleId);

    const { data: currentLesson, error: currentLessonError } = await supabase
      .from("lessons")
      .select("pdf_path")
      .eq("id", id)
      .eq("module_id", moduleId)
      .single();

    if (currentLessonError) {
      await removeUnusedPdf(supabase, uploadedPdfPath);
      return { success: false, error: "Nie udało się zaktualizować lekcji" };
    }

    const previousPdfPath: string | null = currentLesson.pdf_path;
    const pdfPath =
      payload.type === "pdf" ? (uploadedPdfPath ?? previousPdfPath) : null;

    if (payload.type === "pdf" && !pdfPath) {
      return { success: false, error: "Wybierz plik PDF" };
    }

    const { data: updatedLesson, error } = await supabase
      .from("lessons")
      .update({
        ...payload,
        ...(pdfPath !== previousPdfPath && {
          pdf_path: pdfPath,
          pdf_url: null,
        }),
      })
      .eq("id", id)
      .eq("module_id", moduleId)
      .select("id")
      .maybeSingle();

    if (error || !updatedLesson) {
      await removeUnusedPdf(supabase, uploadedPdfPath);
      return { success: false, error: "Nie udało się zaktualizować lekcji" };
    }

    if (previousPdfPath !== pdfPath) {
      await removeUnusedPdf(supabase, previousPdfPath);
    }

    revalidatePath(`/admin/modules/${moduleId}`);
    revalidatePath("/admin/modules");
  } catch (error) {
    return { success: false, error: String(error) };
  }

  redirect(`/admin/modules/${moduleId}`);
}

export async function updateLessonsOrder(
  lessons: Lesson[],
  moduleId: string,
): Promise<ActionResult<void>> {
  try {
    const result = await requireAdmin();

    if (!result.success) {
      return { success: false, error: result.error };
    }

    const supabase = await createServerSupabase();
    const { error } = await supabase.from("lessons").upsert(
      lessons.map((lesson) => ({
        id: lesson.id,
        module_id: moduleId,
        title: lesson.title,
        type: lesson.type,
        status: lesson.status,
        order_index: lesson.order_index,
      })),
    );

    if (error) {
      return {
        success: false,
        error: "Nie udało się zaktualizować kolejności lekcji",
      };
    }

    revalidatePath(`/admin/modules/${moduleId}`);
    revalidatePath("/admin/modules");

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

export async function deleteLesson(
  id: string,
  moduleId: string,
): Promise<ActionResult<void>> {
  try {
    const result = await requireAdmin();

    if (!result.success) {
      return { success: false, error: result.error };
    }

    const supabase = await createServerSupabase();
    const { error } = await supabase.from("lessons").delete().eq("id", id);

    if (error) {
      return { success: false, error: "Nie udało się usunąć lekcji" };
    }

    revalidatePath(`/admin/modules/${moduleId}`);
    revalidatePath("/admin/modules");

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}
