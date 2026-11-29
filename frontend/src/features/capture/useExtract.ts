import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";

import { apiPost, apiUpload } from "@/api/client";
import type { ExtractionResult, Lang, ProgressEvent } from "@/api/types";
import { type CaptureSource, useSession } from "@/store/session";

type Input = { text: string } | { files: File[]; docLanguage: Lang | null };

export function readFiles(
  files: File[],
  docLanguage: Lang | null,
  onProgress?: (progress: ProgressEvent) => void,
) {
  const form = new FormData();
  for (const file of files) form.append("files", file, file.name);
  if (docLanguage) form.append("docLanguage", docLanguage);
  return apiUpload<ExtractionResult>("/api/extract", form, onProgress);
}

/** Send a document to be read, then open the Review screen with the result. */
export function useExtract(source: CaptureSource) {
  const navigate = useNavigate();
  const load = useSession((s) => s.load);
  const [progress, setProgress] = useState<ProgressEvent | null>(null);
  const mutation = useMutation({
    mutationFn: (input: Input) => {
      setProgress(null);
      return "text" in input
        ? apiPost<ExtractionResult>("/api/extract/text", { text: input.text })
        : readFiles(input.files, input.docLanguage, setProgress);
    },
  });

  return {
    error: mutation.error,
    isPending: mutation.isPending,
    progress: mutation.isPending ? progress : null,
    reset: mutation.reset,
    // Callbacks given to mutate() are skipped if the user has already left the screen
    submit: (input: Input) =>
      mutation.mutate(input, {
        onSuccess: (result) => {
          load(result, source, "files" in input ? input.docLanguage : null);
          void navigate("/review");
        },
      }),
  };
}
