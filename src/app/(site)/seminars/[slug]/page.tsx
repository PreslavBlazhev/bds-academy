import { EventDetail, eventMetadata } from "@/components/content/events";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> };
export async function generateMetadata({ params }: Props) {
  return eventMetadata((await params).slug);
}
export default async function Page({ params, searchParams }: Props) {
  return <EventDetail slug={(await params).slug} kinds={["SEMINAR", "WEBINAR", "LIVE_CLASS"]} basePath="/seminars" crumb="Семинари и уебинари" error={(await searchParams).error} />;
}
