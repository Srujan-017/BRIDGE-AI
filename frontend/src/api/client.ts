import type { ErrorCode, ErrorResponse } from "./types";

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

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, init);
  } catch (cause) {
    if (init.signal?.aborted) throw cause;
    throw new ApiError("NETWORK", "Could not reach the server.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isErrorResponse(body)) {
      const { code, message, hint, fileIndex } = body.error;
      throw new ApiError(code, message, response.status, hint, fileIndex);
    }
    throw new ApiError("NETWORK", "The server did not respond properly.", response.status);
  }
  if (body === null) {
    throw new ApiError("NETWORK", "The server sent an unreadable answer.", response.status);
  }
  return body as T;
}

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { signal });
}

export function apiPost<T>(path: string, body: FormData | object): Promise<T> {
  // The browser sets the multipart boundary itself, so only JSON needs a header
  if (body instanceof FormData) return request<T>(path, { method: "POST", body });
  return request<T>(path, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

/** The code to show a message for. Anything unexpected counts as our fault. */
export function toProblem(error: unknown): ProblemCode {
  return error instanceof ApiError ? error.code : "INTERNAL_ERROR";
}
