import type { ErrorCode, ErrorResponse } from "./types";

// Empty in development, where Vite forwards /api to the backend
const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

/** NETWORK covers anything that never produced an answer from our API. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode | "NETWORK",
    message: string,
    readonly status?: number,
    readonly hint?: string | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isErrorResponse(body: unknown): body is ErrorResponse {
  return typeof (body as ErrorResponse | null)?.error?.code === "string";
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { signal });
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw new ApiError("NETWORK", "Could not reach the server.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isErrorResponse(body)) {
      const { code, message, hint } = body.error;
      throw new ApiError(code, message, response.status, hint);
    }
    throw new ApiError("NETWORK", "The server did not respond properly.", response.status);
  }
  if (body === null) {
    throw new ApiError("NETWORK", "The server sent an unreadable answer.", response.status);
  }
  return body as T;
}
