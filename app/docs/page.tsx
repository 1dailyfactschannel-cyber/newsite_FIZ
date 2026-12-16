import Website from "@/apps/website";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ article?: string }>;
}) {
  const { article } = await searchParams;
  return <Website mode="docs" initialArticle={article} />;
}
