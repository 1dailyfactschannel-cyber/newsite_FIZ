"use client";
import { useState } from "react";
import { Search, BookOpen, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useCore } from "../../packages/api-client";
import { shortDate } from "../../packages/contracts";
import { PageLink } from "../../packages/ui/navigation";
import { Feedback, Loading } from "../../packages/ui";
import { ReferenceFrame } from "./reference-frame";
import { matchDocs } from "./docs-search";
import "./documentation.css";
import "./store.css";

function articleHref(id: string) {
  return "/docs?article=" + encodeURIComponent(id);
}
export function Documentation({ initialArticle = "" }: { initialArticle?: string }) {
  const core = useCore("website");
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const docs = (core.data?.articles || [])
    .filter((a) => a.kind === "docs" && a.status === "published")
    .sort((a, b) => a.position - b.position);
  const selected = docs.find((a) => a.id === initialArticle) || docs[0];
  const matches = docs.filter((a) => matchDocs(a, query));
  const groups = [...new Set(matches.map((a) => a.category))];
  const headings = Array.from(selected?.body.matchAll(/<h([23])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/gi) || [], (m) => ({
    level: m[1],
    label: m[2].replace(/<[^>]*>/g, ""),
  }));
  let headingIndex = 0;
  // Content is sanitized by Core API. Replace only heading opening tags for deterministic anchor IDs.
  const html =
    selected?.body.replace(/<h([23])(?:\s[^>]*)?>/gi, (_m, n) => "<h" + n + ' id="heading-' + headingIndex++ + '">') ||
    "";
  const position = selected ? docs.indexOf(selected) : -1;
  return (
    <ReferenceFrame>
      <main className="marketing reference-inner kb">
        <header className="kb-header">
          <div className="premium-container kb-header-inner">
            <div className="kb-brand">
              <BookOpen size={23} />
              <div>
                <h1>Документация</h1>
                <p>База знаний PayMob</p>
              </div>
            </div>
            <label className="kb-search">
              <Search size={19} />
              <input
                aria-label="Поиск в документации"
                placeholder="Поиск по документации"
                value={query}
                onChange={(e) => {
                  setQuery(e.currentTarget.value);
                  setMenuOpen(true);
                }}
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Очистить поиск">
                  ×
                </button>
              )}
            </label>
            <PageLink className="kb-support" href="/lk#support">
              Поддержка
            </PageLink>
          </div>
        </header>
        <div className="premium-container kb-grid">
          <aside className={"kb-sidebar" + (menuOpen ? " open" : "")} aria-label="Разделы документации">
            <button
              className="kb-menu-toggle"
              type="button"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />} Разделы документации
            </button>
            <div className="kb-sidebar-content">
              <PageLink className="kb-index-link" href="/docs">
                <BookOpen size={17} /> Все материалы
              </PageLink>
              {query && (
                <p className="kb-results" aria-live="polite">
                  Найдено: {matches.length}
                </p>
              )}
              {groups.map((cat) => (
                <div className="kb-group" key={cat}>
                  <h2>{cat}</h2>
                  {matches
                    .filter((a) => a.category === cat)
                    .map((a) => (
                      <PageLink
                        key={a.id}
                        href={articleHref(a.id)}
                        className={"kb-item" + (selected?.id === a.id ? " active" : "")}
                        aria-current={selected?.id === a.id ? "page" : undefined}
                      >
                        {a.title}
                      </PageLink>
                    ))}
                </div>
              ))}
              {core.data && !matches.length && <p className="kb-results">Материалы не найдены.</p>}
              <div className="kb-resources">
                <h2>Продукты</h2>
                <PageLink href="/#products">Онлайн-касса 3 в 1</PageLink>
                <PageLink href="/cloud#support">М4касса: частые вопросы</PageLink>
                <PageLink href="/cloud#process">М4касса: подключение</PageLink>
              </div>
            </div>
          </aside>
          <article className="kb-article">
            <Feedback core={core} />
            {selected ? (
              <>
                <div className="kb-breadcrumb">
                  <PageLink href="/docs">Документация</PageLink>
                  <ChevronRight size={14} />
                  <span>{selected.category}</span>
                </div>
                <h2 className="kb-title">{selected.title}</h2>
                <p className="kb-summary">{selected.summary}</p>
                <div className="article-body kb-body" dangerouslySetInnerHTML={{ __html: html }} />
                <div className="kb-article-meta">
                  <span>Обновлено: {shortDate(selected.updated)}</span>
                  <div className="kb-feedback">
                    <span>Статья полезна?</span>
                    <button aria-pressed={helpful === true} onClick={() => setHelpful(true)}>
                      Да
                    </button>
                    <button aria-pressed={helpful === false} onClick={() => setHelpful(false)}>
                      Нет
                    </button>
                  </div>
                </div>
                <div className="kb-prev-next">
                  {position > 0 && (
                    <PageLink href={articleHref(docs[position - 1].id)}>
                      <small>Предыдущая статья</small>
                      <strong>{docs[position - 1].title}</strong>
                    </PageLink>
                  )}
                  {position < docs.length - 1 && (
                    <PageLink href={articleHref(docs[position + 1].id)}>
                      <small>Следующая статья</small>
                      <strong>{docs[position + 1].title}</strong>
                    </PageLink>
                  )}
                </div>
              </>
            ) : core.data ? (
              <p>Документация пока не опубликована.</p>
            ) : (
              !core.error && <Loading />
            )}
          </article>
          <aside className="kb-toc" aria-label="Оглавление статьи">
            <h2>На этой странице</h2>
            {headings.map((h, i) => (
              <PageLink className={h.level === "3" ? "indent" : undefined} href={"#heading-" + i} key={i}>
                {h.label}
              </PageLink>
            ))}
            {!headings.length && <p>Обзор статьи</p>}
          </aside>
        </div>
      </main>
    </ReferenceFrame>
  );
}
