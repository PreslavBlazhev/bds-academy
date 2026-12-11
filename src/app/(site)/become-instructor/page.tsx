import { CmsPageView, cmsMetadata } from "@/components/content/cms";
import { ContactForm } from "@/components/content/contact-form";

export const generateMetadata = () => cmsMetadata("become-instructor");
export default function Page() {
  return (
    <CmsPageView slug="become-instructor" after={
      <section aria-labelledby="inst-form" className="mt-12 max-w-3xl rounded-[var(--radius-card)] border border-line bg-white p-6 sm:p-8">
        <h2 id="inst-form" className="text-xl font-bold">Кандидатствайте</h2>
        <p className="mb-6 mt-1 text-sm text-muted">Разкажете ни каква тема бихте преподавали и какъв е опитът Ви.</p>
        <ContactForm kind="INSTRUCTOR_APPLICATION" subject={false} extra={[{ name: "topic", label: "Тема на обучението", required: true }, { name: "experience", label: "Опит (кратко)", area: true }]} submitLabel="Изпрати кандидатура" />
      </section>
    } />
  );
}
