import { NotFoundView } from "@/components/shared/not-found-view";

export const metadata = { title: "Страницата не е намерена" };
export default function NotFound() {
  return <main id="main"><NotFoundView standalone /></main>;
}
