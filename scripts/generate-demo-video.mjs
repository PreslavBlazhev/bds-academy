// Генерира оригинално беззвучно демо видео (WebM, 1280x720, ~32 сек) чрез canvas + MediaRecorder в Chromium.
// Използва се само за проверка на видео плейъра. Изпълнение: node scripts/generate-demo-video.mjs
import { chromium } from "@playwright/test";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const OUT = path.resolve("assets/demo/demo-lesson.webm");
const DURATION = 32;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<canvas id="c" width="1280" height="720"></canvas>`);
const b64 = await page.evaluate(async (duration) => {
  const c = document.getElementById("c");
  const ctx = c.getContext("2d");
  const stream = c.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9", videoBitsPerSecond: 600_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const steps = ["1. Цел на урока", "2. Пример от практиката", "3. Задача за упражнение"];
  const start = performance.now();
  rec.start(1000);
  await new Promise((resolve) => {
    function frame() {
      const t = (performance.now() - start) / 1000;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = "#EFF6FF";
      ctx.fillRect(0, 0, 1280, 120);
      ctx.fillStyle = "#2563EB";
      ctx.beginPath(); ctx.roundRect(64, 36, 48, 48, 12); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 28px Segoe UI, Arial"; ctx.fillText("B", 78, 70);
      ctx.fillStyle = "#0F172A"; ctx.font = "bold 30px Segoe UI, Arial"; ctx.fillText("BDS Academy", 128, 70);
      ctx.fillStyle = "#B45309"; ctx.font = "bold 22px Segoe UI, Arial"; ctx.fillText("DEMO ВИДЕОУРОК", 1000, 70);
      ctx.fillStyle = "#0F172A"; ctx.font = "bold 54px Segoe UI, Arial";
      ctx.fillText("Демонстрационен урок", 64, 230);
      ctx.fillStyle = "#64748B"; ctx.font = "26px Segoe UI, Arial";
      ctx.fillText("Беззвучен клип за проверка на видео плейъра", 64, 280);
      steps.forEach((s, i) => {
        const appear = 4 + i * 7;
        const a = Math.max(0, Math.min(1, (t - appear) / 0.8));
        ctx.globalAlpha = a;
        ctx.fillStyle = i <= Math.floor((t - 4) / 7) ? "#2563EB" : "#CBD5E1";
        ctx.beginPath(); ctx.arc(84, 372 + i * 70, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#0F172A"; ctx.font = "30px Segoe UI, Arial";
        ctx.fillText(s, 112, 382 + i * 70 + (1 - a) * 12);
        ctx.globalAlpha = 1;
      });
      // визуализация: растящи колони
      const bars = [0.35, 0.5, 0.62, 0.8, 0.95];
      bars.forEach((h, i) => {
        const grow = Math.max(0, Math.min(1, (t - 2 - i * 0.6) / 3));
        const bh = 260 * h * grow;
        ctx.fillStyle = ["#BFDBFE", "#93C5FD", "#60A5FA", "#3B82F6", "#2563EB"][i];
        ctx.beginPath(); ctx.roundRect(780 + i * 84, 600 - bh, 60, bh, 8); ctx.fill();
      });
      // прогрес и време
      const p = Math.min(1, t / duration);
      ctx.fillStyle = "#E2E8F0"; ctx.fillRect(64, 660, 1152, 8);
      ctx.fillStyle = "#2563EB"; ctx.fillRect(64, 660, 1152 * p, 8);
      ctx.fillStyle = "#64748B"; ctx.font = "22px Segoe UI, Arial";
      const sec = Math.floor(t);
      ctx.fillText(`0:${String(sec).padStart(2, "0")} / 0:${duration}`, 64, 700);
      if (t < duration) requestAnimationFrame(frame);
      else resolve();
    }
    frame();
  });
  rec.stop();
  await new Promise((r) => (rec.onstop = r));
  const blob = new Blob(chunks, { type: "video/webm" });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}, DURATION);
await browser.close();
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, Buffer.from(b64, "base64"));
console.log(`✓ ${OUT} (${Math.round(Buffer.from(b64, "base64").length / 1024)} KB)`);
