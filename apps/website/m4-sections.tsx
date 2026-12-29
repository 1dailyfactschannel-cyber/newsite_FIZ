import { type Core } from "../../packages/api-client";
import { shortDate } from "../../packages/contracts";
import { PageLink } from "../../packages/ui/navigation";
import { industries, connectionSteps, m4Faq, isM4News } from "./m4-content";

export function M4Industries() {
  return (
    <section className="premium-section" id="benefits">
      <div className="premium-container">
        <div className="premium-section-heading">
          <h2>Кому подойдёт М4касса</h2>
          <p>Для бизнеса, принимающего платежи дистанционно или вне стационарной точки.</p>
        </div>
        <div className="m4-industry-grid">
          {industries.map(({ title, description, x, y }) => (
            <article key={title} className="m4-industry">
              <div
                className="m4-industry-photo"
                aria-hidden="true"
                style={{ backgroundPosition: (x / 3) * 100 + "% " + y * 100 + "%" }}
              />
              <div className="m4-industry-copy">
                <h3>{title}</h3>
                <p>{description}</p>
                {title === "Другие виды бизнеса" && (
                  <PageLink className="premium-text-link" href="/lk#support">
                    Обсудить подключение
                  </PageLink>
                )}
              </div>
            </article>
          ))}
        </div>
        <p className="m4-footnote">
          Применимость облачной ККТ и необходимые интеграции уточняются для каждого вида расчётов.
        </p>
      </div>
    </section>
  );
}
export function M4Connection() {
  return (
    <section className="premium-section" id="process">
      <div className="premium-container">
        <div className="premium-section-heading">
          <h2>Четыре этапа подключения</h2>
          <p>От регистрации до первого чека.</p>
        </div>
        <ol className="m4-steps">
          {connectionSteps.map((step, i) => (
            <li key={step.title}>
              <span className="m4-step-number">{i + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
        <div className="m4-connect-action">
          <PageLink className="premium-button primary" href="/lk">
            Перейти в личный кабинет
          </PageLink>
          <PageLink className="premium-button outline" href="/cloud#configure">
            Выбрать комплектацию
          </PageLink>
        </div>
      </div>
    </section>
  );
}
export function M4Faq() {
  return (
    <section className="premium-section" id="support">
      <div className="premium-container m4-faq-layout">
        <div>
          <h2>Ответы на частые вопросы</h2>
          <p>О фискализации, подключении и работе М4касса.</p>
          <PageLink className="premium-button outline" href="/docs">
            Документация
          </PageLink>
          <PageLink className="premium-text-link" href="/lk#support">
            Связаться с поддержкой
          </PageLink>
        </div>
        <div className="m4-accordion">
          {m4Faq.map((f) => (
            <details key={f.question}>
              <summary>
                {f.question}
                <span aria-hidden="true" />
              </summary>
              <p>{f.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
export function M4News({ core }: { core: Core }) {
  const relevant = (core.data?.articles || [])
    .filter(isM4News)
    .sort((a, b) => b.updated.localeCompare(a.updated))
    .slice(0, 3);
  return (
    <section className="premium-section" id="cloud-news">
      <div className="premium-container">
        <div className="premium-section-heading">
          <h2>Новости SoftPOS и фискализации</h2>
          <PageLink className="premium-text-link" href="/news">
            Все новости
          </PageLink>
        </div>
        <div className="m4-news-grid">
          {relevant.map((a) => (
            <PageLink key={a.id} href={"/news?article=" + encodeURIComponent(a.id)} className="m4-news-card">
              <span>
                {a.category} · {shortDate(a.updated)}
              </span>
              <h3>{a.title}</h3>
              <p>{a.summary}</p>
              <b>Читать</b>
            </PageLink>
          ))}
          {core.data && relevant.length === 0 && <p>Пока нет опубликованных новостей.</p>}
        </div>
      </div>
    </section>
  );
}
