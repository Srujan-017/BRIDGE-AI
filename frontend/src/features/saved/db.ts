/** Explanations the person chose to keep, in this browser only (IndexedDB). */
import { Dexie, type EntityTable } from "dexie";

import type { AnalyzeResponse, ExtractionResult, Lang } from "@/api/types";
import type { EligibilityAnswer } from "@/store/session";

export interface SavedDocument {
  id: string;
  savedAt: number;
  title: string;
  withPictures: boolean;
  result: ExtractionResult;
  docLanguage: Lang | null;
  explanation: AnalyzeResponse;
  done: string[];
  answers: Record<string, EligibilityAnswer>;
}

export const db = new Dexie("bridgeai") as Dexie & {
  documents: EntityTable<SavedDocument, "id">;
};
db.version(1).stores({ documents: "id, savedAt" });

/** The page pictures are left out unless the person ticked the box for them. */
export function withoutPictures(result: ExtractionResult): ExtractionResult {
  return { ...result, pages: result.pages.map((page) => ({ ...page, preview: null })) };
}
