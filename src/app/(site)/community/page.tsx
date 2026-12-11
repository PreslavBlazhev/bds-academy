import Link from "next/link";
import { CmsPageView, cmsMetadata } from "@/components/content/cms";
import { Card } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";

export const generateMetadata = () => cmsMetadata("community");
export default function Page() {
  return (
    <CmsPageView slug="community" aside={
      <Card className="space-y-3 p-6">
        <p className="font-semibold text-ink">Започнете обучение</p>
        <p className="text-sm text-muted">Разгледайте каталога или се свържете с нас, ако имате въпрос.</p>
        <LinkButton href="/courses" className="w-full">Към курсовете</LinkButton>
        <Link href="/contact" className="block text-center text-sm font-semibold text-brand-hover hover:underline">Контакти</Link>
      </Card>
    } />
  );
}
