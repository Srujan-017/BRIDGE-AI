import { create } from "zustand";

import type { ProblemCode } from "@/api/client";
import type { AnalyzeResponse, Answer, ExtractedPage, ExtractionResult, Lang } from "@/api/types";
import type { SavedDocument } from "@/features/saved/db";
import { shiftWords } from "@/features/review/words";

export type EligibilityAnswer = "yes" | "no" | "unsure";

export type CaptureSource = "upload" | "scan" | "paste" | "sample" | "saved";

export interface ChatTurn {
  id: string;
  question: string;
  lang: Lang;
  text: string;
  answer: Answer | null;
  error: ProblemCode | null;
}

// The open document lives in memory only: nothing is saved without the user asking
interface Session {
  result: ExtractionResult | null;
  source: CaptureSource | null;
  docLanguage: Lang | null; // null means detect automatically
  explanation: AnalyzeResponse | null;
  explanationId: number; // tells cached translations of different explanations apart
  done: string[]; // ticked checklist steps; IDs are the same in every language
  answers: Record<string, EligibilityAnswer>;
  toggleDone: (id: string) => void;
  chat: ChatTurn[];
  addTurn: (question: string, lang: Lang) => string;
  updateTurn: (id: string, change: Partial<ChatTurn>) => void;
  savedId: string | null; // set once this explanation is kept on the device
  setSavedId: (id: string | null) => void;
  restore: (saved: SavedDocument) => void;
  answer: (id: string, value: EligibilityAnswer) => void;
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
      return { result: { ...result, pages }, explanation: null, savedId: null, chat: [] };
    });

  return {
    result: null,
    source: null,
    docLanguage: null,
    explanation: null,
    explanationId: 0,
    chat: [],
    savedId: null,
    addTurn: (question, lang) => {
      const id = crypto.randomUUID();
      const turn = { id, question, lang, text: "", answer: null, error: null };
      set(({ chat }) => ({ chat: [...chat, turn] }));
      return id;
    },
    updateTurn: (id, change) =>
      set(({ chat }) => ({ chat: chat.map((t) => (t.id === id ? { ...t, ...change } : t)) })),
    setSavedId: (savedId) => set({ savedId }),
    restore: (saved) =>
      set(({ explanationId }) => ({
        result: saved.result,
        source: "saved",
        docLanguage: saved.docLanguage,
        explanation: saved.explanation,
        explanationId: explanationId + 1,
        done: saved.done,
        answers: saved.answers,
        savedId: saved.id,
        chat: [],
      })),
    done: [],
    answers: {},
    toggleDone: (id) =>
      set(({ done }) => ({
        done: done.includes(id) ? done.filter((d) => d !== id) : [...done, id],
      })),
    answer: (id, value) => set(({ answers }) => ({ answers: { ...answers, [id]: value } })),
    setExplanation: (explanation) =>
      set(({ explanationId }) => ({
        explanation,
        explanationId: explanationId + 1,
        done: [],
        answers: {},
        chat: [],
        savedId: null,
      })),
    load: (result, source, docLanguage = null) =>
      set({ result, source, docLanguage, explanation: null, chat: [], savedId: null }),
    setPageText: (number, text) =>
      changePage(number, (page) => ({
        ...page,
        text,
        uncertainWords: shiftWords(page.text, text, page.uncertainWords),
      })),
    replacePage: (number, replacement) => changePage(number, () => ({ ...replacement, number })),
    reset: () =>
      set({
        result: null,
        source: null,
        docLanguage: null,
        explanation: null,
        done: [],
        answers: {},
        chat: [],
        savedId: null,
      }),
  };
});
