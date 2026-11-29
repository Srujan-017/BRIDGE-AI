import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { mockApi, renderApp } from "./helpers";

describe("app shell", () => {
  it("offers the three ways to add a document and shows the service status", async () => {
    mockApi();
    renderApp();

    for (const name of [/Upload a file/, /Scan with camera/, /Paste text/]) {
      expect(screen.getByRole("link", { name })).toBeInTheDocument();
    }
    expect(await screen.findByText("Service is ready")).toBeInTheDocument();
    expect(screen.getByText("Text scanning ready: English, Hindi, Kannada")).toBeInTheDocument();
  });

  it("says so when the service cannot be reached", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    renderApp();

    expect(await screen.findByText("Cannot reach the service")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("switches the whole interface and the page language", async () => {
    mockApi();
    const { user } = renderApp();

    await user.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ಮುಂದಿನ ಹೆಜ್ಜೆ ಇಡಿ");
    expect(document.documentElement.lang).toBe("kn");
    expect(screen.getByRole("button", { name: "ಕನ್ನಡ" })).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("bridgeai.preferences")).toContain('"lang":"kn"');
  });

  it("shows where you are on the way from document to action", async () => {
    mockApi();
    const { user } = renderApp();
    expect(screen.queryByRole("navigation", { name: "Progress" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /Paste text/ }));

    const progress = screen.getByRole("navigation", { name: "Progress" });
    const current = progress.querySelector("[aria-current]");
    expect(current).toHaveTextContent("Add document");
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it.each(["en", "kn", "hi"] as const)("%s screens have no unfilled placeholders", async (lang) => {
    for (const path of ["/", "/upload", "/scan", "/paste"]) {
      mockApi();
      const view = renderApp(path, lang);
      await screen.findByRole("heading", { level: 1 });

      expect(view.container.textContent, path).not.toContain("{{");
      view.unmount();
    }
  });

  it("states the upload limits", async () => {
    mockApi();
    renderApp("/upload");

    expect(await screen.findByText(/Up to 10 MB each, 3 files and 15 pages/)).toBeInTheDocument();
  });

  it("has a page for unknown addresses", () => {
    mockApi();
    renderApp("/nowhere");

    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});
