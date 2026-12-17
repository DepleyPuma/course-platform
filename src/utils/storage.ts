export const LESSONS_MATERIALS_BUCKET = "lessons_materials";
export const MAX_PDF_SIZE_BYTES = 50 * 1024 * 1024;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function buildLessonPdfPath(moduleId: string, uploadId: string): string {
  if (!isUuid(moduleId) || !isUuid(uploadId)) {
    throw new Error("Nieprawidłowy identyfikator pliku PDF");
  }

  return `${moduleId}/${uploadId}.pdf`;
}
