import type { Article } from "../../packages/contracts";
function normalize(text: string) {
  return text.toLocaleLowerCase("ru").replace(/ё/g, "е");
}
export function matchDocs(article: Article, query: string) {
  const searchable = normalize(
    [article.title, article.category, article.summary, article.body.replace(/<[^>]*>/g, " ")].join(" "),
  );
  return normalize(query.trim())
    .split(/\s+/)
    .every((word) => searchable.includes(word));
}
