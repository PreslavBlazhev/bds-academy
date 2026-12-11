import { redirect } from "next/navigation";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { VerifyForm } from "@/components/content/verify-form";
import { Container, PageHeader } from "@/components/ui/misc";

export const metadata = { title: "Проверка на сертификат", alternates: { canonical: "/certificates/verify" } };

export default async function Verify({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const code = (await searchParams).code?.trim().toUpperCase().slice(0, 20);
  if (code) redirect(`/certificates/verify/${encodeURIComponent(code)}`);
  return (
    <>
      <PageHeader title="Проверка на сертификат" description="Работодатели и партньори могат да проверят дали сертификат е издаден от академията.">
        <Breadcrumbs items={[{ href: "/certificates", label: "Сертификати" }, { label: "Проверка" }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16"><div className="max-w-xl"><VerifyForm /><p className="mt-4 text-sm text-muted">Кодът е във формат BDS-XXXX-XXXX и се намира в долната част на сертификата, до QR кода.</p></div></Container>
    </>
  );
}
