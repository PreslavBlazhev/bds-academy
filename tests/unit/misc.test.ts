import { describe, expect, it } from "vitest";
import { sofiaLocalToUtc, utcToSofiaLocal } from "@/lib/datetime";
import { caseVariants } from "@/lib/search";
import { formatMoney, plural, slugify } from "@/lib/format";
import { sanitizeUtm } from "@/lib/analytics/utm";
import { faqItems, textToField, fieldToText, SECTION_TYPES } from "@/features/funnels/sections";
import { can, canAssignRole } from "@/lib/permissions";

describe("часови зони", () => {
  it("зимно и лятно време в София", () => {
    expect(sofiaLocalToUtc("2026-12-24T18:30")?.toISOString()).toBe("2026-12-24T16:30:00.000Z");
    expect(sofiaLocalToUtc("2026-07-01T10:00")?.toISOString()).toBe("2026-07-01T07:00:00.000Z");
    expect(utcToSofiaLocal(new Date("2026-12-24T16:30:00Z"))).toBe("2026-12-24T18:30");
    expect(sofiaLocalToUtc("невалидно")).toBeNull();
  });
});

describe("форматиране", () => {
  it("евро с два знака", () => expect(formatMoney(4900).replace(/\s/g, " ")).toMatch(/^49,00\s?€$/));
  it("множествено число", () => {
    expect(plural(1, "урок", "урока")).toBe("1 урок");
    expect(plural(4, "урок", "урока")).toBe("4 урока");
  });
  it("транслитерация за адреси", () => expect(slugify("Дигитален маркетинг 2026")).toBe("digitalen-marketing-2026"));
});

describe("търсене на кирилица", () => {
  it("варианти с главни и малки букви", () => {
    expect(caseVariants("маркетинг")).toContain("Маркетинг");
    expect(caseVariants("МАРКЕТИНГ")).toContain("маркетинг");
    expect(caseVariants("  ")).toEqual([]);
  });
});

describe("UTM", () => {
  it("пази само позволените ключове и ограничава дължината", () => {
    const u = sanitizeUtm({ utm_source: "facebook", utm_campaign: "x".repeat(500), evil: "<script>" });
    expect(u?.utm_source).toBe("facebook");
    expect((u as Record<string, string>).evil).toBeUndefined();
    expect((u?.utm_campaign ?? "").length).toBeLessThanOrEqual(200);
  });
});

describe("секции на фунии", () => {
  it("въпроси и отговори — текст ↔ данни", () => {
    const f = SECTION_TYPES.find((s) => s.type === "FAQ")!.fields[0];
    const data = textToField(f, "Въпрос 1\nОтговор 1\n\nВъпрос 2\nОтговор 2\nвтори ред");
    expect(faqItems(data)).toHaveLength(2);
    expect(fieldToText(f, { items: data })).toContain("втори ред");
  });
});

describe("права", () => {
  it("курсистът няма достъп до админа", () => {
    expect(can("STUDENT", "admin.access")).toBe(false);
    expect(can("OWNER", "admin.access")).toBe(true);
  });
  it("само собственик назначава собственик/администратор", () => {
    expect(canAssignRole("ADMIN", "OWNER", "STUDENT")).toBe(false);
    expect(canAssignRole("ADMIN", "STUDENT", "OWNER")).toBe(false);
    expect(canAssignRole("OWNER", "ADMIN", "STUDENT")).toBe(true);
    expect(canAssignRole("EDITOR", "INSTRUCTOR", "STUDENT")).toBe(false);
  });
});
