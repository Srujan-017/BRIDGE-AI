import type {
  Answer,
  ErrorCode,
  ErrorResponse,
  ProgressEvent,
  StreamEvent,
} from "./types";

import { usePreferences } from "@/store/preferences";

// Empty in development, where Vite forwards /api to the backend
const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

/** NETWORK covers anything that never produced an answer from our API. */
export type ProblemCode = ErrorCode | "NETWORK";

export class ApiError extends Error {
  constructor(
    readonly code: ProblemCode,
    message: string,
    readonly status?: number,
    readonly hint?: string | null,
    readonly fileIndex?: number | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isErrorResponse(body: unknown): body is ErrorResponse {
  return typeof (body as ErrorResponse | null)?.error?.code === "string";
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE_URL}${path}`, init);
  } catch (cause) {
    if (init.signal?.aborted) throw cause;
    throw new ApiError("NETWORK", "Could not reach the server.");
  }
}

function fromErrorBody(error: ErrorResponse["error"], status?: number): ApiError {
  const { code, message, hint, fileIndex } = error;
  return new ApiError(code, message, status, hint, fileIndex);
}

async function readJson<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isErrorResponse(body)) throw fromErrorBody(body.error, response.status);
    throw new ApiError("NETWORK", "The server did not respond properly.", response.status);
  }
  if (body === null) {
    throw new ApiError("NETWORK", "The server sent an unreadable answer.", response.status);
  }
  return body as T;
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  return readJson<T>(await send(path, init));
}

const STREAM_TYPE = "application/x-ndjson";
const isStream = (response: Response) =>
  response.ok && !!response.headers.get("content-type")?.startsWith(STREAM_TYPE);

/** Read one JSON event per line until `handle` returns the final value. */
async function readStream<T>(
  response: Response,
  handle: (event: StreamEvent) => T | undefined,
  signal?: AbortSignal,
): Promise<T> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split("\n");
      pending = lines.pop()!;
      for (const line of lines) {
        const event = JSON.parse(line) as StreamEvent;
        if (event.type === "error") throw fromErrorBody(event.error);
        const result = handle(event);
        if (result !== undefined) return result;
      }
      if (done) break;
    }
  } catch (error) {
    if (error instanceof ApiError || signal?.aborted) throw error;
  }
  throw new ApiError("NETWORK", "The connection was lost while reading.");
}

/** In demo mode the samples are answered from a recording; everything else goes live. */
async function recorded<T>(path: string, body: object): Promise<T | undefined> {
  if (!usePreferences.getState().demoMode) return undefined;
  const demo = await import("@/features/demo/demo");
  return demo.recordedReply(path, body) as T | undefined;
}

/** Upload files, reporting each progress line while the server reads the pages. */
export async function apiUpload<T>(
  path: string,
  form: FormData,
  onProgress?: (progress: ProgressEvent) => void,
): Promise<T> {
  const response = await send(path, {
    method: "POST",
    body: form,
    headers: { Accept: STREAM_TYPE },
  });
  // Errors found before reading starts arrive as ordinary JSON
  if (!isStream(response)) return readJson<T>(response);
  return readStream<T>(response, (event) => {
    if (event.type === "progress") onProgress?.(event);
    if (event.type === "result") return event.result as T;
    return undefined;
  });
}

/** Ask about the document, receiving the answer's words as they are written. */
export async function apiAsk(
  body: object,
  onToken: (text: string) => void,
  signal?: AbortSignal,
): Promise<Answer> {
  const demo = await recorded<Answer>("/api/ask", body);
  if (demo) {
    onToken(demo.text);
    return demo;
  }
  const response = await send("/api/ask", {
    method: "POST",
    signal,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
  if (!isStream(response)) return readJson<Answer>(response);
  return readStream<Answer>(
    response,
    (event) => {
      if (event.type === "token") onToken(event.text);
      return event.type === "answer" ? event.answer : undefined;
    },
    signal,
  );
}

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { signal });
}

export async function apiPost<T>(
  path: string,
  body: FormData | object,
  signal?: AbortSignal,
): Promise<T> {
  // The browser sets the multipart boundary itself, so only JSON needs a header
  if (body instanceof FormData) return request<T>(path, { method: "POST", body, signal });
  const demo = await recorded<T>(path, body);
  if (demo !== undefined) return demo;
  return request<T>(path, {
    method: "POST",
    signal,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

/** The code to show a message for. Anything unexpected counts as our fault. */
export function toProblem(error: unknown): ProblemCode {
  return error instanceof ApiError ? error.code : "INTERNAL_ERROR";
}
