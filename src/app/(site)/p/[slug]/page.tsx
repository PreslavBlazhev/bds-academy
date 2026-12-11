import { CmsPageView, cmsMetadata } from "@/components/content/cms";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  return cmsMetadata((await params).slug);
}
export default async function Page({ params }: Props) {
  return <CmsPageView slug={(await params).slug} />;
}
