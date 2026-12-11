import { EventList } from "@/components/content/events";

export const metadata = { title: "Семинари и уебинари", description: "Онлайн семинари, уебинари и живи занятия с преподавателите.", alternates: { canonical: "/seminars" } };
export default function Page() {
  return <EventList kinds={["SEMINAR", "WEBINAR", "LIVE_CLASS"]} title="Семинари и уебинари" description="Онлайн семинари, уебинари и живи занятия с преподавателите." basePath="/seminars" crumb="Семинари и уебинари" />;
}
