import { type Command, type Snapshot } from "../../../packages/contracts";
import { sanitizeHtml } from "../domain/content";
import { now } from "../domain/rules";
import { find, uid, type CommandResult } from "./command-helpers";
type LocalCommand = Extract<Command, { type: "saveArticle" | "deleteArticle" }>;
export function applyContentCommands(s: Snapshot, c: LocalCommand): CommandResult {
  let entity: string, action: string;
  switch (c.type) {
    case "saveArticle": {
      const a = {
        ...c.article,
        id: c.article.id || uid(),
        body: sanitizeHtml(c.article.body),
        updated: now(),
        cover: /^\/api\/media\/[a-f0-9-]+$/.test(c.article.cover) ? c.article.cover : "",
      };
      entity = a.id;
      action = a.status === "published" ? "Опубликован материал" : "Сохранён черновик";
      if (c.article.id) Object.assign(find(s.articles, a.id), a);
      else s.articles.unshift(a);
      break;
    }
    case "deleteArticle":
      entity = find(s.articles, c.id).id;
      action = "Материал удалён";
      s.articles = s.articles.filter((a) => a.id !== entity);
      break;
  }
  return { entity, action };
}
