import { expect, test } from "@playwright/test";
import { consent, login } from "./helpers";

const COURSE = "/courses/demo-kak-da-privlichame-poveche-klienti";

test.beforeEach(async ({ page }) => consent(page));

test("посетител: начало → каталог → курс → безплатен урок", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/courses");
  await expect(page.getByRole("heading", { name: /Как да привличаме повече клиенти/ })).toBeVisible();
  await page.goto(COURSE);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Как да привличаме");
  await expect(page.getByText("49,00 €").first()).toBeVisible();
  await page.goto(`/learn/demo-kak-da-privlichame-poveche-klienti/otkade-idvat-klientite`);
  await expect(page.getByRole("heading", { name: "Откъде идват клиентите" })).toBeVisible();
});

test("заключен урок не показва съдържание без покупка", async ({ page }) => {
  await page.goto(`/learn/demo-kak-da-privlichame-poveche-klienti/kade-se-gubyat-zapitvaniyata`);
  await expect(page.getByText(/заключен|Купете|Вход/i).first()).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
});

test("нов курсист: регистрация → количка → тестово плащане → достъп → урок", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.test`;
  await page.goto("/register");
  const form = page.getByRole("main").locator("form");
  await form.locator("input[name=firstName]").fill("Тест");
  await form.locator("input[name=lastName]").fill("Курсист");
  await form.locator("input[name=email]").fill(email);
  await form.locator("input[name=password]").fill("Тестова-Парола-2026");
  await form.locator("input[name=confirmPassword]").fill("Тестова-Парола-2026");
  await form.locator("input[name=acceptTerms]").check();
  await page.getByRole("button", { name: "Създай профил" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/register"));

  await page.goto(COURSE);
  await page.getByRole("button", { name: "Купи курса" }).first().click();
  await page.waitForURL(/\/checkout/);
  await page.locator("input[name=acceptTerms]").check();
  await page.getByRole("button", { name: /Плати/ }).click();
  await page.waitForURL(/\/checkout\/mock\//);
  await page.getByRole("button", { name: "Успешно плащане", exact: true }).click();
  await page.waitForURL(/\/checkout\/success/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/dashboard/courses");
  await expect(page.getByText(/Как да привличаме повече клиенти/).first()).toBeVisible();
  await page.goto(`/learn/demo-kak-da-privlichame-poveche-klienti/kade-se-gubyat-zapitvaniyata`);
  await expect(page.getByRole("heading", { name: "Къде се губят запитванията" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Маркирай като завършен/ })).toBeVisible();
});

test("курсист няма достъп до администрацията", async ({ page }) => {
  await login(page, "student");
  const res = await page.goto("/admin");
  expect(page.url()).not.toMatch(/\/admin$/);
  expect(res?.status()).toBeLessThan(500);
});

test("собственик: табло и редактор на курс", async ({ page }) => {
  await login(page, "owner");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: /Табло/ })).toBeVisible();
  await page.goto("/admin/courses");
  await expect(page.getByText(/Как да привличаме повече клиенти/).first()).toBeVisible();
  await page.goto("/admin/users");
  await expect(page.getByText("student@example.test")).toBeVisible();
});

test("проверка на несъществуващ сертификат", async ({ page }) => {
  await page.goto("/certificates/verify");
  await page.getByLabel("Код на сертификата").fill("BDS-ZZZZ-ZZZZ");
  await page.getByRole("button", { name: "Провери" }).click();
  await expect(page.getByText("Не намерихме сертификат с този код")).toBeVisible();
});

test("от демо фунията: Запиши се → регистрация → тестово плащане → платен урок", async ({ page }) => {
  const email = `e2e-lp-${Date.now()}@example.test`;
  await page.goto("/lp/demo-poveche-klienti");
  // Основният бутон доминира над второстепенната връзка към описанието
  await page.getByRole("main").getByRole("link", { name: "Запиши се" }).first().click();
  await page.waitForURL(/\/register|\/login/);
  if (page.url().includes("/login")) await page.getByRole("main").getByRole("link", { name: /Регистрация|Създайте профил/ }).first().click();
  await page.waitForURL(/\/register/);
  const form = page.getByRole("main").locator("form");
  await form.locator("input[name=firstName]").fill("Фуния");
  await form.locator("input[name=lastName]").fill("Курсист");
  await form.locator("input[name=email]").fill(email);
  await form.locator("input[name=password]").fill("Тестова-Парола-2026");
  await form.locator("input[name=confirmPassword]").fill("Тестова-Парола-2026");
  await form.locator("input[name=acceptTerms]").check();
  await page.getByRole("button", { name: "Създай профил" }).click();
  await page.waitForURL(/\/checkout/);
  await page.locator("input[name=acceptTerms]").check();
  await page.getByRole("button", { name: /Плати/ }).click();
  await page.waitForURL(/\/checkout\/mock\//);
  await page.getByRole("button", { name: "Успешно плащане", exact: true }).click();
  await page.waitForURL(/\/checkout\/success/);
  await page.goto(`/learn/demo-kak-da-privlichame-poveche-klienti/kade-se-gubyat-zapitvaniyata`);
  await expect(page.getByRole("heading", { name: "Къде се губят запитванията" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Маркирай като завършен/ })).toBeVisible();
});
