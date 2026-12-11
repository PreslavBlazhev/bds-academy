import Link from "next/link";
import { BadgeCheck, CircleAlert, CircleX } from "lucide-react";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { VerifyForm } from "@/components/content/verify-form";
import { Container } from "@/components/ui/misc";
import { verifyCertificate } from "@/services/certificates";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/services/auth";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Резултат от проверка", robots: { index: false, follow: false } };

export default async function VerifyResult({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code).toUpperCase().slice(0, 20);
  const limit = await rateLimit("cert-verify", await clientIp(), 30, 60);
  const cert = limit.ok ? await verifyCertificate(code) : null;
  const state = !limit.ok ? "limited" : !cert ? "missing" : cert.revokedAt ? "revoked" : "valid";
  const box = {
    valid: { icon: BadgeCheck, cls: "border-green-200 bg-success-tint", title: "Сертификатът е валиден" },
    revoked: { icon: CircleX, cls: "border-red-200 bg-danger-tint", title: "Сертификатът е отменен" },
    missing: { icon: CircleAlert, cls: "border-line bg-surface", title: "Не намерихме сертификат с този код" },
    limited: { icon: CircleAlert, cls: "border-line bg-surface", title: "Твърде много проверки" },
  }[state];
  return (
    <Container className="max-w-3xl py-10 sm:py-14">
      <Breadcrumbs items={[{ href: "/certificates", label: "Сертификати" }, { href: "/certificates/verify", label: "Проверка" }, { label: code }]} />
      <h1 className="text-3xl font-bold">Проверка на сертификат</h1>
      <div className={`mt-8 rounded-[var(--radius-card)] border p-6 sm:p-8 ${box.cls}`} role="status">
        <div className="flex items-center gap-3"><box.icon className="h-7 w-7 shrink-0 text-ink" aria-hidden /><p className="text-xl font-bold text-ink">{box.title}</p></div>
        {cert && (
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-sm text-muted">Код</dt><dd className="font-mono font-semibold text-ink">{cert.code}</dd></div>
            <div><dt className="text-sm text-muted">Издаден на</dt><dd className="font-semibold text-ink">{cert.recipientName}</dd></div>
            <div><dt className="text-sm text-muted">Курс</dt><dd className="font-semibold text-ink">{cert.course?.status === "PUBLISHED" ? <Link href={`/courses/${cert.course.slug}`} className="hover:underline">{cert.courseTitle}</Link> : cert.courseTitle}</dd></div>
            <div><dt className="text-sm text-muted">Дата на издаване</dt><dd className="font-semibold text-ink">{formatDate(cert.issuedAt)}</dd></div>
            {cert.revokedAt && <div><dt className="text-sm text-muted">Отменен на</dt><dd className="font-semibold text-ink">{formatDate(cert.revokedAt)}</dd></div>}
          </dl>
        )}
        {cert?.isDemo && <p className="mt-6 text-sm font-semibold text-ink">Това е ДЕМО сертификат, издаден за тестване на системата. Не удостоверява реално обучение.</p>}
        {state === "missing" && <p className="mt-3 text-body">Проверете дали кодът е въведен точно както е на сертификата.</p>}
        {state === "limited" && <p className="mt-3 text-body">Опитайте отново след минута.</p>}
      </div>
      <p className="mt-6 text-sm text-muted">Сертификатите на академията удостоверяват завършен онлайн курс. Те не са документ за придобита професионална квалификация и не са държавно признати.</p>
      <div className="mt-10"><h2 className="mb-3 font-bold">Провери друг код</h2><VerifyForm /></div>
    </Container>
  );
}
