"use client";
import { useState } from "react";
import Image from "next/image";
import {
  Check,
  MonitorSmartphone,
  Smartphone,
  CreditCard,
  Wrench,
  BookOpen,
  ShieldCheck,
  Newspaper,
  Package,
} from "lucide-react";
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
  money,
  products,
  shortDate,
  type Article,
} from "../../packages/contracts";
function SiteNav() {
  return (
    <>
      <Switcher active="/" />
      <header className="site-nav">
        <Brand />
        <nav>
          <PageLink href="/#products">Решения</PageLink>
          <PageLink href="/#banks">Банки</PageLink>
          <PageLink href="/#tariffs">Тарифы</PageLink>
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
function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-container">
        <Brand light />
        <div className="row wrap">
          <PageLink href="/#products">Продукты</PageLink>
          <PageLink href="/news">Новости</PageLink>
          <PageLink href="/docs">Документация</PageLink>
          <PageLink href="/lk#support">Поддержка</PageLink>
        </div>
        <span className="small">Демонстрационная версия · POSCORE</span>
      </div>
    </footer>
  );
}
function NewsTile({ a }: { a: Article }) {
  return (
    <PageLink className="news-card" href={"/news?article=" + encodeURIComponent(a.id)}>
      <div className="news-cover">
        {a.cover ? (
          <Image unoptimized width={1500} height={1000} src={a.cover} alt="" />
        ) : (
          <Newspaper size={42} strokeWidth={1.2} />
        )}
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
    [checkout, setCheckout] = useState<Selection | null>(initialCheckout),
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
                <span className="eyebrow">Кассовые и платёжные технологии</span>
                <h1>
                  Платежи.
                  <br />
                  Касса.
                  <br />
                  <em>Ваш бизнес.</em>
                </h1>
                <p>
                  Оборудование, кассовое ПО и подключение платёжных сервисов —
                  всё в одной платформе. От первого заказа до ежедневной работы.
                </p>
                <div className="hero-buttons">
                  <Button
                    onClick={() =>
                      setCheckout({ product: "pos3", plan: "business" })
                    }
                  >
                    Подобрать решение
                  </Button>
                  <PageLink className="btn secondary" href="/docs">
                    Как начать работу
                  </PageLink>
                </div>
              </div>
              <div className="hero-image">
                <Image
                  unoptimized
                  width={1500}
                  height={1000}
                  src="/terminal-hero.webp"
                  alt="Концепция рабочего места с платёжным терминалом"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
                <MonitorSmartphone
                  size={165}
                  strokeWidth={0.8}
                  color="#2f826d"
                />
                <div className="image-caption">Концепция POS-кассы 3 в 1</div>
              </div>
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
                  {selected.cover && (
                    <Image
                      unoptimized
                      width={1500}
                      height={1000}
                      src={selected.cover}
                      alt=""
                      style={{ width: "100%", borderRadius: 14, marginTop: 20 }}
                    />
                  )}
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
          <div className="feature-strip">
            <div className="site-container">
              {[
                { i: CreditCard, t: "Приём платежей" },
                { i: ShieldCheck, t: "Фискализация" },
                { i: Wrench, t: "Сервисная поддержка" },
                { i: BookOpen, t: "Единая документация" },
              ].map(({ i: I, t }) => (
                <div className="row" key={t}>
                  <I size={20} />
                  {t}
                </div>
              ))}
            </div>
          </div>
          <section id="products" className="marketing-section site-container">
            <h2>Решения для вашей точки</h2>
            <p className="sub">Выберите подходящий формат работы</p>
            <div className="three-col">
              {products.map((p, i) => (
                <article className="product-card" key={p.id}>
                  <div className="icon-tile">
                    {i === 0 ? (
                      <MonitorSmartphone />
                    ) : i === 1 ? (
                      <Smartphone />
                    ) : (
                      <Package />
                    )}
                  </div>
                  <h3>{p.name}</h3>
                  <p className="grow">{p.description}</p>
                  <strong>{p.price ? money(p.price) : "По тарифу"}</strong>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setCheckout({ product: p.id, plan: "business" })
                    }
                  >
                    Выбрать решение
                  </Button>
                </article>
              ))}
            </div>
          </section>
          <section id="banks" className="marketing-section"><div className="site-container"><div className="bank-heading"><h2>Банк для вашего бизнеса</h2><p>Сравните условия и выберите банк при оформлении заявки. Ниже — вымышленные примеры, не банковские оферты.</p></div><div className="three-col">{core.data?.banks.map(b=><div className="card stack" key={b.id}><h3>{b.name}</h3><strong style={{fontSize:32}}>{b.rate}</strong><p>{b.settlement}</p><p>{b.terms}</p><p className="small muted">Документы: {core.data?.bankTemplates.filter(t=>t.bankId===b.id).map(t=>t.title).join(", ")}</p><Button onClick={()=>setCheckout({product:"pos3",plan:"business",bankId:b.id})}>Выбрать банк</Button></div>)}</div></div></section>
          <section
            id="tariffs"
            className="marketing-section"
            style={{ background: "#f3f8f4" }}
          >
            <div className="site-container">
              <h2>Тарифы без сложностей</h2>
              <p className="sub">
                Демонстрационные цены и наполнение, подлежат согласованию
              </p>
              <div className="three-col">
                {core.data?.plans
                  .slice()
                  .sort((a, b) => a.price - b.price)
                  .map((p, i) => (
                    <article
                      className={"plan-card " + (i === 1 ? "featured" : "")}
                      key={p.id}
                    >
                      <h3>{p.name}</h3>
                      <p>{p.description}</p>
                      <strong>
                        {money(p.price)}{" "}
                        <small className="small muted">/ мес.</small>
                      </strong>
                      <ul className="grow">
                        {p.features.split("\n").map((f, i) => (
                          <li key={i}>
                            <Check size={16} color="#087264" />
                            {f}
                          </li>
                        ))}
                      </ul>
                      <Button
                        variant={i === 1 ? "primary" : "secondary"}
                        onClick={() =>
                          setCheckout({ product: "pos3", plan: p.id })
                        }
                      >
                        Выбрать тариф
                      </Button>
                    </article>
                  ))}
              </div>
            </div>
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
      {checkout && (
        <Checkout
          core={core}
          onClose={() => {
            setCheckout(null);
            if (initialCheckout) window.history.replaceState(null, "", "/");
          }}
          initialBank={checkout.bankId}
          initialProduct={checkout.product}
          initialPlan={checkout.plan}
          initialQuantity={checkout.quantity}
          initialExtras={checkout.selected}
        />
      )}
    </div>
  );
}
