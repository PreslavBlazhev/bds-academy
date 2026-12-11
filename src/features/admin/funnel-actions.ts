"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/current";
import { audit } from "@/services/audit";
import { sectionDef, textToField } from "@/features/funnels/sections";
import { sofiaLocalToUtc } from "@/lib/datetime";
import type { FormState } from "@/lib/validation/auth";

const id = z.string().min(5).max(40);
const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function guard() {
  return assertPermission("marketing.manage");
}

export async function createFunnelAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await guard();
  const name = String(fd.get("name") ?? "").trim().slice(0, 120);
  const slug = String(fd.get("slug") ?? "").trim().toLowerCase().slice(0, 80);
  const courseId = String(fd.get("courseId") ?? "") || null;
  if (name.length < 3) return { fieldErrors: { name: "Въведете име." } };
  if (!slugRe.test(slug)) return { fieldErrors: { slug: "Само малки латински букви, цифри и тирета." } };
  if (await db.landingPage.findUnique({ where: { slug } })) return { fieldErrors: { slug: "Адресът е зает." } };
  const lp = await db.landingPage.create({
    data: {
      name, slug, kind: fd.get("kind") === "OFFER" ? "OFFER" : "LP", headline: name, courseId,
      sections: { create: ["BENEFITS", "CURRICULUM", "INCLUDES", "FAQ", "PRICING", "CTA"].map((type, i) => ({ type, title: sectionDef(type)!.label, data: "{}", sortOrder: i })) },
    },
  });
  await audit({ actorId: user.id, action: "funnel.create", entityType: "LandingPage", entityId: lp.id, summary: name });
  redirect(`/admin/funnels/${lp.id}`);
}

export async function saveFunnelMetaAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await guard();
  const lpId = id.parse(fd.get("id"));
  const s = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const slug = s("slug", 80).toLowerCase();
  if (!slugRe.test(slug)) return { fieldErrors: { slug: "Само малки латински букви, цифри и тирета." } };
  const clash = await db.landingPage.findFirst({ where: { slug, id: { not: lpId } } });
  if (clash) return { fieldErrors: { slug: "Адресът е зает." } };
  if (s("headline", 160).length < 3) return { fieldErrors: { headline: "Въведете заглавие." } };
  const date = (k: string) => { const v = s(k, 20); return v ? sofiaLocalToUtc(v) : null; };
  const startsAt = date("startsAt"), endsAt = date("endsAt");
  if (startsAt && endsAt && endsAt <= startsAt) return { fieldErrors: { endsAt: "Краят трябва да е след началото." } };
  const rel = (k: string) => s(k, 40) || null;
  await db.landingPage.update({
    where: { id: lpId },
    data: {
      name: s("name", 120), slug, kind: fd.get("kind") === "OFFER" ? "OFFER" : "LP", headline: s("headline", 160), subheadline: s("subheadline", 300) || null,
      body: s("body", 4000) || null, courseId: rel("courseId"), couponId: rel("couponId"), campaignId: rel("campaignId"), startsAt, endsAt,
      seoTitle: s("seoTitle", 80) || null, seoDescription: s("seoDescription", 200) || null,
    },
  });
  await audit({ actorId: user.id, action: "funnel.update", entityType: "LandingPage", entityId: lpId });
  revalidatePath(`/admin/funnels/${lpId}`);
  return { ok: true, message: "Запазено. Публикувайте, за да видят посетителите промените." };
}

export async function saveSectionAction(_p: FormState, fd: FormData): Promise<FormState> {
  await guard();
  const secId = id.parse(fd.get("sectionId"));
  const sec = await db.landingPageSection.findUniqueOrThrow({ where: { id: secId } });
  const def = sectionDef(sec.type);
  if (!def) return { error: "Непознат тип секция." };
  const data: Record<string, unknown> = {};
  for (const f of def.fields) data[f.name] = textToField(f, String(fd.get(f.name) ?? ""));
  await db.landingPageSection.update({ where: { id: secId }, data: { title: String(fd.get("title") ?? "").trim().slice(0, 160) || null, data: JSON.stringify(data) } });
  revalidatePath(`/admin/funnels/${sec.landingPageId}`);
  return { ok: true, message: "Секцията е запазена." };
}

export async function sectionOpAction(fd: FormData) {
  await guard();
  const op = z.enum(["add", "up", "down", "toggle", "delete"]).parse(fd.get("op"));
  if (op === "add") {
    const lpId = id.parse(fd.get("landingPageId"));
    const def = sectionDef(String(fd.get("type")));
    if (!def) return;
    const max = await db.landingPageSection.aggregate({ where: { landingPageId: lpId }, _max: { sortOrder: true } });
    await db.landingPageSection.create({ data: { landingPageId: lpId, type: def.type, title: def.label, data: "{}", sortOrder: (max._max.sortOrder ?? -1) + 1 } });
    revalidatePath(`/admin/funnels/${lpId}`);
    return;
  }
  const sec = await db.landingPageSection.findUniqueOrThrow({ where: { id: id.parse(fd.get("sectionId")) } });
  if (op === "delete") await db.landingPageSection.delete({ where: { id: sec.id } });
  else if (op === "toggle") await db.landingPageSection.update({ where: { id: sec.id }, data: { isHidden: !sec.isHidden } });
  else {
    const all = await db.landingPageSection.findMany({ where: { landingPageId: sec.landingPageId }, orderBy: { sortOrder: "asc" } });
    const i = all.findIndex((s) => s.id === sec.id);
    const j = op === "up" ? i - 1 : i + 1;
    if (j >= 0 && j < all.length) {
      [all[i], all[j]] = [all[j], all[i]];
      await db.$transaction(all.map((s, k) => db.landingPageSection.update({ where: { id: s.id }, data: { sortOrder: k } })));
    }
  }
  revalidatePath(`/admin/funnels/${sec.landingPageId}`);
}

/** Публикуване = снимка на текущото съдържание. Посетителите виждат само публикуваната версия. */
export async function publishFunnelAction(fd: FormData) {
  const user = await guard();
  const lpId = id.parse(fd.get("id"));
  const op = z.enum(["publish", "unpublish", "archive", "duplicate"]).parse(fd.get("op"));
  const lp = await db.landingPage.findUniqueOrThrow({ where: { id: lpId }, include: { sections: { orderBy: { sortOrder: "asc" } }, course: true } });
  if (op === "publish") {
    if (lp.courseId && lp.course?.status !== "PUBLISHED") redirect(`/admin/funnels/${lpId}?error=${encodeURIComponent("Свързаният курс не е публикуван.")}`);
    const snapshot = { headline: lp.headline, subheadline: lp.subheadline, body: lp.body, sections: lp.sections.map(({ id: sid, type, title, data, isHidden, sortOrder }) => ({ id: sid, type, title, data, isHidden, sortOrder })) };
    await db.landingPage.update({ where: { id: lpId }, data: { status: "PUBLISHED", publishedJson: JSON.stringify(snapshot), publishedAt: new Date() } });
  } else if (op === "unpublish") {
    await db.landingPage.update({ where: { id: lpId }, data: { status: "HIDDEN" } });
  } else if (op === "archive") {
    await db.landingPage.update({ where: { id: lpId }, data: { status: "ARCHIVED" } });
  } else {
    let slug = `${lp.slug}-kopie`;
    for (let n = 2; await db.landingPage.findUnique({ where: { slug } }); n++) slug = `${lp.slug}-kopie-${n}`;
    const copy = await db.landingPage.create({
      data: {
        slug, name: `${lp.name} (копие)`, kind: lp.kind, headline: lp.headline, subheadline: lp.subheadline, body: lp.body, accent: lp.accent, courseId: lp.courseId, bundleId: lp.bundleId, couponId: lp.couponId, campaignId: lp.campaignId, seoTitle: lp.seoTitle, seoDescription: lp.seoDescription,
        sections: { create: lp.sections.map((s) => ({ type: s.type, title: s.title, data: s.data, sortOrder: s.sortOrder, isHidden: s.isHidden })) },
      },
    });
    await audit({ actorId: user.id, action: "funnel.duplicate", entityType: "LandingPage", entityId: copy.id });
    redirect(`/admin/funnels/${copy.id}`);
  }
  await audit({ actorId: user.id, action: `funnel.${op}`, entityType: "LandingPage", entityId: lpId });
  revalidatePath(`/admin/funnels/${lpId}`);
  revalidatePath(`/lp/${lp.slug}`);
  redirect(`/admin/funnels/${lpId}?notice=${encodeURIComponent(op === "publish" ? "Публикувано." : op === "unpublish" ? "Страницата е скрита." : "Архивирано.")}`);
}
