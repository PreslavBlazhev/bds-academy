import { CmsPageView, cmsMetadata } from "@/components/content/cms";

export const generateMetadata = () => cmsMetadata("accessibility");
export default function Page() {
  return <CmsPageView slug="accessibility" legal />;
}
