import { Documentation } from "@/apps/website/documentation";
export default async function Page({ searchParams }: { searchParams: Promise<{ article?: string }> }) {
  const { article } = await searchParams;
  return <Documentation initialArticle={article} />;
}
