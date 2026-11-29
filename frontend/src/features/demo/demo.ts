/**
 * Demo mode: replies recorded earlier from the real model, for the built-in samples only.
 * Anything else returns undefined and goes to the live service.
 */
import type {
  Analysis,
  AnalyzeResponse,
  Answer,
  ExtractionResult,
  Lang,
  Segment,
} from "@/api/types";

import data from "./data.json";

interface Recorded {
  lang: Lang;
  text: string;
  segments: Segment[];
  analyses: Record<Lang, Analysis>;
  answers: Record<Lang, Record<string, Answer>>;
}

export const recordedOn: string = data.recorded;
const samples = Object.values(data.samples) as unknown as Recorded[];

interface Body {
  text?: string;
  pages?: { text: string }[];
  lang?: Lang;
  readingLevel?: string;
  userContext?: string | null;
  analysis?: Analysis;
  target?: Lang;
  segments?: Segment[];
  question?: string;
}

const words = (segments: Segment[]) => segments.map((s) => s.text).join("\n");

function extraction(sample: Recorded): ExtractionResult {
  return {
    sourceType: "text",
    detectedLanguage: sample.lang,
    warnings: [],
    pages: [
      {
        number: 1,
        method: "text_layer",
        text: sample.text,
        confidence: null,
        uncertainWords: [],
        warnings: [],
        preview: null,
      },
    ],
  };
}

export function recordedReply(
  path: string,
  body: Body,
): ExtractionResult | AnalyzeResponse | Analysis | Answer | undefined {
  if (path === "/api/extract/text") {
    const sample = samples.find((s) => s.text === body.text);
    return sample && extraction(sample);
  }
  if (path === "/api/analyze") {
    // Only the unchanged sample, at the reading level and with no extra words about the reader
    if (body.pages?.length !== 1 || body.readingLevel !== "simple" || body.userContext) return;
    const sample = samples.find((s) => s.text === body.pages![0].text);
    return sample && { segments: sample.segments, analysis: sample.analyses[body.lang!] };
  }
  if (path === "/api/translate") {
    const asked = body.analysis!.summary.text;
    const sample = samples.find((s) =>
      Object.values(s.analyses).some((a) => a.summary.text === asked),
    );
    return sample?.analyses[body.target!];
  }
  if (path === "/api/ask") {
    const sample = samples.find((s) => words(s.segments) === words(body.segments!));
    return sample?.answers[body.lang!]?.[body.question!];
  }
  return undefined;
}
