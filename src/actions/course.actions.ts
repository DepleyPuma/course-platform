"use server";

import { getAuthUser } from "@/actions/auth.actions";
import { requireAdmin } from "@/actions/users.actions";
import { createServerSupabase } from "@/lib/supabase/server";
import { ActionResult, FormState, Lesson, Module } from "@/utils/types";
import { revalidatePath } from "next/cache";

export const getAllModules = async (): Promise<ActionResult<Module[]>> => {
  try {
    const user = await getAuthUser();
    const supabase = await createServerSupabase();

    if (!user) {
      return { success: false, error: "Nie jesteś zalogowany" };
    }

    const { error, data } = await supabase
      .from("modules")
      .select(
        `
        id,
        title,
        order_index,
        status,
        lessons (
          id,
          title,
          type,
          order_index,
          video_duration
        )
      `,
      )
      .eq("status", "published")
      .eq("lessons.status", "published")
      .order("order_index")
      .order("order_index", { referencedTable: "lessons" });

    if (error) {
      return { success: false, error: "Nie udało się pobrać listy modułów" };
    }

    return { success: true, data: data as Module[] };
  } catch (error) {
    return { success: false, error: String(error) };
  }
};

export const getLessonById = async (
  moduleId: string,
  lessonId: string,
): Promise<ActionResult<Lesson>> => {
  try {
    const user = await getAuthUser();
    const supabase = await createServerSupabase();

    if (!user) {
      return { success: false, error: "Nie jesteś zalogowany" };
    }

    const { error, data } = await supabase
      .from("lessons")
      .select(
        `
        id,
        title,
        type,
        status,
        order_index,
        description,
        video_url,
        video_duration,
        text_content,
        modules!inner (status)
      `,
      )
      .eq("id", lessonId)
      .eq("module_id", moduleId)
      .eq("status", "published")
      .eq("modules.status", "published")
      .single();

    if (error) {
      return { success: false, error: "Nie udało się pobrać lekcji" };
    }

    return { success: true, data: data as unknown as Lesson };
  } catch (error) {
    return { success: false, error: String(error) };
  }
};

export const completeLesson = async (
  prevState: FormState,
  formData: FormData,
): Promise<FormState> => {
  try {
    const user = await getAuthUser();
    const supabase = await createServerSupabase();

    if (!user) {
      return { success: false, error: "Nie jesteś zalogowany" };
    }

    const lessonId = String(formData.get("lessonId"));

    if (!lessonId) {
      return { success: false, error: "Brak ID lekcji" };
    }

    const { error } = await supabase.from("user_progress").upsert(
      {
        user_id: user.id,
        lesson_id: lessonId,
        completed: true,
      },
      { onConflict: "user_id,lesson_id" },
    );

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/course", "layout");

    return { success: true };
  } catch (error) {
    return { success: false, error: String(error) };
  }
};

export const getCompletedLessons = async (): Promise<
  ActionResult<string[]>
> => {
  try {
    const user = await getAuthUser();
    const supabase = await createServerSupabase();

    if (!user) {
      return { success: false, error: "Nie jesteś zalogowany" };
    }

    const { data, error } = await supabase
      .from("user_progress")
      .select("lesson_id")
      .eq("user_id", user.id)
      .eq("completed", true);

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: data.map((l) => l.lesson_id),
    };
  } catch (error) {
    return { success: false, error: String(error) };
  }
};

export const getUserProgress = async (
  userId: string,
): Promise<
  ActionResult<{ completedLessons: number; totalLessons: number }>
> => {
  try {
    const user = await getAuthUser();
    const supabase = await createServerSupabase();

    if (!user) {
      return { success: false, error: "Nie jesteś zalogowany" };
    }

    if (userId !== user.id) {
      const result = await requireAdmin();

      if (!result.success) {
        return { success: false, error: result.error };
      }
    }

    const [completed, total] = await Promise.all([
      supabase
        .from("user_progress")
        .select(
          `
          id,
          lessons!inner (
            status,
            modules!inner (status)
          )
        `,
          { count: "exact", head: true },
        )
        .eq("user_id", userId)
        .eq("completed", true)
        .eq("lessons.status", "published")
        .eq("lessons.modules.status", "published"),
      supabase
        .from("lessons")
        .select(
          `
          id,
          modules!inner (status)
        `,
          { count: "exact", head: true },
        )
        .eq("status", "published")
        .eq("modules.status", "published"),
    ]);

    if (completed.error || total.error) {
      return {
        success: false,
        error:
          completed.error?.message ||
          total.error?.message ||
          "Błąd podczas pobierania danych o postępie",
      };
    }

    return {
      success: true,
      data: {
        completedLessons: completed.count ?? 0,
        totalLessons: total.count ?? 0,
      },
    };
  } catch (error) {
    return { success: false, error: String(error) };
  }
};

export const goBackToFirstLesson = async (): Promise<
  ActionResult<string | null>
> => {
  try {
    const user = await getAuthUser();

    if (!user) {
      return { success: false, error: "Nie jesteś zalogowany" };
    }

    const allModules = await getAllModules();

    if (!allModules.success) {
      return {
        success: false,
        error: "Nie udało się pobrać wszyskich modułów",
      };
    }

    const firstModule = allModules.data.find((m) => m.lessons?.length);
    const href = firstModule
      ? `/course/${firstModule.id}/${firstModule.lessons![0].id}`
      : null;

    return {
      success: true,
      data: href,
    };
  } catch (error) {
    return {
      success: false,
      error: String(error),
    };
  }
};
