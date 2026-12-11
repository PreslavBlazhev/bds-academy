import type { Metadata } from "next";
import { CatalogView } from "@/components/courses/catalog-view";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Предстоящи обучения", description: "Курсове с предстояща начална дата.", alternates: { canonical: "/upcoming" } };

export default async function UpcomingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <PageHeader title="Предстоящи обучения" description="Курсове с начална дата в бъдеще. Запишете се предварително." />
      <CatalogView searchParams={await searchParams} basePath="/upcoming" forced={{ status: "upcoming" }} />
    </>
  );
}
