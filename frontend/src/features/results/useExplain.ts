import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";

import { apiPost } from "@/api/client";
import type { AnalyzeResponse, Lang, ReadingLevel } from "@/api/types";
import { usePreferences } from "@/store/preferences";
import { useSession } from "@/store/session";

/** Send the reviewed text to be explained. Can be cancelled while it is working. */
export function useExplain() {
  const navigate = useNavigate();
  const { result, setExplanation } = useSession();
  const controller = useRef<AbortController | null>(null);
  const mutation = useMutation({
    mutationFn: ({
      lang,
      readingLevel,
      userContext,
    }: {
      lang: Lang;
      readingLevel: ReadingLevel;
      userContext: string | null;
    }) => {
      controller.current = new AbortController();
      const pages = (result?.pages ?? []).map(({ number, text }) => ({ number, text }));
      return apiPost<AnalyzeResponse>(
        "/api/analyze",
        { pages, lang, readingLevel, userContext, maskPersonal: usePreferences.getState().maskPersonal },
        controller.current.signal,
      );
    },
  });

  // Leaving the screen stops waiting for the answer
  useEffect(() => () => controller.current?.abort(), []);

  return {
    error: mutation.error,
    isPending: mutation.isPending,
    cancel: () => {
      controller.current?.abort();
      mutation.reset();
    },
    explain: (lang: Lang, readingLevel: ReadingLevel, userContext: string | null) =>
      mutation.mutate(
        { lang, readingLevel, userContext },
        {
          onSuccess: (explanation) => {
            setExplanation(explanation);
            void navigate("/results");
          },
        },
      ),
  };
}
