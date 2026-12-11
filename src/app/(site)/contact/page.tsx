import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/content/contact-form";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Container, PageHeader } from "@/components/ui/misc";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Контакти", description: "Свържете се с екипа на академията." };

export default async function ContactPage() {
  const site = await getSettings("site");
  const items = [
    site.contactEmail && { icon: Mail, label: "Имейл", value: <a href={`mailto:${site.contactEmail}`} className="hover:underline">{site.contactEmail}</a> },
    site.contactPhone && { icon: Phone, label: "Телефон", value: <a href={`tel:${site.contactPhone.replace(/\s/g, "")}`} className="hover:underline">{site.contactPhone}</a> },
    site.address && { icon: MapPin, label: "Адрес", value: site.address },
    site.workingHours && { icon: Clock, label: "Работно време", value: site.workingHours },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: React.ReactNode }[];
  return (
    <>
      <PageHeader title="Контакти" description="Имате въпрос за курс, плащане или достъп? Пишете ни — отговаряме по имейл.">
        <Breadcrumbs items={[{ label: "Контакти" }]} />
      </PageHeader>
      <Container className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="form" className="rounded-[var(--radius-card)] border border-line bg-white p-6 sm:p-8">
          <h2 id="form" className="mb-6 text-xl font-bold">Изпратете съобщение</h2>
          <ContactForm />
        </section>
        <aside>
          <dl className="space-y-5">
            {items.map((i) => (
              <div key={i.label}>
                <dt className="flex items-center gap-3 text-sm text-muted"><i.icon className="h-5 w-5 shrink-0 text-brand" aria-hidden />{i.label}</dt>
                <dd className="pl-8 font-medium text-ink">{i.value}</dd>
              </div>
            ))}
          </dl>
          {site.companyName && <p className="mt-8 border-t border-line pt-5 text-sm text-muted">{site.companyName}{site.companyId ? `, ЕИК ${site.companyId}` : ""}</p>}
        </aside>
      </Container>
    </>
  );
}
