import { EventList } from "@/components/content/events";

export const metadata = { title: "Уъркшопи", description: "Практически работни срещи в малки групи.", alternates: { canonical: "/workshops" } };
export default function Page() {
  return <EventList kinds={["WORKSHOP"]} title="Уъркшопи" description="Практически работни срещи в малки групи." basePath="/workshops" crumb="Уъркшопи" />;
}
