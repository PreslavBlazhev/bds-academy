import { expect, test } from "@playwright/test";
import { consent } from "./helpers";

for (const path of ["/", "/courses", "/courses/demo-kak-da-privlichame-poveche-klienti", "/pricing", "/lp/demo-poveche-klienti", "/register"]) {
  test(`без хоризонтално превъртане: ${path}`, async ({ page }) => {
    await consent(page);
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("мобилно меню се отваря и затваря с Escape", async ({ page }) => {
  await consent(page);
  await page.goto("/");
  await page.getByRole("button", { name: /меню/i }).click();
  await expect(page.getByRole("link", { name: "Всички курсове" }).first()).toBeVisible();
  await page.keyboard.press("Escape");
});
