import { CmsPageView, cmsMetadata } from "@/components/content/cms";
import { ContactForm } from "@/components/content/contact-form";
import { db } from "@/lib/db";
import { renderMarkdown } from "@/lib/security/sanitize";

export const generateMetadata = () => cmsMetadata("careers");
export default async function Page() {
  const jobs = await db.jobOpening.findMany({ where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" } });
  return (
    <CmsPageView slug="careers" after={
      <div className="mt-12 max-w-3xl space-y-10">
        <section aria-labelledby="jobs">
          <h2 id="jobs" className="text-xl font-bold">Отворени позиции</h2>
          {jobs.length === 0 ? <p className="mt-3 text-body">В момента нямаме отворени позиции. Можете да ни изпратите свободна кандидатура чрез формата по-долу.</p> : (
            <div className="mt-4 divide-y divide-line rounded-[var(--radius-card)] border border-line">
              {jobs.map((j) => (
                <details key={j.id} className="group p-5">
                  <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden"><span className="font-semibold text-ink">{j.title}</span>{j.location && <span className="ml-2 text-sm text-muted">· {j.location}</span>}<p className="mt-1 text-sm text-body">{j.summary}</p></summary>
                  {j.description && <div className="prose-bds mt-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(j.description) }} />}
                </details>
              ))}
            </div>
          )}
        </section>
        <section aria-labelledby="apply" className="rounded-[var(--radius-card)] border border-line bg-white p-6 sm:p-8">
          <h2 id="apply" className="mb-6 text-xl font-bold">Кандидатура</h2>
          <ContactForm kind="CAREERS" subject={false} extra={[{ name: "position", label: "Позиция", defaultValue: jobs[0]?.title }]} submitLabel="Изпрати" />
        </section>
      </div>
    } />
  );
}
