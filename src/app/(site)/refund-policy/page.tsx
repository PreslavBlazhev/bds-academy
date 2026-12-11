import { CmsPageView, cmsMetadata } from "@/components/content/cms";

export const generateMetadata = () => cmsMetadata("refund-policy");
export default function Page() {
  return <CmsPageView slug="refund-policy" legal />;
}
