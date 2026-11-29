import { describe, expect, it, vi } from "vitest";

import { apiGet, ApiError } from "@/api/client";

describe("api client", () => {
  it("turns the error envelope into an ApiError", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json(
        { error: { code: "FILE_TOO_LARGE", message: "Too big.", hint: "Shrink it." } },
        { status: 413 },
      ),
    );

    await expect(apiGet("/api/x")).rejects.toMatchObject({
      code: "FILE_TOO_LARGE",
      status: 413,
      hint: "Shrink it.",
    });
  });

  it("treats a non-JSON failure as a network problem", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>Bad gateway</html>", { status: 502 }));

    const error = await apiGet("/api/x").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "NETWORK", status: 502 });
  });
});
