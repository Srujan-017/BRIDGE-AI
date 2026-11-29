import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { fileInput, mockApi, renderApp } from "./helpers";

const photo = (name: string) => new File([name], name, { type: "image/jpeg" });

// The screen loads on demand, so wait for it
async function openScan() {
  const view = renderApp("/scan");
  await screen.findByRole("heading", { name: "Scan with camera" });
  return view;
}

function stubCamera(getUserMedia: () => Promise<MediaStream>) {
  vi.stubGlobal("navigator", {
    language: "en",
    userAgent: "test",
    mediaDevices: { getUserMedia },
  });
}

describe("scan", () => {
  it("collects pages, reorders, retakes and deletes them, then sends them in order", async () => {
    const posted = mockApi();
    const { user, container } = await openScan();
    const add = (name: string) => user.upload(fileInput(container), photo(name));
    const done = screen.getByRole("button", { name: "Done, continue" });
    expect(done).toBeDisabled();

    await add("first.jpg");
    await add("second.jpg");
    await add("third.jpg");
    expect(await screen.findByText("3 of 3 pages added")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Take or choose a photo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move page 1 earlier" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Move page 3 earlier" })); // 1, 3, 2
    await user.click(screen.getByRole("button", { name: "Delete page 1" })); // 3, 2
    await user.click(screen.getByRole("button", { name: "Retake page 2" }));
    expect(screen.getByText("The next photo replaces page 2")).toBeInTheDocument();
    await add("better.jpg"); // 3, better

    const pages = screen.getByRole("list", { name: "Your pages" });
    expect(within(pages).getAllByRole("img")).toHaveLength(2);
    await user.click(done);

    await screen.findByRole("heading", { name: "Check the text" });
    const sent = (posted[0].body as FormData).getAll("files") as File[];
    expect(sent.map((file) => file.name)).toEqual(["page-1.jpg", "page-2.jpg"]);
    expect(await Promise.all(sent.map((file) => file.text()))).toEqual(["third.jpg", "better.jpg"]);
  });

  it("explains what to do when camera permission is refused", async () => {
    mockApi();
    stubCamera(async () => {
      throw new DOMException("no", "NotAllowedError");
    });
    const { user } = await openScan();

    await user.click(screen.getByRole("button", { name: "Open camera" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Camera permission was not given.");
    expect(screen.getByRole("button", { name: "Take or choose a photo" })).toBeEnabled();
  });

  it("turns the camera off when you leave the screen", async () => {
    mockApi();
    const stop = vi.fn();
    stubCamera(async () => ({ getTracks: () => [{ stop }] }) as unknown as MediaStream);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const { user } = await openScan();

    await user.click(screen.getByRole("button", { name: "Open camera" }));
    expect(await screen.findByLabelText("Camera view")).toBeInTheDocument();
    expect(stop).not.toHaveBeenCalled();
    await user.click(screen.getByRole("link", { name: "Back" }));

    expect(stop).toHaveBeenCalled();
  });

  it("offers only the phone's own camera when a viewfinder is not possible", async () => {
    mockApi();
    await openScan(); // jsdom has no mediaDevices, like a page served without HTTPS

    expect(screen.queryByRole("button", { name: "Open camera" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Take or choose a photo" })).toBeEnabled();
  });
});
