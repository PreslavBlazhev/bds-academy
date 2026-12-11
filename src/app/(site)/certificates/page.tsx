import { CmsPageView, cmsMetadata } from "@/components/content/cms";
import { VerifyForm } from "@/components/content/verify-form";

export const generateMetadata = () => cmsMetadata("certificates");
export default function Page() {
  return (
    <CmsPageView slug="certificates" aside={
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-6">
        <h2 className="text-lg font-bold">Проверка на сертификат</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Въведете кода, отпечатан на сертификата.</p>
        <VerifyForm />
      </div>
    } />
  );
}
