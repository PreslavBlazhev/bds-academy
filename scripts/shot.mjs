// Локален визуален преглед (само за разработка).
// node scripts/shot.mjs <path[,path2,...]> [name] [width] [height] [--full] [--as=owner|student|purchased]
// При няколко пътя името се образува от пътя. Сесията се пази в .local-review/ (gitignored) и се преизползва.
import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const [pArg = "/", name = "page", w = "1440", h = "900"] = args.filter((a) => !a.startsWith("--"));
const paths = pArg.split(",");
const base = process.env.SHOT_BASE ?? "http://localhost:3000";
const as = flags.find((f) => f.startsWith("--as="))?.slice(5);
const sessionFile = as ? `.local-review/session-${as}.json` : null;

await mkdir(".local-review/screenshots", { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
await ctx.addCookies([{ name: "bds_consent", value: encodeURIComponent(JSON.stringify({ analytics: false, marketing: false, v: 1 })), url: base }]);
const page = await ctx.newPage();
let errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(e.message));

if (as) {
  let ok = false;
  try {
    await ctx.addCookies(JSON.parse(await readFile(sessionFile, "utf8")));
    const r = await page.goto(base + "/dashboard", { waitUntil: "domcontentloaded" });
    ok = !!r && !new URL(page.url()).pathname.startsWith("/login");
  } catch {}
  if (!ok) {
    // Чете локалния файл с достъп (паролата не се отпечатва никъде)
    const line = readFileSync("LOCAL_ACCESS.txt", "utf8").split(/\r?\n/).find((l) => l.includes(as + "@example.test"));
    const m = line && /(\S+@example\.test)\s+парола:\s+(\S+)/.exec(line);
    if (!m) throw new Error("Няма акаунт " + as);
    await page.goto(base + "/login", { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', m[1]);
    await page.fill('input[name="password"]', m[2]);
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 }), page.click('button[type="submit"]')]);
    await writeFile(sessionFile, JSON.stringify((await ctx.cookies()).filter((c) => c.name.includes("bds_session"))));
  }
}

for (const p of paths) {
  errors = [];
  const res = await page.goto(base + p, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const n = paths.length > 1 ? (name === "page" ? "" : name + "-") + (p.replace(/^\/|\?.*$/g, "").replace(/[\/\[\]]+/g, "_") || "home") : name;
  const file = `.local-review/screenshots/${n}-${w}.png`;
  await page.screenshot({ path: file, fullPage: flags.includes("--full") });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  console.log(JSON.stringify({ path: p, status: res?.status(), file, overflow, errors: errors.slice(0, 5) }));
}
await browser.close();
