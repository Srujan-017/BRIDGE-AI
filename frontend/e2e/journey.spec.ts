/** The whole journey with a stand-in API, checking accessibility on every screen. */
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const segments = [
  { id: "p1-s1", page: 1, text: "The fee is Rs. 500." },
  { id: "p1-s2", page: 1, text: "Last date: 03/01/2027." },
];
const source = [{ segmentId: "p1-s1", quote: "The fee is Rs. 500.", ok: true }];
const analysis = {
  lang: "en",
  readingLevel: "simple",
  documentType: "Fee notice",
  summary: { text: "Pay the fee before the last date.", sources: source },
  sections: [{ id: "s1", heading: "Fee", simple: "Pay Rs. 500.", next: "Pay.", sources: source }],
  keyDetails: [
    {
      id: "d1",
      category: "amount",
      label: "Fee",
      value: "Rs. 500",
      normalized: "INR 500",
      sources: source,
      confidence: "high",
      verified: true,
      flags: [],
      note: null,
    },
  ],
  checklist: [
    {
      id: "c1",
      order: 1,
      action: "Pay the fee",
      details: null,
      dueDate: "2027-01-03",
      sources: source,
      verified: true,
      flags: [],
      confirmNote: null,
    },
  ],
  eligibility: [{ id: "e1", question: "Are you a student?", sources: source }],
  uncertainties: [
    { id: "u1", severity: "warning", code: null, message: "Check the date.", sources: source },
  ],
  glossary: [{ term: "Fee", meaning: "Money you pay." }],
  otherMentions: { dates: [], amounts: [] },
};
const answer = {
  text: "The fee is Rs. 500. [p1-s1]",
  lang: "en",
  foundInDocument: true,
  sources: source,
  verified: true,
};

async function fakeApi(page: Page) {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const ndjson = (event: object) =>
      route.fulfill({
        contentType: "application/x-ndjson",
        body: JSON.stringify(event) + "\n",
      });
    if (path === "/api/health") {
      return route.fulfill({
        json: {
          status: "ok",
          version: "0.1.0",
          ocrLanguages: ["eng"],
          modelConfigured: true,
          limits: {
            maxUploadMb: 10,
            maxRequestMb: 40,
            maxFiles: 10,
            maxPages: 15,
            maxChars: 60000,
          },
        },
      });
    }
    if (path === "/api/extract/text") {
      return route.fulfill({
        json: {
          sourceType: "text",
          detectedLanguage: "en",
          warnings: [],
          pages: [
            {
              number: 1,
              method: "text_layer",
              text: "The fee is Rs. 500.\nLast date: 03/01/2027.",
              confidence: null,
              uncertainWords: [{ start: 0, end: 3, confidence: 40 }],
              warnings: [],
              preview: null,
            },
          ],
        },
      });
    }
    if (path === "/api/analyze") return route.fulfill({ json: { segments, analysis } });
    if (path === "/api/ask") return ndjson({ type: "answer", answer });
    return route.fulfill({ status: 404, json: {} });
  });
}

/** No serious or critical accessibility problems, and nothing spilling sideways. */
async function check(page: Page, screen: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const serious = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(serious, screen).toEqual([]);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${screen} scrolls sideways`).toBeLessThanOrEqual(0);
}

let violations: string[] = [];

test.beforeEach(async ({ page }) => {
  violations = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
  });
  page.on("pageerror", (error) => violations.push(error.message));
  await fakeApi(page);
  await page.goto("/");
  await page.getByRole("button", { name: "English", exact: true }).click();
});

test.afterEach(() => {
  expect(violations.join(" | "), "errors or blocked content").toBe("");
});

test("paste, explain, check, act, ask and save", async ({ page }) => {
  await check(page, "home");
  await page.getByRole("link", { name: /Paste text/ }).click();
  await page.getByRole("textbox").fill("The fee is Rs. 500.");
  await check(page, "paste");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Check the text" })).toBeVisible();
  await check(page, "review");
  await page.getByRole("button", { name: "Looks good, explain it" }).click();

  await expect(page.getByRole("heading", { name: "Your explanation" })).toBeVisible();
  await check(page, "understand");
  await page.getByRole("tab", { name: "Verify" }).click();
  await check(page, "verify");
  await page.getByRole("button", { name: "Page 1, line 1" }).first().click();
  await check(page, "original text drawer");
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Act" }).click();
  await page.getByRole("checkbox", { name: /Pay the fee/ }).check();
  await check(page, "act");

  await page.getByRole("button", { name: "Ask your document" }).click();
  await page.getByRole("button", { name: "Is there any fee?" }).click();
  await expect(page.getByRole("dialog").getByText("The fee is Rs. 500.")).toBeVisible();
  await check(page, "ask");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await check(page, "save consent");
  await page.getByRole("button", { name: "Yes, save" }).click();
  await page.getByRole("link", { name: "See saved explanations" }).click();
  await expect(page.getByRole("button", { name: /^Fee notice/ })).toBeVisible();
  await check(page, "saved");
});

test("other screens, in high contrast and large text too", async ({ page }) => {
  for (const [link, heading] of [
    [/Upload a file/, "Upload a file"],
    [/Scan with camera/, "Scan with camera"],
  ] as const) {
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await check(page, heading);
    await page.goto("/");
  }
  await page.getByRole("link", { name: "Privacy" }).click();
  await check(page, "privacy");
  await page.getByRole("link", { name: "Settings" }).first().click();
  await check(page, "settings");

  await page.getByRole("checkbox", { name: "High contrast" }).check();
  await page.getByRole("combobox", { name: "Text size" }).selectOption("1.3");
  await check(page, "settings in high contrast with large text");
  await page.locator("header a").click();
  await check(page, "home in high contrast with large text");
});

test("Kannada and Hindi screens, even at 320 pixels wide", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 }); // like 200% zoom
  for (const [button, lang] of [
    ["ಕನ್ನಡ", "kn"],
    ["हिंदी", "hi"],
  ]) {
    await page.goto("/");
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await check(page, `${lang} home`);
    for (const path of ["upload", "scan", "paste", "settings", "privacy", "saved"]) {
      await page.goto(`/${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await check(page, `${lang} ${path}`);
    }
  }
});

test("the keyboard alone gets a document explained", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no keyboard to test with");
  const press = async (name: string | RegExp) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      const label = await page.evaluate(() => document.activeElement?.textContent ?? "");
      if (typeof name === "string" ? label.trim() === name : name.test(label)) {
        return page.keyboard.press("Enter");
      }
    }
    throw new Error(`could not reach ${name} with the keyboard`);
  };

  await press(/Paste text/);
  await page.getByRole("textbox").waitFor();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.type("The fee is Rs. 500.");
  await press("Continue");
  await expect(page.getByRole("heading", { name: "Check the text" })).toBeVisible();
  await press("Looks good, explain it");
  await expect(page.getByRole("heading", { name: "Your explanation" })).toBeVisible();
  await page.getByRole("tab", { name: "Understand" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Verify" })).toHaveAttribute("aria-selected", "true");
});
