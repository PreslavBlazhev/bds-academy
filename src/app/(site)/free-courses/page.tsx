import type { Metadata } from "next";
import { CatalogView } from "@/components/courses/catalog-view";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Безплатни курсове", description: "Безплатни онлайн курсове в BDS Academy.", alternates: { canonical: "/free-courses" } };

export default async function FreeCoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <PageHeader title="Безплатни курсове" description="Започнете без плащане — запишете се и учете в удобно за Вас време." />
      <CatalogView searchParams={await searchParams} basePath="/free-courses" forced={{ price: "free" }} />
    </>
  );
}
