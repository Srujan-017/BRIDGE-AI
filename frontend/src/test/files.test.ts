import { describe, expect, it, vi } from "vitest";

import { fileProblem, selectionProblem } from "@/features/capture/fileRules";
import { MAX_IMAGE_SIDE, prepareImage } from "@/features/capture/prepareImage";
import { resources } from "@/i18n";

import openapi from "../../openapi.json";
import { HEALTH } from "./helpers";

const limits = HEALTH.limits;
const sized = (name: string, bytes: number, type = "") =>
  new File([new Uint8Array(bytes)], name, { type });

describe("file rules", () => {
  it.each([
    [sized("a.PDF", 10), null],
    [sized("photo", 10, "image/heic"), null],
    [sized("a.exe", 10), "UNSUPPORTED_TYPE"],
    [sized("a.pdf", 0), "CORRUPT_FILE"],
    [sized("a.pdf", 10 * 1024 * 1024 + 1), "FILE_TOO_LARGE"],
  ])("checks %o", (file, problem) => {
    expect(fileProblem(file, limits)).toBe(problem);
  });

  it("checks the whole selection", () => {
    const nine = () => sized("a.pdf", 9 * 1024 * 1024);

    expect(selectionProblem([nine(), nine(), nine()], limits)).toBeNull();
    expect(selectionProblem([nine(), nine(), nine()], { ...limits, maxRequestMb: 20 })).toBe(
      "FILE_TOO_LARGE",
    );
    expect(selectionProblem(Array.from({ length: 4 }, nine), limits)).toBe("TOO_MANY_FILES");
  });
});

describe("photo preparation", () => {
  function stubCanvas(width: number, height: number) {
    const canvases: HTMLCanvasElement[] = [];
    vi.stubGlobal("createImageBitmap", async () => ({ width, height, close: () => {} }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillRect: () => {},
      drawImage: () => {},
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
      this: HTMLCanvasElement,
      done,
    ) {
      canvases.push(this);
      done(new Blob(["jpeg"], { type: "image/jpeg" }));
    });
    return canvases;
  }

  it("shrinks large photos and saves them as JPEG", async () => {
    const canvases = stubCanvas(4000, 3000);

    const result = await prepareImage(sized("IMG_1.PNG", 10, "image/png"));

    expect([canvases[0].width, canvases[0].height]).toEqual([MAX_IMAGE_SIDE, 1500]);
    expect(result.name).toBe("IMG_1.jpg");
    expect(result.type).toBe("image/jpeg");
  });

  it("never enlarges a small photo", async () => {
    const canvases = stubCanvas(800, 600);

    await prepareImage(sized("a.jpg", 10, "image/jpeg"));

    expect([canvases[0].width, canvases[0].height]).toEqual([800, 600]);
  });

  it("leaves documents, and pictures the browser cannot open, as they are", async () => {
    vi.stubGlobal("createImageBitmap", async () => {
      throw new Error("cannot decode");
    });
    const document = sized("a.pdf", 10, "application/pdf");
    const heic = sized("a.heic", 10, "image/heic");

    expect(await prepareImage(document)).toBe(document);
    expect(await prepareImage(heic)).toBe(heic);
  });
});

describe("error messages", () => {
  const codes = [...openapi.components.schemas.ErrorCode.enum, "NETWORK"];

  it.each(["en", "kn", "hi"] as const)("%s has a message and next step for every code", (lang) => {
    const errors = resources[lang].translation.errors as Record<string, unknown>;
    for (const code of codes) {
      expect(errors[code], code).toEqual({ title: expect.any(String), next: expect.any(String) });
    }
  });
});
