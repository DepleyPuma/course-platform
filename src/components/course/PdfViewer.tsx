"use client";

import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";

type PdfViewerTypeProps = {
  src: string;
  title: string;
  reloadable?: boolean;
};

const LOAD_ERROR = "Nie udało się wczytać pliku PDF. Spróbuj ponownie.";

const PdfFrame = ({ src, title }: { src: string; title: string }) => {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function checkAccess() {
      try {
        const response = await fetch(src, {
          redirect: "manual",
          cache: "no-store",
          signal: controller.signal,
        });

        if (response.ok || response.type === "opaqueredirect") {
          setIsReady(true);
          return;
        }

        const isOwnMessage = response.headers
          .get("content-type")
          ?.startsWith("text/plain");
        const message = isOwnMessage ? await response.text() : "";

        if (!controller.signal.aborted) setError(message || LOAD_ERROR);
      } catch {
        if (!controller.signal.aborted) setError(LOAD_ERROR);
      }
    }

    checkAccess();

    return () => controller.abort();
  }, [src]);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center bg-white text-center">
        <ErrorMessage>{error}</ErrorMessage>
      </div>
    );
  }

  if (!isReady) return null;

  return (
    <iframe src={`${src}#toolbar=0`} title={title} className="h-full w-full" />
  );
};

export const PdfViewer = ({ src, title, reloadable }: PdfViewerTypeProps) => {
  const [loadCount, setLoadCount] = useState(0);

  return (
    <div className="mb-6 w-full max-w-350">
      <div className="relative h-[80vh] w-full overflow-hidden rounded-lg bg-black">
        <PdfFrame key={`${src}-${loadCount}`} src={src} title={title} />
      </div>
      {reloadable && (
        <div className="mt-2 flex flex-wrap items-center justify-end gap-2 text-sm text-gray-500">
          <span>Dokument się nie wczytuje?</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="cursor-pointer"
            onClick={() => setLoadCount((count) => count + 1)}
          >
            <RotateCw className="h-4 w-4" />
            Wczytaj ponownie
          </Button>
        </div>
      )}
    </div>
  );
};
