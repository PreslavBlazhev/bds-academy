import { PostDetail, postMetadata } from "@/components/content/posts";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  return postMetadata((await params).slug, "NEWS");
}
export default async function Page({ params }: Props) {
  return <PostDetail slug={(await params).slug} type="NEWS" basePath="/news" crumb="Новини" />;
}
