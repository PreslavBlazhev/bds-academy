import { CmsPageView, cmsMetadata } from "@/components/content/cms";

export const generateMetadata = () => cmsMetadata("cookies");
export default function Page() {
  return <CmsPageView slug="cookies" legal />;
}
