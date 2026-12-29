"use client";
import { useState } from "react";
import Image from "next/image";
import "./store.css";
import { ReferenceFrame } from "./reference-frame";
import { Home } from "./home";
import { useCore } from "../../packages/api-client";
import {
  PageLink,
  SearchBox,
  Loading,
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
import type { Selection } from "./checkout-selection";
export default function Website({
  mode = "home",
  initialArticle = "",
  initialCheckout = null,
}: {
  mode?: "home" | "news";
  initialArticle?: string;
  initialCheckout?: Selection | null;
}) {
  const core = useCore("website"),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("Все");

  const articles =
    core.data?.articles.filter((a) => a.status === "published") || [];
  const news = articles
    .filter((a) => a.kind === "news")
    .sort((a, b) => b.updated.localeCompare(a.updated));
  const selected = news.find(d=>d.id===initialArticle);
  const html = selected?.body || "";
  if (mode === "home") return <Home core={core} initialCheckout={initialCheckout} />;
  return (
    <ReferenceFrame><div className="marketing reference-inner">
      <div className="site-container">
        <Feedback core={core} />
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
      </div>
    </div></ReferenceFrame>
  );
}
