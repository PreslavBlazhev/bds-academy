import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { consent, login } from "./helpers";

const PUBLIC = ["/", "/courses", "/courses/demo-kak-da-privlichame-poveche-klienti", "/login", "/register", "/contact", "/faq", "/pricing", "/certificates/verify", "/lp/demo-poveche-klienti", "/cart"];

test.beforeEach(async ({ page }) => consent(page));

for (const path of PUBLIC) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} — ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  });
}

test("axe: табло на курсиста и урок", async ({ page }) => {
  await login(page, "purchased");
  for (const path of ["/dashboard", "/learn/demo-kak-da-privlichame-poveche-klienti/otkade-idvat-klientite"]) {
    await page.goto(path);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${path} ${v.id} ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  }
});

test("axe: администрация", async ({ page }) => {
  await login(page, "owner");
  for (const path of ["/admin", "/admin/courses", "/admin/users"]) {
    await page.goto(path);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${path} ${v.id} ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  }
});

test("клавиатура: skip link и видим фокус", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  await expect(focused).toHaveText(/съдържанието/i);
});
