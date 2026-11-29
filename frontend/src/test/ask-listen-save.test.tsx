import { screen, waitFor, within } from "@testing-library/react";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AnalyzeResponse, Answer } from "@/api/types";
import { withoutMarkers } from "@/features/ask/ChatSheet";
import { db } from "@/features/saved/db";
import { toSentences, useSpeech } from "@/features/voice/speech";
import { useSession } from "@/store/session";

import { extraction, mockApi, renderApp } from "./helpers";

const explanation: AnalyzeResponse = {
  segments: [{ id: "p1-s1", page: 1, text: "The fee is Rs. 500." }],
  analysis: {
    lang: "en",
    readingLevel: "simple",
    documentType: "Fee notice",
    summary: { text: "Pay the fee. Keep the receipt.", sources: [] },
    sections: [],
    keyDetails: [],
    checklist: [],
    eligibility: [],
    uncertainties: [],
    glossary: [],
    otherMentions: { dates: [], amounts: [] },
  },
};

const found: Answer = {
  text: "The fee is Rs. 500. [p1-s1]",
  lang: "en",
  foundInDocument: true,
  sources: [{ segmentId: "p1-s1", quote: null, ok: true }],
  verified: true,
};

function stream(...events: object[]) {
  return new Response(events.map((e) => JSON.stringify(e) + "\n").join(""), {
    headers: { "content-type": "application/x-ndjson" },
  });
}

function openResults() {
  const view = renderApp("/");
  const pages = [{ ...extraction().pages[0], preview: "data:image/jpeg;base64,AAAA" }];
  act(() => {
    useSession.getState().load(extraction({ pages }), "upload");
    useSession.getState().setExplanation(explanation);
  });
  act(() => void view.router.navigate("/results"));
  return view;
}

beforeEach(async () => {
  await db.documents.clear();
});

describe("asking", () => {
  it("shows the answer without markers, with its source", async () => {
    const posted = mockApi(() =>
      stream({ type: "token", text: "The fee is " }, { type: "answer", answer: found }),
    );
    const { user } = openResults();

    await user.click(await screen.findByRole("button", { name: "Ask your document" }));
    await user.click(await screen.findByRole("button", { name: "Is there any fee?" }));

    const chat = screen.getByRole("dialog", { name: "Ask your document" });
    expect(await within(chat).findByText("The fee is Rs. 500.")).toBeInTheDocument();
    expect(within(chat).getByRole("button", { name: "Page 1, line 1" })).toBeInTheDocument();
    expect(posted[0].body).toMatchObject({ question: "Is there any fee?", lang: "en", history: [] });

    await user.type(within(chat).getByRole("textbox"), "When?");
    await user.click(within(chat).getByRole("button", { name: "Send" }));
    expect(posted[1].body).toMatchObject({
      history: [{ question: "Is there any fee?", answer: found.text }],
    });
  });

  it("says when the document does not contain the answer, and warns when unchecked", async () => {
    let answer: Answer = { ...found, text: "", foundInDocument: false, sources: [] };
    mockApi(() => stream({ type: "answer", answer }));
    const { user } = openResults();
    await user.click(await screen.findByRole("button", { name: "Ask your document" }));
    const box = await screen.findByRole("textbox", { name: "Type your question" });

    await user.type(box, "Weather?{enter}");
    expect(await screen.findByText(/The document doesn't say/)).toBeInTheDocument();

    answer = { ...found, verified: false };
    await user.type(box, "Fee?{enter}");
    expect(await screen.findByText(/could not be fully matched/)).toBeInTheDocument();
  });

  it("hides citation markers, including broken or half-written ones", () => {
    expect(withoutMarkers("A. [p1-s1] B. [p1-s2, p1-s3] C. [p1-p12] D. [p1")).toBe("A. B. C. D.");
  });
});

describe("speaking a question", () => {
  it("starts the microphone only from its own button, never from Enter", async () => {
    const start = vi.fn();
    vi.stubGlobal(
      "SpeechRecognition",
      class {
        start = start;
        abort() {}
      },
    );
    const posted = mockApi(() => stream({ type: "answer", answer: found }));
    const { user } = openResults();
    await user.click(await screen.findByRole("button", { name: "Ask your document" }));
    const box = await screen.findByRole("textbox", { name: "Type your question" });

    await user.type(box, "Fee?{enter}");
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(start).not.toHaveBeenCalled();

    await user.type(box, "When?");
    await user.click(screen.getByRole("button", { name: "Speak your question" }));
    expect(start).toHaveBeenCalledOnce();
    expect(posted).toHaveLength(1);
    vi.unstubAllGlobals();
  });
});

describe("read aloud", () => {
  const spoken: { text: string; lang: string; onend: () => void }[] = [];

  function stubSpeech(voices: { lang: string }[]) {
    spoken.length = 0;
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        lang = "";
        constructor(readonly text: string) {}
      },
    );
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => voices,
      speak: (u: (typeof spoken)[number]) => spoken.push(u),
      cancel: () => {},
    });
  }

  it("splits into sentences, including the danda", () => {
    expect(toSentences(["One. Two!", "पहला। दूसरा।"])).toEqual(["One.", "Two!", "पहला।", "दूसरा।"]);
  });

  it("reads one sentence at a time and can pause and stop", async () => {
    stubSpeech([{ lang: "en-IN" }]);
    mockApi();
    const { user } = openResults();

    await user.click(await screen.findByRole("button", { name: "Listen" }));
    expect(spoken.map((u) => [u.text, u.lang])).toEqual([["Pay the fee.", "en-IN"]]);

    act(() => spoken[0].onend());
    expect(spoken[1].text).toBe("Keep the receipt.");

    await user.click(screen.getByRole("button", { name: "Pause" }));
    act(() => spoken[1].onend()); // a stopped utterance must not move on
    expect(spoken).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(spoken[2].text).toBe("Keep the receipt.");

    await user.click(screen.getByRole("button", { name: "Stop" }));
    expect(useSpeech.getState().id).toBeNull();
  });

  it("says what to do when the device has no voice for the language", async () => {
    stubSpeech([{ lang: "fr-FR" }]);
    mockApi();
    openResults();

    expect(await screen.findByText(/no English voice/)).toBeInTheDocument();
  });
});

describe("saving", () => {
  it("asks first, keeps no pictures unless ticked, and opens again", async () => {
    mockApi();
    const { user, router } = openResults();

    await user.click(await screen.findByRole("button", { name: "Save" }));
    expect(screen.getByRole("dialog", { name: "Save on this device?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await db.documents.count()).toBe(0);

    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.click(screen.getByRole("button", { name: "Yes, save" }));
    expect(await screen.findByText("Saved on this device.")).toBeInTheDocument();
    const [stored] = await db.documents.toArray();
    expect(stored.result.pages[0].preview).toBeNull();

    act(() => useSession.getState().reset()); // as after closing the app
    act(() => void router.navigate("/saved"));
    await user.click(await screen.findByRole("button", { name: /^Fee notice/ }));

    expect(await screen.findByRole("heading", { name: "Your explanation" })).toBeInTheDocument();
    expect(useSession.getState().savedId).toBe(stored.id);
  });

  it("deletes everything only after confirming", async () => {
    mockApi();
    const { user } = openResults();
    await user.click(await screen.findByRole("button", { name: "Save" }));
    await user.click(screen.getByRole("checkbox", { name: "Also keep the page pictures" }));
    await user.click(screen.getByRole("button", { name: "Yes, save" }));
    await screen.findByText("Saved on this device.");
    expect((await db.documents.toArray())[0].result.pages[0].preview).toContain("data:image");

    await user.click(screen.getByRole("link", { name: "See saved explanations" }));
    await user.click(await screen.findByRole("button", { name: "Delete all" }));
    expect(await db.documents.count()).toBe(1);
    await user.click(screen.getByRole("button", { name: "Yes, delete all" }));

    expect(await screen.findByText("Nothing is saved yet.")).toBeInTheDocument();
    await waitFor(() => expect(useSession.getState().savedId).toBeNull());
  });
});

describe("report a problem", () => {
  it("sends a rating, the step and the language, and no document", async () => {
    const posted = mockApi(() => new Response(null, { status: 204 }));
    const { user } = openResults();

    await user.click(await screen.findByRole("button", { name: "Report a problem" }));
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "2" }));
    await user.type(screen.getByRole("textbox", { name: /What went wrong/ }), "Too slow");
    await user.click(send);

    expect(await screen.findByText(/Your report was saved/)).toBeInTheDocument();
    expect(posted).toEqual([
      {
        path: "/api/feedback",
        body: { rating: 2, comment: "Too slow", step: "results", lang: "en" },
      },
    ]);
  });
});
