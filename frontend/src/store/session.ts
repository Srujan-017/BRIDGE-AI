import { create } from "zustand";

import type { AnalyzeResponse, ExtractedPage, ExtractionResult, Lang } from "@/api/types";
import { shiftWords } from "@/features/review/words";

export type CaptureSource = "upload" | "scan" | "paste" | "sample";

// The open document lives in memory only: nothing is saved without the user asking
interface Session {
  result: ExtractionResult | null;
  source: CaptureSource | null;
  docLanguage: Lang | null; // null means detect automatically
  explanation: AnalyzeResponse | null;
  setExplanation: (explanation: AnalyzeResponse) => void;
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
      // Changed text makes any explanation of the old text out of date
      return { result: { ...result, pages }, explanation: null };
    });

  return {
    result: null,
    source: null,
    docLanguage: null,
    explanation: null,
    setExplanation: (explanation) => set({ explanation }),
    load: (result, source, docLanguage = null) =>
      set({ result, source, docLanguage, explanation: null }),
    setPageText: (number, text) =>
      changePage(number, (page) => ({
        ...page,
        text,
        uncertainWords: shiftWords(page.text, text, page.uncertainWords),
      })),
    replacePage: (number, replacement) => changePage(number, () => ({ ...replacement, number })),
    reset: () => set({ result: null, source: null, docLanguage: null, explanation: null }),
  };
});
