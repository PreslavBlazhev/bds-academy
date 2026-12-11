"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth/current";
import { getSettings, saveSettings, HOME_SECTIONS } from "@/services/settings";
import { audit } from "@/services/audit";
import { SETTING_GROUPS } from "@/features/admin/settings-defs";
import type { FormState } from "@/lib/validation/auth";
import { db } from "@/lib/db";

export async function saveSettingsGroupAction(_p: FormState, fd: FormData): Promise<FormState> {
  const group = SETTING_GROUPS.find((g) => g.key === fd.get("_group"));
  if (!group) return { error: "Непозната група." };
  const user = await assertPermission(group.sensitive ? "settings.sensitive" : "settings.operational");
  const current = structuredClone(await getSettings(group.key)) as Record<string, unknown>;
  for (const f of group.fields) {
    const raw = fd.get(f.name);
    const value = f.type === "bool" ? raw === "on" : f.type === "number" ? Number(raw) : String(raw ?? "").trim();
    const [a, b] = f.name.split(".");
    if (b) (current[a] as Record<string, unknown>)[b] = value;
    else current[a] = value;
  }
  if (group.key === "privacy") {
    const c = current as { ga4Id: string; gtmId: string; metaPixelId: string };
    if (c.ga4Id && !/^G-[A-Z0-9]{4,20}$/.test(c.ga4Id)) return { fieldErrors: { ga4Id: "Невалиден GA4 ID." } };
    if (c.gtmId && !/^GTM-[A-Z0-9]{4,12}$/.test(c.gtmId)) return { fieldErrors: { gtmId: "Невалиден GTM ID." } };
    if (c.metaPixelId && !/^\d{6,20}$/.test(c.metaPixelId)) return { fieldErrors: { metaPixelId: "Невалиден Pixel ID." } };
  }
  try {
    await saveSettings(group.key, current);
  } catch (e) {
    if (e instanceof z.ZodError) {
      const fe: Record<string, string> = {};
      for (const i of e.issues) fe[i.path.join(".")] = i.code === "too_big" ? "Твърде дълъг текст." : "Невалидна стойност.";
      return { fieldErrors: fe, error: "Проверете маркираните полета." };
    }
    return { error: "Настройките не бяха запазени." };
  }
  await audit({ actorId: user.id, action: `settings.${group.key}`, entityType: "SiteSetting", entityId: group.key });
  revalidatePath("/", "layout");
  return { ok: true, message: "Настройките са запазени." };
}

export async function saveHomeAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertPermission("content.manage");
  const home = structuredClone(await getSettings("home"));
  for (const k of ["heroBadge", "heroTitle", "heroSubtitle", "primaryCtaLabel", "primaryCtaHref", "secondaryCtaLabel", "secondaryCtaHref", "ctaTitle", "ctaText"] as const) {
    home[k] = String(fd.get(k) ?? "").trim();
  }
  for (const k of ["primaryCtaHref", "secondaryCtaHref"] as const) {
    if (home[k] && !/^\/[a-zA-Z0-9/_?=&#-]*$/.test(home[k])) return { fieldErrors: { [k]: "Използвайте вътрешен адрес, започващ с /" } };
  }
  const order = String(fd.get("order") ?? "").split(",").filter((k): k is (typeof HOME_SECTIONS)[number] => (HOME_SECTIONS as readonly string[]).includes(k));
  const keys = [...new Set([...order, ...HOME_SECTIONS])];
  home.sections = keys.map((key) => ({ key, visible: fd.get(`visible_${key}`) === "on" }));
  try {
    await saveSettings("home", home);
  } catch {
    return { error: "Проверете дължината на текстовете." };
  }
  await audit({ actorId: user.id, action: "settings.home", entityType: "SiteSetting", entityId: "home" });
  revalidatePath("/");
  return { ok: true, message: "Началната страница е обновена." };
}

export async function saveNavAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertPermission("settings.operational");
  const hidden = fd.getAll("hidden").map(String).slice(0, 40);
  await saveSettings("nav", { hidden });
  await audit({ actorId: user.id, action: "settings.nav", entityType: "SiteSetting", entityId: "nav" });
  revalidatePath("/", "layout");
  return { ok: true, message: "Навигацията е обновена." };
}

export async function setBrandAssetAction(kind: "logo" | "heroImage", mediaId: string | null) {
  const user = await assertPermission(kind === "logo" ? "settings.operational" : "content.manage");
  let key = "";
  if (mediaId) {
    const m = await db.mediaAsset.findUnique({ where: { id: mediaId } });
    if (!m || m.kind !== "IMAGE" || m.visibility !== "PUBLIC") throw new Error("Невалидно изображение.");
    key = m.storageKey;
  }
  if (kind === "logo") await saveSettings("site", { ...(await getSettings("site")), logoKey: key });
  else await saveSettings("home", { ...(await getSettings("home")), heroImageKey: key });
  await audit({ actorId: user.id, action: `settings.${kind}`, entityType: "SiteSetting" });
  revalidatePath("/", "layout");
}
