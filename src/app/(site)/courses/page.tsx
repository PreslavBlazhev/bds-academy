import type { Metadata } from "next";
import { CatalogView } from "@/components/courses/catalog-view";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = {
  title: "Всички курсове",
  description: "Каталог с онлайн курсове — филтрирайте по направление, ниво, цена и продължителност.",
  alternates: { canonical: "/courses" },
};

export default async function CoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <PageHeader title="Всички курсове" description="Разгледайте обученията и изберете това, което отговаря на целите Ви." />
      <CatalogView searchParams={await searchParams} basePath="/courses" />
    </>
  );
}
