"use client";
import { useState } from "react";
import Image from "next/image";
import "./store.css";
import { ReferenceFrame } from "./reference-frame";
import { Home } from "./home";
import { useCore } from "../../packages/api-client";
import {
  PageLink,
  Button,
  SearchBox,
  Loading,
  Empty,
  Feedback,
} from "../../packages/ui";
import {
  shortDate,
  type Article,
} from "../../packages/contracts";
function coverFor(article: Article) {
  return article.cover || (article.id === "news2" ? "/store/news/softpos.webp" : "/store/news/terminal.webp");
}
function NewsTile({ a }: { a: Article }) {
  return (
    <PageLink className="news-card" href={"/news?article=" + encodeURIComponent(a.id)}>
      <div className="news-cover">
        <Image unoptimized width={780} height={480} src={coverFor(a)} alt="" />
      </div>
      <span className="small muted">
        {a.category} · {shortDate(a.updated)}
      </span>
      <h3>{a.title}</h3>
      <p>{a.summary}</p>
      <span className="text-button">Читать новость</span>
    </PageLink>
  );
}
type Selection = { product: string; plan: string; quantity?: number; selected?: string[]; bankId?:string };
export default function Website({
  mode = "home",
  initialArticle = "",
  initialCheckout = null,
}: {
  mode?: "home" | "news" | "docs";
  initialArticle?: string;
  initialCheckout?: Selection | null;
}) {
  const core = useCore("website"),
    [search, setSearch] = useState(""),
    [articleId, setArticleId] = useState(initialArticle),
    [category, setCategory] = useState("Все"),
    [helpful, setHelpful] = useState<boolean | null>(null);

  const articles =
    core.data?.articles.filter((a) => a.status === "published") || [];
  const news = articles
    .filter((a) => a.kind === "news")
    .sort((a, b) => b.updated.localeCompare(a.updated));
  const docs = articles
    .filter((a) => a.kind === "docs")
    .sort((a, b) => a.position - b.position);
  const selected =
    mode === "docs"
      ? docs.find((d) => d.id === articleId) || docs[0]
      : news.find((d) => d.id === articleId);
  const docsFiltered = docs.filter((d) =>
    (d.title + d.category + d.body)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const headings = selected
    ? Array.from(selected.body.matchAll(/<h[23][^>]*>(.*?)<\/h[23]>/gi), (m) =>
        m[1].replace(/<[^>]*>/g, ""),
      )
    : [];
  let headingIndex = 0;
  const html =
    selected?.body.replace(
      /<h([23])(?:\s[^>]*)?>/gi,
      (_m, n) => "<h" + n + ' id="heading-' + headingIndex++ + '">',
    ) || "";
  // IDs are generated only for navigation; stored content remains canonical.
  function chooseArticle(id: string) {
    setArticleId(id);
    setHelpful(null);
    if (mode !== "docs") window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (mode === "home") return <Home core={core} initialCheckout={initialCheckout} />;
  return (
    <ReferenceFrame><div className="marketing reference-inner">
      <div className="site-container">
        <Feedback core={core} />
        {mode === "news" ? (
          <section className="marketing-section">
            {selected ? (
              <>
                <PageLink className="text-button" href="/news">
                  Все новости
                </PageLink>
                <div
                  className="docs-article"
                  style={{ maxWidth: 820, margin: "28px auto" }}
                >
                  <span className="eyebrow">
                    {selected.category} · {shortDate(selected.updated)}
                  </span>
                  <h1>{selected.title}</h1>
                  <p className="subtitle">{selected.summary}</p>
                  <Image
                      unoptimized
                      width={1500}
                      height={1000}
                      src={coverFor(selected)}
                      alt=""
                      className="story-photo"
                  />
                  <div
                    className="article-body"
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                </div>
              </>
            ) : (
              <>
                <h2>Новости и события</h2>
                <p className="sub">Обновления продуктов, платформы и сервиса</p>
                <div className="toolbar">
                  <SearchBox
                    value={search}
                    onChange={setSearch}
                    placeholder="Поиск новостей"
                  />
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {["Все", ...new Set(news.map((a) => a.category))].map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                </div>
                <div className="three-col">
                  {news
                    .filter(
                      (a) =>
                        (category === "Все" || a.category === category) &&
                        (a.title + a.summary)
                          .toLowerCase()
                          .includes(search.toLowerCase()),
                    )
                    .map((a) => (
                      <NewsTile key={a.id} a={a} />
                    ))}
                </div>
                {!core.data && !core.error && <Loading />}
              </>
            )}
          </section>
        ) : (
          <section className="docs-layout">
            <aside className="docs-sidebar">
              <div className="doc-search">
                <SearchBox
                  value={search}
                  onChange={setSearch}
                  placeholder="Поиск в документации"
                />
              </div>
              {[...new Set(docsFiltered.map((d) => d.category))].map((cat) => (
                <div key={cat}>
                  <h3>{cat}</h3>
                  {docsFiltered
                    .filter((d) => d.category === cat)
                    .map((d) => (
                      <button
                        key={d.id}
                        className={selected?.id === d.id ? "active" : ""}
                        onClick={() => chooseArticle(d.id)}
                      >
                        {d.title}
                      </button>
                    ))}
                </div>
              ))}
              {!docsFiltered.length && core.data && (
                <p className="small muted">Нет результатов</p>
              )}
            </aside>
            <article className="docs-article">
              {selected ? (
                <>
                  <div className="small muted">
                    Документация / {selected.category}
                  </div>
                  <h1>{selected.title}</h1>
                  <p className="subtitle">{selected.summary}</p>
                  <div
                    className="article-body"
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                  <div className="separator" />
                  <div className="row between wrap">
                    <span className="small muted">
                      Обновлено: {shortDate(selected.updated)}
                    </span>
                    <div className="row">
                      <span className="small">Полезно?</span>
                      <Button
                        variant={helpful === true ? "primary" : "secondary"}
                        onClick={() => setHelpful(true)}
                      >
                        Да
                      </Button>
                      <Button
                        variant={helpful === false ? "primary" : "secondary"}
                        onClick={() => setHelpful(false)}
                      >
                        Нет
                      </Button>
                    </div>
                  </div>
                  <div className="row between wrap" style={{ marginTop: 20 }}>
                    {docs.indexOf(selected) > 0 && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          chooseArticle(docs[docs.indexOf(selected) - 1].id)
                        }
                      >
                        Предыдущая
                      </Button>
                    )}
                    {docs.indexOf(selected) < docs.length - 1 && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          chooseArticle(docs[docs.indexOf(selected) + 1].id)
                        }
                      >
                        Следующая
                      </Button>
                    )}
                  </div>
                </>
              ) : core.data ? (
                <Empty text="Документация пока не опубликована" />
              ) : (
                !core.error && <Loading />
              )}
            </article>
            <aside className="docs-toc">
              <strong>На этой странице</strong>
              {headings.map((h, i) => (
                <PageLink href={"#heading-" + i} key={i}>
                  {h}
                </PageLink>
              ))}
            </aside>
          </section>
        )}
      </div>
    </div></ReferenceFrame>
  );
}
