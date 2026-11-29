import "@/i18n";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { routes } from "@/routes";
import { usePreferences } from "@/store/preferences";

function renderApp(path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function stubHealth(response: () => Promise<Response>) {
  const fetchMock = vi.fn(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const healthy = async () =>
  Response.json({
    status: "ok",
    version: "0.1.0",
    ocrLanguages: ["eng", "hin", "kan"],
    modelConfigured: false,
  });

beforeEach(() => act(() => usePreferences.getState().setLang("en")));

describe("app shell", () => {
  it("shows that the service is ready, with scanning languages", async () => {
    const fetchMock = stubHealth(healthy);
    renderApp();

    expect(await screen.findByText("Service is ready")).toBeInTheDocument();
    expect(screen.getByText("Text scanning ready: English, Hindi, Kannada")).toBeInTheDocument();
    expect(screen.getByText("AI model is not set up yet")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/health", expect.anything());
  });

  it("says so when the service cannot be reached", async () => {
    stubHealth(async () => {
      throw new TypeError("Failed to fetch");
    });
    renderApp();

    expect(await screen.findByText("Cannot reach the service")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("switches the whole interface and the page language", async () => {
    stubHealth(healthy);
    renderApp();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ಮುಂದಿನ ಹೆಜ್ಜೆ ಇಡಿ");
    expect(document.documentElement.lang).toBe("kn");
    expect(screen.getByRole("button", { name: "ಕನ್ನಡ" })).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("bridgeai.preferences")).toContain('"lang":"kn"');
  });

  it("has a page for unknown addresses", () => {
    stubHealth(healthy);
    renderApp("/nowhere");

    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});
