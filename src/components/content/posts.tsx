import Link from "next/link";
import { notFound } from "next/navigation";
import type { PostType } from "@prisma/client";
import { db } from "@/lib/db";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Prose } from "@/components/content/cms";
import { Pagination } from "@/components/shared/pagination";
import { Container, EmptyState, PageHeader } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

const where = (type: PostType) => ({ type, status: "PUBLISHED" as const, publishedAt: { lte: new Date() } });

export async function PostList({ type, title, description, basePath, page }: { type: PostType; title: string; description: string; basePath: string; page: number }) {
  const [posts, total] = await Promise.all([
    db.post.findMany({ where: where(type), orderBy: { publishedAt: "desc" }, skip: (page - 1) * 10, take: 10, include: { category: { select: { name: true } } } }),
    db.post.count({ where: where(type) }),
  ]);
  return (
    <>
      <PageHeader title={title} description={description}><Breadcrumbs items={[{ label: title }]} /></PageHeader>
      <Container className="py-12 sm:py-16">
        {posts.length === 0 ? <EmptyState title="Все още няма публикации">Първите материали ще се появят тук.</EmptyState> : (
          <ul className="max-w-3xl space-y-10">
            {posts.map((p) => (
              <li key={p.id}>
                <article>
                  {mediaUrl(p.coverKey) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <Link href={`${basePath}/${p.slug}`} tabIndex={-1} aria-hidden><img src={mediaUrl(p.coverKey)!} alt="" className="mb-4 aspect-[2/1] w-full rounded-[var(--radius-card)] object-cover" /></Link>
                  )}
                  <p className="text-sm text-muted"><time dateTime={p.publishedAt?.toISOString()}>{formatDate(p.publishedAt)}</time>{p.category && ` · ${p.category.name}`}{p.authorName && ` · ${p.authorName}`}</p>
                  <h2 className="mt-1 text-2xl font-bold"><Link href={`${basePath}/${p.slug}`} className="text-ink hover:text-brand-hover">{p.title}</Link></h2>
                  {p.excerpt && <p className="mt-2 text-[16px] text-body">{p.excerpt}</p>}
                </article>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={page} pageCount={Math.ceil(total / 10)} href={(n) => `${basePath}?page=${n}`} />
      </Container>
    </>
  );
}

export async function postMetadata(slug: string, type: PostType) {
  const p = await db.post.findFirst({ where: { slug, ...where(type) } });
  return p ? { title: p.seoTitle ?? p.title, description: p.seoDescription ?? p.excerpt ?? undefined, openGraph: { type: "article" as const, title: p.title } } : { title: "Не е намерено" };
}

export async function PostDetail({ slug, type, basePath, crumb }: { slug: string; type: PostType; basePath: string; crumb: string }) {
  const p = await db.post.findFirst({ where: { slug, ...where(type) }, include: { category: true } });
  if (!p) notFound();
  const more = await db.post.findMany({ where: { ...where(type), id: { not: p.id } }, orderBy: { publishedAt: "desc" }, take: 3 });
  const jsonLd = { "@context": "https://schema.org", "@type": type === "NEWS" ? "NewsArticle" : "BlogPosting", headline: p.title, datePublished: p.publishedAt?.toISOString(), dateModified: p.updatedAt.toISOString(), author: p.authorName ? { "@type": "Person", name: p.authorName } : undefined };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Container className="max-w-3xl py-10 sm:py-14">
        <Breadcrumbs items={[{ href: basePath, label: crumb }, { label: p.title }]} />
        <article>
          <p className="text-sm text-muted"><time dateTime={p.publishedAt?.toISOString()}>{formatDate(p.publishedAt)}</time>{p.category && ` · ${p.category.name}`}{p.authorName && ` · ${p.authorName}`}</p>
          <h1 className="mt-2 text-balance text-3xl font-bold sm:text-4xl">{p.title}</h1>
          {p.excerpt && <p className="mt-4 text-lg text-body">{p.excerpt}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {mediaUrl(p.coverKey) && <img src={mediaUrl(p.coverKey)!} alt="" className="mt-8 aspect-[2/1] w-full rounded-[var(--radius-card)] object-cover" />}
          <Prose markdown={p.body} className="mt-8" />
        </article>
        {more.length > 0 && (
          <aside className="mt-16 border-t border-line pt-8" aria-labelledby="more"><h2 id="more" className="mb-4 text-lg font-bold">Още от {crumb.toLowerCase()}</h2>
            <ul className="space-y-3">{more.map((m) => <li key={m.id}><Link href={`${basePath}/${m.slug}`} className="font-semibold text-ink hover:text-brand-hover hover:underline">{m.title}</Link><span className="ml-2 text-sm text-muted">{formatDate(m.publishedAt)}</span></li>)}</ul>
          </aside>
        )}
      </Container>
    </>
  );
}
