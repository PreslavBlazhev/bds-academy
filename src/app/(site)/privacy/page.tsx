import { CmsPageView, cmsMetadata } from "@/components/content/cms";

export const generateMetadata = () => cmsMetadata("privacy");
export default function Page() {
  return <CmsPageView slug="privacy" legal />;
}
