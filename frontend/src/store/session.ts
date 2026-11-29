import { create } from "zustand";

import type { ExtractedPage, ExtractionResult, Lang } from "@/api/types";
import { shiftWords } from "@/features/review/words";

export type CaptureSource = "upload" | "scan" | "paste" | "sample";

// The open document lives in memory only: nothing is saved without the user asking
interface Session {
  result: ExtractionResult | null;
  source: CaptureSource | null;
  docLanguage: Lang | null; // null means detect automatically
  load: (result: ExtractionResult, source: CaptureSource, docLanguage?: Lang | null) => void;
  setPageText: (page: number, text: string) => void;
  replacePage: (page: number, replacement: ExtractedPage) => void;
  reset: () => void;
}

export const useSession = create<Session>()((set) => {
  const changePage = (number: number, change: (page: ExtractedPage) => ExtractedPage) =>
    set(({ result }) => {
      if (!result) return {};
      const pages = result.pages.map((p) => (p.number === number ? change(p) : p));
      return { result: { ...result, pages } };
    });

  return {
    result: null,
    source: null,
    docLanguage: null,
    load: (result, source, docLanguage = null) => set({ result, source, docLanguage }),
    setPageText: (number, text) =>
      changePage(number, (page) => ({
        ...page,
        text,
        uncertainWords: shiftWords(page.text, text, page.uncertainWords),
      })),
    replacePage: (number, replacement) => changePage(number, () => ({ ...replacement, number })),
    reset: () => set({ result: null, source: null, docLanguage: null }),
  };
});
