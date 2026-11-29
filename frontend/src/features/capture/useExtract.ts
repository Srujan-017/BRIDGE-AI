import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import { apiPost } from "@/api/client";
import type { ExtractionResult } from "@/api/types";
import { type CaptureSource, useSession } from "@/store/session";

type Input = { text: string } | { files: File[] };

function send(input: Input) {
  if ("text" in input) {
    return apiPost<ExtractionResult>("/api/extract/text", { text: input.text });
  }
  const form = new FormData();
  for (const file of input.files) form.append("files", file, file.name);
  return apiPost<ExtractionResult>("/api/extract", form);
}

/** Send a document to be checked, then open the Review screen with the result. */
export function useExtract(source: CaptureSource) {
  const navigate = useNavigate();
  const load = useSession((s) => s.load);
  const mutation = useMutation({ mutationFn: send });

  return {
    error: mutation.error,
    isPending: mutation.isPending,
    reset: mutation.reset,
    // Callbacks given to mutate() are skipped if the user has already left the screen
    submit: (input: Input) =>
      mutation.mutate(input, {
        onSuccess: (result) => {
          load(result, source);
          void navigate("/review");
        },
      }),
  };
}
