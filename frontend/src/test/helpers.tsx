import "@/i18n";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";

import type { ExtractionResult, HealthResponse, Lang } from "@/api/types";
import { routes } from "@/routes";
import { usePreferences } from "@/store/preferences";

export const HEALTH: HealthResponse = {
  status: "ok",
  version: "0.1.0",
  ocrLanguages: ["eng", "hin", "kan"],
  modelConfigured: false,
  limits: { maxUploadMb: 10, maxRequestMb: 40, maxFiles: 3, maxPages: 15, maxChars: 60_000 },
};

export function extraction(overrides: Partial<ExtractionResult> = {}): ExtractionResult {
  return {
    sourceType: "text",
    detectedLanguage: "en",
    pages: [
      {
        number: 1,
        method: "text_layer",
        text: "Submit the form.",
        confidence: null,
        uncertainWords: [],
        warnings: [],
        preview: null,
      },
    ],
    warnings: [],
    ...overrides,
  };
}

export function apiError(code: string, status: number, fileIndex: number | null = null) {
  return Response.json({ error: { code, message: code, hint: null, fileIndex } }, { status });
}

/** A fake server. Records the body of every POST by its path. */
export function mockApi(post: (path: string) => Response = () => Response.json(extraction())) {
  const posted: { path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (init?.method !== "POST") return Response.json(HEALTH);
    const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    posted.push({ path, body });
    return post(path);
  });
  return posted;
}

export function renderApp(path = "/", lang: Lang = "en") {
  act(() => usePreferences.getState().setLang(lang));
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  // applyAccept: false lets tests hand over files the picker would normally filter out
  return { ...view, router, user: userEvent.setup({ applyAccept: false }) };
}

export function fileInput(container: HTMLElement): HTMLInputElement {
  return container.querySelector<HTMLInputElement>('input[type="file"]')!;
}
