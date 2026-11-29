import { screen, waitFor } from "@testing-library/react";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

import { apiUpload } from "@/api/client";
import type { ExtractedPage } from "@/api/types";
import { shiftWords } from "@/features/review/words";
import { useSession } from "@/store/session";

import { extraction, fileInput, mockApi, renderApp } from "./helpers";

const word = (start: number, end: number) => ({ start, end, confidence: 30 });

const scanned: ExtractedPage = {
  ...extraction().pages[0],
  method: "ocr",
  text: "Pay Rs. 500 today",
  uncertainWords: [word(4, 7), word(12, 17)],
  warnings: [{ code: "BLURRY", message: "x" }],
  preview: "data:image/jpeg;base64,AAAA",
};

function openReview() {
  mockApi(() => Response.json(extraction({ pages: [{ ...extraction().pages[0], text: "Clear" }] })));
  const view = renderApp("/");
  act(() => useSession.getState().load(extraction({ pages: [scanned] }), "scan", "hi"));
  act(() => void view.router.navigate("/review"));
  return view;
}

describe("review of a scanned page", () => {
  it("shows the picture, the warning and the words to check, one after another", async () => {
    const { user } = openReview();
    const box = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: "Text of page 1" });

    expect(screen.getByRole("img", { name: "Picture of page 1" })).toBeInTheDocument();
    expect(screen.getByText(/The picture is blurry/)).toBeInTheDocument();
    expect(screen.getByText("Underlined words to check: 2")).toBeInTheDocument();
    expect([...document.querySelectorAll("mark")].map((m) => m.textContent)).toEqual([
      "Rs.",
      "today",
    ]);

    const next = screen.getByRole("button", { name: "Next word to check" });
    const selected = () => box.value.slice(box.selectionStart, box.selectionEnd);
    await user.click(next);
    expect(selected()).toBe("Rs.");
    await user.click(next);
    expect(selected()).toBe("today");
    await user.keyboard("now"); // fixing the selected word removes its mark
    expect(box).toHaveValue("Pay Rs. 500 now");
    expect(screen.getByText("Underlined words to check: 1")).toBeInTheDocument();
  });

  it("replaces just that page when it is retaken, in the chosen language", async () => {
    const { user, container } = openReview();
    await screen.findByRole("button", { name: "Retake this page" });
    const spy = vi.spyOn(window, "fetch");

    await user.upload(fileInput(container), new File(["x"], "again.jpg", { type: "image/jpeg" }));

    await waitFor(() => expect(screen.getByRole("textbox", { name: "Text of page 1" })).toHaveValue("Clear"));
    expect(screen.queryByText(/The picture is blurry/)).not.toBeInTheDocument();
    expect((spy.mock.calls[0][1]!.body as FormData).get("docLanguage")).toBe("hi");
  });
});

describe("keeping marks in place while editing", () => {
  const text = "Pay Rs. 500 today";
  const marked = (after: string) =>
    shiftWords(text, after, [word(4, 7), word(12, 17)]).map((w) => after.slice(w.start, w.end));

  it.each([
    ["Pay Rs. 500 today", ["Rs.", "today"]],
    ["Please pay Rs. 500 today", ["Rs.", "today"]],
    ["Pay Rs. 500 today please", ["Rs.", "today"]],
    ["Pay Rs. 900 today", ["Rs.", "today"]],
    ["Pay Rs.. 500 today", ["today"]],
    ["Pay Rs. 500 todays", ["Rs."]],
    ["", []],
  ])("after %j marks %j", (after, expected) => {
    expect(marked(after)).toEqual(expected);
  });
});

describe("streamed reading", () => {
  const stream = (...chunks: string[]) =>
    new Response(
      new ReadableStream({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
          controller.close();
        },
      }),
      { headers: { "content-type": "application/x-ndjson" } },
    );

  it("reports progress, even when lines arrive in pieces", async () => {
    vi.stubGlobal("fetch", async () =>
      stream(
        '{"type":"progress","stage":"ocr","page":1,"tot',
        'al":2}\n{"type":"result","result":{"ok":true}}\n',
      ),
    );
    const progress = vi.fn();

    await expect(apiUpload("/api/extract", new FormData(), progress)).resolves.toEqual({ ok: true });
    expect(progress).toHaveBeenCalledWith({ type: "progress", stage: "ocr", page: 1, total: 2 });
  });

  it.each([
    ['{"type":"error","error":{"code":"TEXT_TOO_LONG","message":"m"}}\n', "TEXT_TOO_LONG"],
    ['{"type":"progress","stage":"ocr","page":1,"total":2}\n', "NETWORK"],
  ])("fails properly on %s", async (body, code) => {
    vi.stubGlobal("fetch", async () => stream(body));

    await expect(apiUpload("/api/extract", new FormData())).rejects.toMatchObject({ code });
  });
});
