import { notFound } from "next/navigation";
import { Download, ExternalLink } from "lucide-react";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Prose } from "@/components/content/cms";
import { buttonClass } from "@/components/ui/button";
import { Container, DemoBadge, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";

type Props = { params: Promise<{ slug: string }> };
const load = async (slug: string) => {
  const r = await db.resource.findUnique({ where: { slug } });
  return r && r.status === "PUBLISHED" ? r : null;
};
export async function generateMetadata({ params }: Props) {
  const r = await load((await params).slug);
  return r ? { title: r.title, description: r.summary, robots: r.isDemo ? { index: false } : undefined } : { title: "Не е намерено" };
}

export default async function ResourcePage({ params }: Props) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const media = r.mediaId ? await db.mediaAsset.findUnique({ where: { id: r.mediaId }, select: { filename: true, sizeBytes: true } }) : null;
  return (
    <>
      <PageHeader title={r.title} description={r.summary}>
        <Breadcrumbs items={[{ href: "/resources", label: "Ресурси" }, { label: r.title }]} />
        {r.isDemo && <DemoBadge className="mb-3" />}
      </PageHeader>
      <Container className="space-y-8 py-12 sm:py-16">
        {(media || r.externalUrl) && (
          <div className="flex flex-wrap gap-3">
            {media && <a href={`/api/media/${r.mediaId}?download=1`} className={buttonClass("primary")}><Download className="h-4 w-4" aria-hidden />Изтегли ({media.filename}, {Math.max(1, Math.round(media.sizeBytes / 1024))} KB)</a>}
            {r.externalUrl && <a href={r.externalUrl} target="_blank" rel="noopener noreferrer nofollow" className={buttonClass("outline")}><ExternalLink className="h-4 w-4" aria-hidden />Отвори връзката</a>}
          </div>
        )}
        {r.body && <Prose markdown={r.body} />}
      </Container>
    </>
  );
}
