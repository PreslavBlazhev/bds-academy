import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { ContactForm } from "@/components/content/contact-form";
import { Alert, Container, PageHeader } from "@/components/ui/misc";
import { getProgram } from "@/services/programs";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const p = await getProgram((await params).slug);
  return { title: p ? `Кандидатстване — ${p.title}` : "Не е намерено", robots: { index: false } };
}

export default async function Apply({ params }: Props) {
  const p = await getProgram((await params).slug);
  if (!p) notFound();
  return (
    <>
      <PageHeader title="Кандидатстване" description={p.title}>
        <Breadcrumbs items={[{ href: "/programs", label: "Учебни програми" }, { href: `/programs/${p.slug}`, label: p.title }, { label: "Кандидатстване" }]} />
      </PageHeader>
      <Container className="max-w-3xl py-12 sm:py-16">
        {!p.applicationsOpen ? <Alert tone="info" title="Приемът е затворен">В момента не приемаме кандидатури за тази програма. Можете да разгледате курсовете поотделно.</Alert> : (
          <div className="rounded-[var(--radius-card)] border border-line bg-white p-6 sm:p-8">
            {p.isDemo && <Alert tone="warning" className="mb-6">Това е демонстрационна програма — кандидатурата се записва само в локалната база.</Alert>}
            <p className="mb-6 text-body">Попълнете формата. Ще се свържем с Вас по имейл с информация за следващите стъпки.</p>
            <ContactForm kind="PROGRAM_APPLICATION" subject={false} extra={[{ name: "program", label: "Програма", defaultValue: p.title }, { name: "experience", label: "Какъв е опитът Ви в областта?", area: true }]} submitLabel="Изпрати кандидатура" />
          </div>
        )}
      </Container>
    </>
  );
}
