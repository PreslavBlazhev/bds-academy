import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { renderMarkdown } from "@/lib/security/sanitize";
import { safeReturnTo } from "@/lib/security/redirect";
import { buildCsp } from "@/lib/security/headers";
import { decrypt, encrypt, hmac } from "@/lib/security/crypto";
import { generateRecoveryCodes, generateTotpSecret, totpCode, verifyTotp } from "@/lib/security/totp";
import { rateLimit } from "@/lib/security/rate-limit";
import { resolveKey } from "@/lib/storage";
import { sanitizeFilename, validateUpload } from "@/lib/storage/upload";
import { mockProvider, signMockEvent } from "@/lib/payments/providers";
import { mediaUrl } from "@/lib/media";
import { db } from "@/lib/db";
import { makeCourse, uid } from "../helpers";

describe("XSS — Markdown съдържание", () => {
  it("премахва скриптове, event handler-и и javascript: адреси", () => {
    const html = renderMarkdown('<script>alert(1)</script><img src=x onerror=alert(1)> [линк](javascript:alert(1)) <a href="https://evil.test" onclick="x()">a</a>');
    expect(html).not.toMatch(/<script|onerror=|onclick=|href="javascript:|src="javascript:/i);
    expect(html).not.toContain("<a href=\"javascript");
  });
  it("външните връзки получават noopener", () => expect(renderMarkdown("[a](https://example.org)")).toContain('rel="noopener noreferrer nofollow"'));
});

describe("Open redirect", () => {
  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "javascript:alert(1)", "\u0000/x"])("отхвърля %s", (v) => expect(safeReturnTo(v)).toBe("/dashboard"));
  it("позволява вътрешни пътища", () => expect(safeReturnTo("/checkout?x=1")).toBe("/checkout?x=1"));
});

describe("Content-Security-Policy", () => {
  it("в production: nonce, без unsafe-eval, без вграждане в рамки", () => {
    const csp = buildCsp("abc", { dev: false });
    expect(csp).toContain("'nonce-abc'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
  it("анализите се разрешават само ако са включени", () => {
    expect(buildCsp("n", { dev: false })).not.toContain("googletagmanager");
    expect(buildCsp("n", { dev: false, analytics: { ga4: true } })).toContain("googletagmanager");
  });
});

describe("Криптография и MFA", () => {
  it("AES-GCM: шифриране и откриване на промяна", () => {
    const c = encrypt("тайна");
    expect(decrypt(c)).toBe("тайна");
    expect(() => decrypt(c.slice(0, -4) + "AAAA")).toThrow();
  });
  it("TOTP код се приема само в прозореца", () => {
    const s = generateTotpSecret();
    const t = Date.now();
    expect(verifyTotp(s, totpCode(s, t), t)).toBe(true);
    expect(verifyTotp(s, totpCode(s, t - 10 * 60_000), t)).toBe(false);
    expect(new Set(generateRecoveryCodes(8)).size).toBe(8);
  });
});

describe("Ограничаване на опитите", () => {
  it("блокира след лимита", async () => {
    const id = uid();
    for (let i = 0; i < 3; i++) expect((await rateLimit("test", id, 3, 60)).ok).toBe(true);
    expect((await rateLimit("test", id, 3, 60)).ok).toBe(false);
  });
});

describe("Файлове", () => {
  it("path traversal в ключовете е невъзможен", () => {
    for (const k of ["../.env", "..\\..\\data\\academy.db", "/etc/passwd", "private/../../x", "C:\\Windows\\win.ini"]) expect(() => resolveKey(k)).toThrow();
  });
  it("проверява реалното съдържание, не само разширението", () => {
    expect(() => validateUpload("x.pdf", "application/pdf", Buffer.from("<html><script>"))).toThrow();
    expect(() => validateUpload("logo.svg", "image/svg+xml", Buffer.from("<svg onload=alert(1)>"))).toThrow();
    expect(() => validateUpload("run.exe", "application/octet-stream", Buffer.from("MZ"))).toThrow();
    expect(validateUpload("a.pdf", "application/pdf", Buffer.from("%PDF-1.7 test")).kind).toBe("DOCUMENT");
  });
  it("почиства имената на файловете", () => expect(sanitizeFilename("../../evil<>.pdf")).toBe("evil.pdf"));
  it("частните файлове нямат публичен адрес", () => {
    expect(mediaUrl("private/videos/x.webm")).toBeNull();
    expect(mediaUrl("public/images/x.png")).toBe("/files/public/images/x.png");
  });
  it("защитено видео не се отдава на анонимен посетител", async () => {
    const course = await makeCourse();
    const media = await db.mediaAsset.create({ data: { storageKey: `private/videos/${uid()}.webm`, filename: "v.webm", mimeType: "video/webm", sizeBytes: 10, visibility: "PRIVATE", kind: "VIDEO", courseId: course.id } });
    await db.lesson.update({ where: { id: course.sections[0].lessons[0].id }, data: { type: "VIDEO", videoProvider: "LOCAL", videoRef: media.id } });
    const { GET } = await import("@/app/api/media/[id]/route");
    const res = await GET(new NextRequest(`http://localhost:3000/api/media/${media.id}`), { params: Promise.resolve({ id: media.id }) });
    expect(res.status).toBe(401);
  });
});

describe("Плащания", () => {
  it("webhook с невалиден подпис се отхвърля", async () => {
    const ev = { provider: "mock", providerEventId: "e1", paymentId: "p1", providerTransactionId: "t1", outcome: "SUCCEEDED" as const, amountCents: 100, currency: "EUR" };
    const { body, signature } = signMockEvent(ev);
    expect(await mockProvider.parseWebhook(body, new Headers({ "x-mock-signature": signature }))).toMatchObject({ paymentId: "p1" });
    await expect(mockProvider.parseWebhook(body.replace("100", "1"), new Headers({ "x-mock-signature": signature }))).rejects.toThrow();
    await expect(mockProvider.parseWebhook(body, new Headers({ "x-mock-signature": hmac("other") }))).rejects.toThrow();
  });
});
