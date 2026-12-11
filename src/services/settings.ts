import "server-only";
import { cache } from "react";
import { z } from "zod";
import { db } from "@/lib/db";

const url = z.string().url().max(300).or(z.literal(""));

export const SiteSettingsSchema = z.object({
  name: z.string().min(2).max(80).default("BDS Academy"),
  tagline: z.string().max(160).default("Онлайн обучения с ясна структура и практически задачи."),
  description: z
    .string()
    .max(400)
    .default("BDS Academy е онлайн академия с подредени курсове, практически материали и проследяване на прогреса."),
  contactEmail: z.string().max(120).default(""),
  contactPhone: z.string().max(40).default(""),
  address: z.string().max(200).default(""),
  workingHours: z.string().max(120).default(""),
  logoKey: z.string().max(200).default(""),
  faviconKey: z.string().max(200).default(""),
  social: z
    .object({ facebook: url.default(""), instagram: url.default(""), youtube: url.default(""), linkedin: url.default(""), tiktok: url.default("") })
    .default({ facebook: "", instagram: "", youtube: "", linkedin: "", tiktok: "" }),
  companyName: z.string().max(160).default(""),
  companyId: z.string().max(40).default(""),
});

export const HOME_SECTIONS = ["categories", "featured", "how", "benefits", "programs", "upcoming", "faq", "cta"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export const HomeSettingsSchema = z.object({
  heroBadge: z.string().max(60).default("BDS Academy"),
  heroTitle: z.string().max(140).default("Научи умения, които можеш да приложиш."),
  heroSubtitle: z
    .string()
    .max(300)
    .default("Онлайн обучения с подредени уроци, практически задачи и материали, достъпни на едно място."),
  primaryCtaLabel: z.string().max(40).default("Разгледай курсовете"),
  primaryCtaHref: z.string().max(200).default("/courses"),
  secondaryCtaLabel: z.string().max(40).default("Как работи"),
  secondaryCtaHref: z.string().max(200).default("/how-it-works"),
  heroImageKey: z.string().max(200).default(""),
  sections: z
    .array(z.object({ key: z.enum(HOME_SECTIONS), visible: z.boolean() }))
    .default(HOME_SECTIONS.map((key) => ({ key, visible: true }))),
  ctaTitle: z.string().max(120).default("Започни с първия урок още днес."),
  ctaText: z.string().max(240).default("Разгледай каталога и избери обучение, което отговаря на целите ти."),
});

export const FooterSettingsSchema = z.object({
  about: z.string().max(400).default("Онлайн академия за практически умения в бизнеса, маркетинга и дигиталните технологии."),
  showNewsletter: z.boolean().default(true),
});

export const SeoSettingsSchema = z.object({
  titleTemplate: z.string().max(80).default("%s | BDS Academy"),
  defaultTitle: z.string().max(80).default("BDS Academy — онлайн обучения"),
  defaultDescription: z
    .string()
    .max(200)
    .default("Онлайн курсове с подредени уроци, практически материали, проследяване на прогреса и сертификати."),
  ogImageKey: z.string().max(200).default(""),
  indexDemoContent: z.boolean().default(false),
});

export const NavSettingsSchema = z.object({
  hidden: z.array(z.string().max(60)).default([]),
});

export const PrivacySettingsSchema = z.object({
  analyticsEnabled: z.boolean().default(false),
  ga4Id: z.string().max(40).default(""),
  gtmId: z.string().max(40).default(""),
  metaPixelId: z.string().max(40).default(""),
  termsVersion: z.string().max(20).default("1.0"),
  privacyVersion: z.string().max(20).default("1.0"),
  logRetentionDays: z.number().int().min(7).max(730).default(90),
});

export const CommerceSettingsSchema = z.object({
  requireBillingDetails: z.boolean().default(false),
  checkoutNote: z.string().max(300).default(""),
  allowGuestCart: z.boolean().default(true),
});

const SCHEMAS = {
  site: SiteSettingsSchema,
  home: HomeSettingsSchema,
  footer: FooterSettingsSchema,
  seo: SeoSettingsSchema,
  nav: NavSettingsSchema,
  privacy: PrivacySettingsSchema,
  commerce: CommerceSettingsSchema,
} as const;

export type SettingsKey = keyof typeof SCHEMAS;
export type SettingsOf<K extends SettingsKey> = z.infer<(typeof SCHEMAS)[K]>;

export const getSettings = cache(async <K extends SettingsKey>(key: K): Promise<SettingsOf<K>> => {
  const row = await db.siteSetting.findUnique({ where: { key } });
  const schema = SCHEMAS[key];
  let raw: unknown = {};
  if (row) {
    try {
      raw = JSON.parse(row.value);
    } catch {
      raw = {};
    }
  }
  const parsed = schema.safeParse(raw);
  return (parsed.success ? parsed.data : schema.parse({})) as SettingsOf<K>;
});

export async function saveSettings<K extends SettingsKey>(key: K, value: unknown): Promise<SettingsOf<K>> {
  const data = SCHEMAS[key].parse(value) as SettingsOf<K>;
  await db.siteSetting.upsert({ where: { key }, create: { key, value: JSON.stringify(data) }, update: { value: JSON.stringify(data) } });
  return data;
}

export function settingsSchema<K extends SettingsKey>(key: K) {
  return SCHEMAS[key];
}
