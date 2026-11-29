/**
 * Screenshots for the pitch deck and docs, using demo mode (recorded real replies).
 * Run:  SCREENSHOTS=1 npx playwright test screenshots --project=phone
 */
import { expect, type Page, test } from "@playwright/test";

test.skip(!process.env.SCREENSHOTS, "only when asked for");

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `../docs/screenshots/${name}.png` });

test("the demo journey", async ({ page }) => {
  // No server: demo mode must not need one
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/?demo=1");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await shot(page, "1-home");

  await page.getByRole("button", { name: /Scholarship notice/ }).click();
  await expect(page.getByRole("heading", { name: "Check the text" })).toBeVisible();
  await shot(page, "2-review");

  await page.getByRole("button", { name: "Looks good, explain it" }).click();
  await expect(page.getByRole("heading", { name: "Your explanation" })).toBeVisible();
  await shot(page, "3-understand");
  await page.getByRole("tab", { name: "Verify" }).click();
  await shot(page, "4-verify");
  await page.getByRole("tab", { name: "Act" }).click();
  await shot(page, "5-act");

  await page.getByRole("button", { name: "ಕನ್ನಡ", exact: true }).click();
  await expect(page.locator('[role="tabpanel"]')).toContainText("ಹೆಜ್ಜೆ");
  await shot(page, "6-act-kannada");

  await page.getByRole("button", { name: "ನಿಮ್ಮ ದಾಖಲೆಯನ್ನು ಕೇಳಿ" }).click();
  await page.getByRole("button", { name: "ಕೊನೆಯ ದಿನಾಂಕ ಯಾವುದು?" }).click();
  await expect(page.getByRole("dialog")).toContainText("2027");
  await shot(page, "7-ask-kannada");
});
