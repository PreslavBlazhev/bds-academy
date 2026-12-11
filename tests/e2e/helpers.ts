import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

const base = `http://localhost:${process.env.E2E_PORT ?? "3100"}`;

/** Записва избор „само необходими бисквитки“, за да не пречи банерът. */
export async function consent(page: Page) {
  await page.context().addCookies([{ name: "bds_consent", value: encodeURIComponent(JSON.stringify({ analytics: false, marketing: false, v: 1 })), url: base }]);
}

/** Паролите на изолираните E2E акаунти (генерирани от seed в .test-data/e2e/ACCESS.txt). */
export function account(who: "owner" | "student" | "purchased") {
  const line = readFileSync(".test-data/e2e/ACCESS.txt", "utf8").split(/\r?\n/).find((l) => l.includes(`${who}@example.test`));
  const m = line && /(\S+@example\.test)\s+парола:\s+(\S+)/.exec(line);
  if (!m) throw new Error(`Няма E2E акаунт ${who}`);
  return { email: m[1], password: m[2] };
}

export async function login(page: Page, who: "owner" | "student" | "purchased") {
  const a = account(who);
  await page.goto("/login");
  const main = page.getByRole("main");
  await main.getByLabel("Имейл").fill(a.email);
  await main.getByLabel("Парола", { exact: true }).fill(a.password);
  await main.getByRole("button", { name: "Вход", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}
