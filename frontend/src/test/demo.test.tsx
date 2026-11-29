import { screen } from "@testing-library/react";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AnalyzeResponse } from "@/api/types";
import { SAMPLES } from "@/features/capture/samples";
import data from "@/features/demo/data.json";
import { recordedReply } from "@/features/demo/demo";
import { resources } from "@/i18n";
import { usePreferences } from "@/store/preferences";

import { mockApi, renderApp } from "./helpers";

beforeEach(() => act(() => usePreferences.getState().restoreDefaults()));

describe("the recording", () => {
  it("matches the samples in the app, in every language, with the suggested questions", () => {
    for (const sample of SAMPLES) {
      const saved = (data.samples as Record<string, { text: string }>)[sample.id];
      expect(saved?.text, sample.id).toBe(sample.text);
      for (const lang of ["en", "kn", "hi"] as const) {
        const analyze = { pages: [{ text: sample.text }], lang, readingLevel: "simple" };
        expect(recordedReply("/api/analyze", analyze), `${sample.id} ${lang}`).toMatchObject({
          analysis: { lang },
        });
        const { segments } = recordedReply("/api/analyze", analyze) as AnalyzeResponse;
        for (const question of Object.values(resources[lang].translation.ask.suggest)) {
          expect(recordedReply("/api/ask", { segments, lang, question }), question).toBeDefined();
        }
      }
    }
  });

  it("answers nothing else", () => {
    expect(recordedReply("/api/extract/text", { text: "my own document" })).toBeUndefined();
    const changed = { pages: [{ text: SAMPLES[0].text + " x" }], lang: "en" as const };
    expect(recordedReply("/api/analyze", { ...changed, readingLevel: "simple" })).toBeUndefined();
  });
});

describe("demo mode", () => {
  it("runs a sample without any server, and says it is a recording", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("no server");
    });
    act(() => usePreferences.getState().set({ demoMode: true }));
    const { user } = renderApp();
    expect(screen.getByText(/replies recorded earlier/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Scholarship notice/ }));
    await user.click(await screen.findByRole("button", { name: "Looks good, explain it" }));

    expect(await screen.findByRole("heading", { name: "Your explanation" })).toBeInTheDocument();
    expect(screen.getByText(/replies recorded earlier/)).toBeInTheDocument();
  });

  it("is off unless turned on", async () => {
    const posted = mockApi();
    const { user } = renderApp();

    await user.click(screen.getByRole("button", { name: /Scholarship notice/ }));
    await screen.findByRole("heading", { name: "Check the text" });

    expect(posted).toHaveLength(1);
    expect(screen.queryByText(/replies recorded earlier/)).not.toBeInTheDocument();
  });
});
