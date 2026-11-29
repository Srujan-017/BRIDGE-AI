import { screen, within } from "@testing-library/react";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

import type { AnalyzeResponse } from "@/api/types";
import { toCalendar } from "@/features/checklist/ics";
import { useSession } from "@/store/session";

import { extraction, mockApi, renderApp } from "./helpers";

const answer: AnalyzeResponse = {
  segments: [{ id: "p1-s1", page: 1, text: "The fee is Rs. 500." }],
  analysis: {
    lang: "en",
    readingLevel: "simple",
    documentType: "Fee notice",
    summary: { text: "Pay the fee.", sources: [] },
    sections: [
      {
        id: "s1",
        heading: "Fee",
        simple: "You must pay.",
        next: "Pay at the office.",
        sources: [{ segmentId: "p1-s1", quote: null, ok: true }],
      },
    ],
    keyDetails: [],
    checklist: [
      {
        id: "c1",
        order: 1,
        action: "Pay the fee",
        details: null,
        dueDate: "2027-01-03",
        sources: [],
        verified: true,
        flags: [],
        confirmNote: null,
      },
    ],
    eligibility: [
      { id: "e1", question: "Are you a student?", sources: [] },
      { id: "e2", question: "Is your income low?", sources: [] },
    ],
    uncertainties: [],
    glossary: [],
    otherMentions: { dates: [], amounts: [] },
  },
};

async function open() {
  const posted = mockApi((path) => {
    if (path === "/api/analyze") return Response.json(answer);
    const hindi = structuredClone(answer.analysis);
    hindi.lang = "hi";
    hindi.checklist[0].action = "शुल्क भरें";
    return Response.json(hindi);
  });
  const view = renderApp("/");
  act(() => useSession.getState().load(extraction(), "paste"));
  act(() => void view.router.navigate("/review"));
  await view.user.click(await screen.findByRole("button", { name: "Looks good, explain it" }));
  await screen.findByRole("tab", { name: "Act" });
  return { ...view, posted };
}

describe("act", () => {
  it("ticks steps, shows the due date and counts eligibility without deciding", async () => {
    const { user } = await open();
    await user.click(screen.getByRole("tab", { name: "Act" }));

    expect(screen.getByText("0 of 1 steps done")).toBeInTheDocument();
    expect(screen.getByText("By 3 January 2027")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /Pay the fee/ }));
    expect(screen.getByText("1 of 1 steps done")).toBeInTheDocument();

    await user.click(screen.getAllByRole("radio", { name: "Yes" })[0]);
    await user.click(screen.getAllByRole("radio", { name: "Not sure" })[1]);

    const status = screen.getByText("You answered yes to 1 of 2.").parentElement!;
    expect(status).toHaveTextContent("Not sure: 1.");
    expect(status).toHaveTextContent("Only the issuing office can decide");
    expect(status.textContent).not.toMatch(/you are eligible/i);
  });

  it("translates once per language, keeps ticks, and switches back instantly", async () => {
    const { user, posted } = await open();
    await user.click(screen.getByRole("tab", { name: "Act" }));
    await user.click(screen.getByRole("checkbox", { name: /Pay the fee/ }));

    await user.click(screen.getByRole("button", { name: "हिंदी" }));
    expect(await screen.findByRole("checkbox", { name: /शुल्क भरें/ })).toBeChecked();
    expect(screen.getByText("3 जनवरी 2027 तक")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByRole("checkbox", { name: /Pay the fee/ })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "हिंदी" }));
    expect(screen.getByRole("checkbox", { name: /शुल्क भरें/ })).toBeInTheDocument();

    expect(posted.filter((p) => p.path === "/api/translate")).toHaveLength(1);
    expect(posted.at(-1)!.body).toMatchObject({ target: "hi" });
  });

  it("compares original, simple and next", async () => {
    const { user } = await open();

    await user.click(screen.getByRole("button", { name: "Compare with the original" }));

    for (const text of ["The fee is Rs. 500.", "You must pay.", "Pay at the office."]) {
      // within the panel: the hidden print copy repeats the words
      expect(within(screen.getByRole("tabpanel")).getByText(text)).toBeInTheDocument();
    }
  });

  it("sends who the reader is only when given", async () => {
    const posted = mockApi(() => Response.json(answer));
    const view = renderApp("/");
    act(() => useSession.getState().load(extraction(), "paste"));
    act(() => void view.router.navigate("/review"));

    await view.user.click(await screen.findByText("About you (optional)"));
    await view.user.selectOptions(screen.getByRole("combobox", { name: "I am a" }), "farmer");
    await view.user.type(screen.getByRole("textbox", { name: /Anything else/ }), "2 acres");
    await view.user.click(screen.getByRole("button", { name: "Looks good, explain it" }));
    await screen.findByRole("tab", { name: "Act" });

    expect(posted[0].body).toMatchObject({ userContext: "I am a farmer. 2 acres" });
  });
});

describe("calendar file", () => {
  const file = toCalendar(
    {
      date: "2027-01-31",
      title: "Submit, sign; send " + "अ".repeat(80),
      description: "one\ntwo",
      uid: "c1",
    },
    new Date("2026-11-29T10:00:00Z"),
  );

  it("is a valid all-day event", () => {
    expect(file.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(file).toContain("DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201\r\n");
    expect(file).toContain("DTSTAMP:20261129T100000Z");
    expect(file).toContain("DESCRIPTION:one\\ntwo");
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("escapes punctuation and keeps lines within 75 bytes", () => {
    expect(file.replaceAll("\r\n ", "")).toContain("SUMMARY:Submit\\, sign\\; send अ");
    for (const line of file.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    vi.restoreAllMocks();
  });
});
