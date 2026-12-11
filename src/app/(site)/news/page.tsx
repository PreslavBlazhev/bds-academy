import { PostList } from "@/components/content/posts";

export const metadata = { title: "Новини", description: "Новости от академията — нови курсове, събития и промени.", alternates: { canonical: "/news" } };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <PostList type="NEWS" title="Новини" description="Новости от академията — нови курсове, събития и промени." basePath="/news" page={Math.max(1, Number((await searchParams).page) || 1)} />;
}
