import { Award, Download, ExternalLink } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { EmptyState, DemoBadge } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Сертификати" };

export default async function CertificatesPage() {
  const user = await requireUser("/dashboard/certificates");
  const certs = await db.certificate.findMany({ where: { userId: user.id }, orderBy: { issuedAt: "desc" } });
  return (
    <>
      <DashHeader title="Сертификати" description="Сертификатите се издават при изпълнени условия на курса и могат да бъдат проверени онлайн." />
      {certs.length === 0 ? (
        <EmptyState icon={Award} title="Още нямате сертификати">Завършете курс със сертификат, за да го получите тук.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {certs.map((c) => (
            <li key={c.id} className="rounded-[var(--radius-card)] border border-line p-5">
              <div className="flex items-center gap-2">{c.isDemo && <DemoBadge />}{c.revokedAt && <span className="rounded-full bg-danger-tint px-2 py-0.5 text-xs font-semibold text-danger">Отменен</span>}</div>
              <h2 className="mt-2 text-lg font-bold leading-snug">{c.courseTitle}</h2>
              <p className="mt-1 text-sm text-muted">Издаден на {formatDate(c.issuedAt)} · <span className="font-mono">{c.code}</span></p>
              {!c.revokedAt && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <LinkButton href={`/api/certificates/${c.id}/pdf`} size="sm"><Download className="h-4 w-4" aria-hidden /> PDF</LinkButton>
                  <LinkButton href={`/certificates/verify/${c.code}`} size="sm" variant="outline"><ExternalLink className="h-4 w-4" aria-hidden /> Проверка</LinkButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
