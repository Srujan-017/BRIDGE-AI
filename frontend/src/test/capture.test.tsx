import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SAMPLES } from "@/features/capture/samples";
import { useSession } from "@/store/session";

import { apiError, extraction, fileInput, mockApi, renderApp } from "./helpers";

const pdf = (name = "notice.pdf") => new File(["%PDF-1.7"], name, { type: "application/pdf" });

describe("paste", () => {
  it("sends the text, opens review, keeps edits and can start again", async () => {
    const posted = mockApi();
    const { user } = renderApp("/paste");
    const button = screen.getByRole("button", { name: "Continue" });
    expect(button).toBeDisabled();

    await user.type(screen.getByRole("textbox"), "Submit the form.");
    expect(screen.getByText("16 of 60,000 characters")).toBeInTheDocument();
    await user.click(button);

    expect(await screen.findByRole("heading", { name: "Check the text" })).toBeInTheDocument();
    expect(posted).toEqual([{ path: "/api/extract/text", body: { text: "Submit the form." } }]);

    const page = screen.getByRole("textbox", { name: "Text of page 1" });
    expect(page).toHaveValue("Submit the form.");
    expect(page).toHaveAttribute("lang", "en");
    await user.type(page, " Today.");
    expect(useSession.getState().result?.pages[0].text).toBe("Submit the form. Today.");
    expect(screen.getByRole("button", { name: "Looks good, explain it" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Start again" }));
    expect(screen.getByRole("link", { name: /Paste text/ })).toBeInTheDocument();
    expect(useSession.getState().result).toBeNull();
  });

  it("stops text that is too long before sending it", async () => {
    const posted = mockApi();
    renderApp("/paste");

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "a".repeat(60_001) } });

    expect(screen.getByRole("alert")).toHaveTextContent("The text is too long.");
    expect(screen.getByRole("alert")).toHaveTextContent("under 60,000 characters");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(posted).toHaveLength(0);
  });

  it("explains a server error in the user's language, with a next step", async () => {
    mockApi(() => apiError("RATE_LIMITED", 429));
    const { user } = renderApp("/paste", "hi");

    await user.type(screen.getByRole("textbox"), "x");
    await user.click(screen.getByRole("button", { name: "आगे बढ़ें" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("थोड़े समय में बहुत बार कोशिश की गई।");
    expect(alert).toHaveTextContent("एक मिनट रुककर फिर कोशिश करें।");
  });
});

describe("samples", () => {
  it("opens a sample in review, clearly labelled and in its own language", async () => {
    const kannada = SAMPLES.find((sample) => sample.lang === "kn")!;
    const posted = mockApi(() =>
      Response.json(
        extraction({
          detectedLanguage: "kn",
          pages: [{ ...extraction().pages[0], text: kannada.text }],
        }),
      ),
    );
    const { user } = renderApp();

    await user.click(screen.getByRole("button", { name: /Crop insurance circular/ }));

    expect(await screen.findByText("Illustrative sample, not a real document.")).toBeInTheDocument();
    expect(screen.getByText("Document language: Kannada")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Text of page 1" })).toHaveAttribute("lang", "kn");
    expect(posted[0].body).toEqual({ text: kannada.text });
  });

  it("has at least one sample in each language, each marked as not real", () => {
    expect(new Set(SAMPLES.map((sample) => sample.lang))).toEqual(new Set(["en", "kn", "hi"]));
    for (const sample of SAMPLES) {
      expect(sample.text).toMatch(/Not a real document|ನಿಜವಾದ ದಾಖಲೆಯಲ್ಲ|असली दस्तावेज़ नहीं/);
    }
  });
});

describe("upload", () => {
  it("flags a file it cannot take and will not send it", async () => {
    const posted = mockApi();
    const { user, container } = renderApp("/upload");

    await user.upload(fileInput(container), new File(["x"], "setup.exe"));

    const list = await screen.findByRole("list", { name: "Chosen files" });
    expect(within(list).getByText("This type of file cannot be read.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Remove setup.exe" }));
    expect(screen.queryByRole("list", { name: "Chosen files" })).not.toBeInTheDocument();
    expect(posted).toHaveLength(0);
  });

  it("limits how many files are chosen", async () => {
    mockApi();
    const { user, container } = renderApp("/upload");
    await screen.findByText(/3 files and 15 pages/); // the limits come from the server

    await user.upload(fileInput(container), [pdf("a.pdf"), pdf("b.pdf"), pdf("c.pdf"), pdf("d.pdf")]);

    expect(await screen.findByRole("alert")).toHaveTextContent("Send up to 3 files at a time.");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  it("sends files together and shows each page's warnings", async () => {
    const posted = mockApi(() =>
      Response.json(
        extraction({
          sourceType: "pdf_text",
          detectedLanguage: "other",
          pages: [
            {
              ...extraction().pages[0],
              text: "",
              warnings: [{ code: "NO_TEXT", message: "server words" }],
            },
          ],
        }),
      ),
    );
    const { user, container } = renderApp("/upload");

    await user.upload(fileInput(container), [pdf("a.pdf"), pdf("b.pdf")]);
    const send = screen.getByRole("button", { name: "Continue" });
    await waitFor(() => expect(send).toBeEnabled());
    await user.click(send);

    expect(await screen.findByText(/No text was found on this page/)).toBeInTheDocument();
    expect(posted[0].path).toBe("/api/extract");
    const sent = (posted[0].body as FormData).getAll("files") as File[];
    expect(sent.map((file) => file.name)).toEqual(["a.pdf", "b.pdf"]);
    expect(screen.getByRole("textbox", { name: "Text of page 1" })).toHaveValue("");
  });

  it("names the file the server rejected", async () => {
    mockApi(() => apiError("ENCRYPTED_PDF", 400, 1));
    const { user, container } = renderApp("/upload");

    await user.upload(fileInput(container), [pdf("open.pdf"), pdf("locked.pdf")]);
    const send = screen.getByRole("button", { name: "Continue" });
    await waitFor(() => expect(send).toBeEnabled());
    await user.click(send);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This PDF is locked with a password.");
    expect(alert).toHaveTextContent("File: locked.pdf");
  });
});

describe("review", () => {
  it("goes home when there is no document, for example after a reload", () => {
    mockApi();
    const { router } = renderApp("/review");

    expect(router.state.location.pathname).toBe("/");
  });
});
