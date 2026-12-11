import { PostList } from "@/components/content/posts";

export const metadata = { title: "Блог", description: "Статии и практически съвети за обучение и работа.", alternates: { canonical: "/blog" } };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <PostList type="BLOG" title="Блог" description="Статии и практически съвети за обучение и работа." basePath="/blog" page={Math.max(1, Number((await searchParams).page) || 1)} />;
}
