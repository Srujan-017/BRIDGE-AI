import { screen, waitFor } from "@testing-library/react";
import { act } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import { db, type SavedDocument } from "@/features/saved/db";
import { deleteExpired } from "@/features/settings/data";
import { resources } from "@/i18n";
import { usePreferences } from "@/store/preferences";

import { mockApi, renderApp } from "./helpers";

const saved = (id: string, savedAt: number) => ({ id, savedAt }) as SavedDocument;

beforeEach(async () => {
  await db.documents.clear();
  act(() => usePreferences.getState().restoreDefaults());
});

describe("settings", () => {
  it("applies text size and contrast to the page and remembers them", async () => {
    mockApi();
    const { user } = renderApp("/settings");

    await user.selectOptions(await screen.findByRole("combobox", { name: "Text size" }), "1.3");
    await user.click(screen.getByRole("checkbox", { name: "High contrast" }));

    expect(parseFloat(document.documentElement.style.fontSize)).toBeCloseTo(146.25);
    expect(document.documentElement).toHaveClass("contrast");
    expect(localStorage.getItem("bridgeai.preferences")).toContain('"textScale":1.3');
  });

  it("hides personal numbers unless turned off", async () => {
    mockApi();
    const { user } = renderApp("/settings");
    const box = await screen.findByRole("checkbox", { name: /Hide personal numbers/ });
    expect(box).toBeChecked();

    await user.click(box);

    expect(usePreferences.getState().maskPersonal).toBe(false);
  });

  it("deletes everything only after confirming", async () => {
    mockApi();
    await db.documents.add(saved("a", Date.now()));
    const { user } = renderApp("/settings");
    await user.click(await screen.findByRole("checkbox", { name: "High contrast" }));

    await user.click(screen.getByRole("button", { name: "Delete all my data on this device" }));
    expect(await db.documents.count()).toBe(1);
    await user.click(screen.getByRole("button", { name: "Yes, delete everything" }));

    expect(await screen.findByText("Everything on this device was deleted.")).toBeInTheDocument();
    await waitFor(async () => expect(await db.documents.count()).toBe(0));
    expect(usePreferences.getState().highContrast).toBe(false);
  });

  it("expires old explanations only when asked to", async () => {
    const now = Date.now();
    await db.documents.bulkAdd([saved("old", now - 31 * 86_400_000), saved("new", now)]);

    await deleteExpired(0, now);
    expect(await db.documents.count()).toBe(2);
    await deleteExpired(30, now);

    expect((await db.documents.toArray()).map((d) => d.id)).toEqual(["new"]);
  });

  it("ignores stored settings of the wrong kind", async () => {
    localStorage.setItem(
      "bridgeai.preferences",
      JSON.stringify({ state: { textScale: "huge", lang: "xx", keepDays: 30 }, version: 0 }),
    );

    await usePreferences.persist.rehydrate();

    const prefs = usePreferences.getState();
    expect([prefs.textScale, prefs.keepDays, ["en", "kn", "hi"].includes(prefs.lang)]).toEqual([
      1,
      30,
      true,
    ]);
  });
});

describe("privacy page", () => {
  it.each(["en", "kn", "hi"] as const)("says in %s what goes to Google", async (lang) => {
    mockApi();
    renderApp("/privacy", lang);

    const title = resources[lang].translation.privacy.title;
    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(document.body.textContent).toContain("Gemini");
  });
});

describe("what the app renders", () => {
  it("never turns text into HTML", () => {
    const sources = import.meta.glob("../**/*.tsx", { query: "?raw", import: "default", eager: true });

    for (const [file, code] of Object.entries(sources)) {
      if (file.includes(".test.")) continue;
      expect(code, file).not.toMatch(/dangerouslySetInnerHTML|innerHTML/);
    }
  });
});
