"use client";
import { useState } from "react";
import Image from "next/image";
import "./store.css";
import { useCore } from "../../packages/api-client";
import {
  Brand,
  PageLink,
  Switcher,
  Button,
  SearchBox,
  Loading,
  Empty,
  Feedback,
} from "../../packages/ui";
import { Checkout } from "../../packages/ui/order-tools";
import {
  shortDate,
  type Article,
} from "../../packages/contracts";
export function SiteNav() {
  return (
    <>
      <Switcher active="/" />
      <header className="site-nav">
        <Brand />
        <nav>
          <PageLink href="/catalog">Каталог</PageLink>
          <PageLink href="/#configure">Конфигуратор</PageLink>
          <PageLink href="/news">Новости</PageLink>
          <PageLink href="/docs">Документация</PageLink>
          <PageLink href="/#service">Сервис</PageLink>
        </nav>
        <PageLink href="/lk" className="btn secondary">
          Личный кабинет
        </PageLink>
      </header>
    </>
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-container">
        <Brand light />
        <div className="row wrap">
          <PageLink href="/catalog">Каталог</PageLink>
          <PageLink href="/news">Новости</PageLink>
          <PageLink href="/docs">Документация</PageLink>
          <PageLink href="/lk#support">Поддержка</PageLink>
        </div>
        <span className="small">Демо-контакты · +7 (000) 000-00-00 · demo@example.test</span>
      </div>
    </footer>
  );
}
function coverFor(article: Article) {
  return article.cover || (article.id === "news2" ? "/store/softpos.webp" : "/terminal-hero.webp");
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
  return (
    <div className="marketing">
      <SiteNav />
      <div className="site-container">
        <Feedback core={core} />
        {mode === "home" ? (
          <>
            <section className="hero">
              <div>
                <span className="eyebrow">PayMob / Эквайринг</span>
                <h1>Приём платежей<br /><em>на кассе или<br />смартфоне</em></h1>
                <p>ПЭЙМОБ-Ф принимает карты и печатает чеки. Для работы с телефона выберите приложение Android с облачной фискализацией.</p>
                <div className="hero-buttons">
                  <a className="btn primary" href="#configure">Собрать комплект</a>
                  <PageLink className="btn secondary" href="/catalog">
                    Смотреть каталог
                  </PageLink>
                </div>
              </div>
              <PageLink className="hero-image" href="/catalog/pos3">
                <Image unoptimized priority width={1254} height={1254}
                  src="/store/pos3.webp" alt="Мобильная касса ПЭЙМОБ-Ф с принтером чеков" />
                <span className="photo-label">ПЭЙМОБ-Ф · Характеристики</span>
              </PageLink>
            </section>
          </>
        ) : mode === "news" ? (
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
      {mode === "home" && (
        <>
          <section id="configure" className="site-container marketing-section">
            <h2>Соберите свой комплект</h2>
            <p className="sub">Выберите способ фискализации, тариф и услуги. Цены демонстрационные.</p>
            <Checkout photoDirectory="/store" core={core} initialBank={initialCheckout?.bankId}
              initialProduct={initialCheckout?.product} initialPlan={initialCheckout?.plan}
              initialQuantity={initialCheckout?.quantity} initialExtras={initialCheckout?.selected} />
          </section>
          <section className="marketing-section site-container">
            <div className="row between wrap">
              <div>
                <h2>Новости платформы</h2>
                <p className="sub">Последние публикации</p>
              </div>
              <PageLink href="/news" className="btn secondary">
                Все новости
              </PageLink>
            </div>
            <div className="three-col">
              {news.slice(0, 3).map((a) => (
                <NewsTile key={a.id} a={a} />
              ))}
            </div>
          </section>
          <section id="service" className="marketing-section site-container">
            <h2>Сервис рядом</h2>
            <p className="sub">
              Аккредитованные сервисные центры · демонстрационный каталог
            </p>
            <div className="three-col">
              {core.data?.partners
                .filter((p) => p.status === "Аккредитован")
                .map((p) => (
                  <article key={p.id} className="product-card">
                    <h3>{p.name}</h3>
                    <p>
                      {p.city} · {p.schedule}
                    </p>
                    <p>{p.services}</p>
                    <PageLink className="btn secondary" href="/lk#repair">
                      Оформить обращение
                    </PageLink>
                  </article>
                ))}
            </div>
          </section>
        </>
      )}
      <Footer />
    </div>
  );
}
