import { CmsPageView, cmsMetadata } from "@/components/content/cms";
import { ContactForm } from "@/components/content/contact-form";

export const generateMetadata = () => cmsMetadata("business");
export default function Page() {
  return (
    <CmsPageView slug="business" after={
      <section aria-labelledby="biz-form" className="mt-12 max-w-3xl rounded-[var(--radius-card)] border border-line bg-white p-6 sm:p-8">
        <h2 id="biz-form" className="text-xl font-bold">Запитване за обучение на екип</h2>
        <p className="mb-6 mt-1 text-sm text-muted">Опишете накратко целите и броя участници. Ще отговорим по имейл.</p>
        <ContactForm kind="BUSINESS" showCompany subject={false} extra={[{ name: "participants", label: "Брой участници (приблизително)" }]} submitLabel="Изпрати запитване" />
      </section>
    } />
  );
}
