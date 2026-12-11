import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { db } from "@/lib/db";
import { renderMarkdown } from "@/lib/security/sanitize";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Container, PageHeader } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";

export const getCmsPage = cache(async (slug: string) => {
  const page = await db.page.findUnique({ where: { slug } });
  return page && page.status === "PUBLISHED" ? page : null;
});

export async function cmsMetadata(slug: string): Promise<Metadata> {
  const p = await getCmsPage(slug);
  if (!p) return { title: "Страницата не е намерена" };
  return { title: p.seoTitle ?? p.title, description: p.seoDescription ?? p.summary ?? undefined, alternates: { canonical: `/${slug}` } };
}

export function Prose({ markdown, className = "" }: { markdown: string; className?: string }) {
  return <div className={`prose-bds max-w-3xl ${className}`} dangerouslySetInnerHTML={{ __html: renderMarkdown(markdown) }} />;
}

/** Страница от CMS (Админ → Съдържание → Страници). `aside`/`after` добавят интерактивни части. */
export async function CmsPageView({ slug, aside, after, legal = false, crumbs }: { slug: string; aside?: ReactNode; after?: ReactNode; legal?: boolean; crumbs?: { href?: string; label: string }[] }) {
  const page = await getCmsPage(slug);
  if (!page) notFound();
  return (
    <>
      <PageHeader title={page.title} description={page.summary ?? undefined}>
        <Breadcrumbs items={[...(crumbs ?? []), { label: page.title }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16">
        <div className={aside ? "grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}>
          <div className="min-w-0">
            {legal && <p className="mb-6 text-sm text-muted">Версия {page.version} · последна промяна {formatDate(page.updatedAt)}</p>}
            <Prose markdown={page.body} />
            {after}
          </div>
          {aside && <aside className="lg:pt-1">{aside}</aside>}
        </div>
      </Container>
    </>
  );
}
