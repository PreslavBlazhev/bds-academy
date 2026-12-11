import { CmsPageView, cmsMetadata } from "@/components/content/cms";

export const generateMetadata = () => cmsMetadata("terms");
export default function Page() {
  return <CmsPageView slug="terms" legal />;
}
