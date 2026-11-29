import { useQuery } from "@tanstack/react-query";

import { apiPost } from "@/api/client";
import type { Analysis, Lang } from "@/api/types";
import { usePreferences } from "@/store/preferences";

/**
 * The explanation in the interface language. Each language is fetched once and then kept,
 * so switching back and forth is instant.
 */
export function useTranslated(original: Analysis, id: number, lang: Lang) {
  const needed = lang !== original.lang;
  const query = useQuery({
    queryKey: ["translation", id, lang],
    queryFn: ({ signal }) =>
      apiPost<Analysis>(
        "/api/translate",
        { analysis: original, target: lang, maskPersonal: usePreferences.getState().maskPersonal },
        signal,
      ),
    enabled: needed,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
  });

  return {
    // The original stays on screen until the translation arrives
    analysis: (needed && query.data) || original,
    isTranslating: needed && query.isFetching,
    error: needed ? query.error : null,
    retry: () => void query.refetch(),
  };
}
