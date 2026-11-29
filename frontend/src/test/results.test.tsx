import { screen, within } from "@testing-library/react";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

import type { AnalyzeResponse } from "@/api/types";
import { useSession } from "@/store/session";

import { apiError, extraction, mockApi, renderApp } from "./helpers";

const answer: AnalyzeResponse = {
  segments: [
    { id: "p1-s1", page: 1, text: "The fee is Rs. 500." },
    { id: "p1-s2", page: 1, text: "Apply before the deadline. <img src=x onerror=alert(1)>" },
  ],
  analysis: {
    lang: "en",
    readingLevel: "simple",
    documentType: "Fee notice",
    summary: { text: "Pay <b>500</b> rupees.", sources: [] },
    sections: [
      {
        id: "s1",
        heading: "Fee",
        simple: "Pay it.",
        next: "Pay at the office.",
        sources: [{ segmentId: "p1-s1", quote: null, ok: true }],
      },
    ],
    keyDetails: [
      {
        id: "d1",
        category: "amount",
        label: "Fee",
        value: "₹500",
        normalized: "INR 500",
        sources: [{ segmentId: "p1-s1", quote: "Rs. 500", ok: true }],
        confidence: "high",
        verified: true,
        flags: [],
        note: null,
      },
      {
        id: "d2",
        category: "date",
        label: "Last date",
        value: "5 May",
        normalized: null,
        sources: [{ segmentId: "p1-s2", quote: "5 May", ok: false }],
        confidence: "low",
        verified: false,
        flags: ["QUOTE_NOT_FOUND"],
        note: null,
      },
    ],
    checklist: [
      {
        id: "c1",
        order: 1,
        action: "Pay the fee",
        details: null,
        dueDate: "2027-01-03",
        sources: [{ segmentId: "p1-s1", quote: null, ok: true }],
        verified: true,
        flags: [],
        confirmNote: "Check the date.",
      },
      {
        id: "c2",
        order: 2,
        action: "Send the form",
        details: null,
        dueDate: null,
        sources: [],
        verified: false,
        flags: ["DUE_DATE_REMOVED"],
        confirmNote: null,
      },
    ],
    eligibility: [
      { id: "e1", question: "Are you a student?", sources: [] },
      { id: "e2", question: "Is your income low?", sources: [] },
    ],
    uncertainties: [
      {
        id: "u1",
        severity: "warning",
        code: "DEADLINE_NOT_STATED",
        message: "x",
        sources: [{ segmentId: "p1-s2", quote: null, ok: true }],
      },
    ],
    glossary: [{ term: "Fee", meaning: "Money you pay." }],
    otherMentions: { dates: [], amounts: ["rs. 20"] },
  },
};

function openReview(post: () => Response) {
  const posted = mockApi(post);
  const view = renderApp("/");
  act(() => useSession.getState().load(extraction(), "paste"));
  act(() => void view.router.navigate("/review"));
  return { ...view, posted };
}

async function explain(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(await screen.findByRole("button", { name: "Looks good, explain it" }));
}

describe("explaining", () => {
  it("says the text goes to an AI, then shows the explanation as plain text", async () => {
    const { user, posted, container } = openReview(() => Response.json(answer));
    expect(await screen.findByText(/sent to Google's Gemini AI/)).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Very simple" }));
    await explain(user);

    expect(await screen.findByRole("heading", { name: "Your explanation" })).toBeInTheDocument();
    expect(posted[0]).toEqual({
      path: "/api/analyze",
      body: {
        pages: [{ number: 1, text: "Submit the form." }],
        lang: "en",
        readingLevel: "very_simple",
        userContext: null,
        maskPersonal: true,
      },
    });
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("Pay <b>500</b> rupees.")).toBeInTheDocument();
    expect(container.querySelector("b, img")).toBeNull();
    expect(screen.getByText("Money you pay.")).toBeInTheDocument();
  });

  it("flags what needs checking and highlights the cited sentence", async () => {
    const { user } = openReview(() => Response.json(answer));
    await explain(user);

    await user.click(await screen.findByRole("tab", { name: "Verify" }));

    expect(screen.getByText("Points that need your attention: 2")).toBeInTheDocument();
    expect(screen.getByText(/A deadline is mentioned, but no date is given/)).toBeInTheDocument();
    expect(screen.getByText("Found in your document")).toBeInTheDocument();
    expect(screen.getByText("Check this on the original")).toBeInTheDocument();
    expect(screen.getByText(/quoted words could not be found/)).toBeInTheDocument();
    expect(screen.getByText("rs. 20")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Page 1, line 1" })[0]);
    const drawer = screen.getByRole("dialog", { name: "Original text" });
    const marked = drawer.querySelectorAll("[aria-current]");
    expect([...marked].map((p) => p.textContent)).toEqual(["The fee is Rs. 500."]);
    await user.click(within(drawer).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says what to do when the AI is not available", async () => {
    const { user } = openReview(() => apiError("AI_UNAVAILABLE", 503));
    await explain(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("The AI service is not available.");
  });

  it("can be cancelled while it is working", async () => {
    const { user, router } = openReview(() => Response.json(answer));
    await screen.findByRole("button", { name: "Looks good, explain it" });
    let signal: AbortSignal | undefined;
    vi.stubGlobal("fetch", (_: string, init: RequestInit) => {
      signal = init.signal!;
      return new Promise(() => {});
    });

    await explain(user);
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(signal?.aborted).toBe(true);
    expect(router.state.location.pathname).toBe("/review");
    expect(screen.getByRole("button", { name: "Looks good, explain it" })).toBeEnabled();
  });

  it("forgets the explanation once the text is changed", async () => {
    const { user } = openReview(() => Response.json(answer));
    await explain(user);
    await user.click(await screen.findByRole("link", { name: "Back to the text" }));

    await user.type(screen.getByRole("textbox", { name: "Text of page 1" }), " Today.");

    expect(useSession.getState().explanation).toBeNull();
  });
});
