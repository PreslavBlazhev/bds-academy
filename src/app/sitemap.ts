import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getSettings } from "@/services/settings";

export const dynamic = "force-dynamic";

const STATIC = ["", "/courses", "/free-courses", "/upcoming", "/categories", "/programs", "/modules", "/calendar", "/seminars", "/workshops", "/resources", "/instructors", "/about", "/business", "/community", "/become-instructor", "/careers", "/certificates", "/certificates/verify", "/partners", "/blog", "/news", "/faq", "/contact", "/pricing", "/how-it-works", "/terms", "/privacy", "/cookies", "/refund-policy", "/accessibility"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env().APP_URL.replace(/\/$/, "");
  const seo = await getSettings("seo");
  const demo = seo.indexDemoContent ? {} : { isDemo: false };
  const [courses, programs, cats, instructors, posts, events, resources] = await Promise.all([
    db.course.findMany({ where: { status: "PUBLISHED", ...demo }, select: { slug: true, updatedAt: true } }),
    db.program.findMany({ where: { status: "PUBLISHED", ...demo }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { isVisible: true }, select: { slug: true, updatedAt: true } }),
    db.instructor.findMany({ where: { isVisible: true, ...demo }, select: { slug: true, updatedAt: true } }),
    db.post.findMany({ where: { status: "PUBLISHED", publishedAt: { lte: new Date() } }, select: { slug: true, type: true, updatedAt: true } }),
    db.event.findMany({ where: { status: "PUBLISHED", ...demo }, select: { slug: true, kind: true, updatedAt: true } }),
    db.resource.findMany({ where: { status: "PUBLISHED", ...demo }, select: { slug: true, updatedAt: true } }),
  ]);
  return [
    ...STATIC.map((p) => ({ url: `${base}${p}` })),
    ...courses.map((c) => ({ url: `${base}/courses/${c.slug}`, lastModified: c.updatedAt })),
    ...programs.map((c) => ({ url: `${base}/programs/${c.slug}`, lastModified: c.updatedAt })),
    ...cats.map((c) => ({ url: `${base}/categories/${c.slug}`, lastModified: c.updatedAt })),
    ...instructors.map((c) => ({ url: `${base}/instructors/${c.slug}`, lastModified: c.updatedAt })),
    ...posts.map((c) => ({ url: `${base}/${c.type === "NEWS" ? "news" : "blog"}/${c.slug}`, lastModified: c.updatedAt })),
    ...events.map((c) => ({ url: `${base}/${c.kind === "WORKSHOP" ? "workshops" : "seminars"}/${c.slug}`, lastModified: c.updatedAt })),
    ...resources.map((c) => ({ url: `${base}/resources/${c.slug}`, lastModified: c.updatedAt })),
  ];
}
