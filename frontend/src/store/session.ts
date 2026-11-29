import { create } from "zustand";

import type { ExtractionResult } from "@/api/types";

export type CaptureSource = "upload" | "scan" | "paste" | "sample";

// The open document lives in memory only: nothing is saved without the user asking
interface Session {
  result: ExtractionResult | null;
  source: CaptureSource | null;
  load: (result: ExtractionResult, source: CaptureSource) => void;
  setPageText: (page: number, text: string) => void;
  reset: () => void;
}

export const useSession = create<Session>()((set) => ({
  result: null,
  source: null,
  load: (result, source) => set({ result, source }),
  setPageText: (number, text) =>
    set(({ result }) => {
      if (!result) return {};
      const pages = result.pages.map((p) => (p.number === number ? { ...p, text } : p));
      return { result: { ...result, pages } };
    }),
  reset: () => set({ result: null, source: null }),
}));
