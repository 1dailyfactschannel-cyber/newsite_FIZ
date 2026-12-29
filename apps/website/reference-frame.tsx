"use client";
import { useState, type MouseEvent, type ReactNode } from "react";
import { PageLink, Switcher } from "../../packages/ui/navigation";
import { reference } from "./reference-markup";
import "./reference.css";
import "./partner-reference.css";
import "./reference-bridge.css";
import "./premium.css";
import "./m4.css";

export function Fragment({ html }: { html: string }) {
  // Constants are exclusively the reviewed source archive's presentation fragments.
  return <div className="reference-fragment" dangerouslySetInnerHTML={{ __html: html }} />;
}
const steps = [
  ["Подключиться", "Заполните заявку. Менеджер подтвердит комплектацию и счёт.", "Контактные данные"],
  [
    "Зарегистрировать кассу в налоговой",
    "После оплаты и проверки документов касса регистрируется в установленном порядке.",
    "Документы компании или ИП",
  ],
  ["Принимать платежи", "После настройки и активации оборудование готово к работе.", "Настроенное оборудование"],
];
export function ProcessDetail() {
  const [step, setStep] = useState(0);
  return (
    <section className="sec th-dark process" id="process">
      <div className="container">
        <div className="sec-head">
          <h2>
            Всё, что нужно для использования <em>нашего сервиса</em>
          </h2>
          <p>Нажмите на шаг, чтобы посмотреть детали. Полный трекер сделки — в личном кабинете.</p>
        </div>
        <div className="proc-steps">
          {steps.map(([title], i) => (
            <button
              key={title}
              className={"proc-step " + (i === step ? "cur" : i < step ? "done" : "")}
              onClick={() => setStep(i)}
              aria-pressed={i === step}
            >
              <span className="pn">0{i + 1}</span>
              <span className="pl">{title}</span>
              <span className="pt">{["анкета + счёт", "сайт ФНС", "готово"][i]}</span>
            </button>
          ))}
        </div>
        <div className="proc-detail" aria-live="polite">
          <div className="proc-d-b">
            <h3>{steps[step][0]}</h3>
            <p>{steps[step][1]}</p>
            <p className="proc-need">
              <b>Понадобится:</b> {steps[step][2]}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
export function ReferenceFrame({ children, cloud = false }: { children: ReactNode; cloud?: boolean }) {
  const [light, setLight] = useState(false);
  function click(e: MouseEvent<HTMLDivElement>) {
    if (!(e.target instanceof Element)) return;
    const button = e.target.closest<HTMLElement>("button");
    if (!button) return;
    const root = e.currentTarget;
    const action = button.dataset.act;
    if (action === "theme") {
      setLight((v) => !v);
    } else if (action === "menu") {
      const open = root.querySelector("#mobileMenu")?.classList.toggle("open") || false;
      button.setAttribute("aria-expanded", String(open));
    } else if (button.classList.contains("faq-q")) {
      const item = button.closest(".faq-item");
      const open = item?.classList.toggle("open") || false;
      button.setAttribute("aria-expanded", String(open));
      const answer = item?.querySelector<HTMLElement>(".faq-a");
      if (answer) answer.style.maxHeight = open ? answer.scrollHeight + "px" : "0";
    }
  }
  return (
    <>
      <Switcher active="/" />
      <div className={"paymob-reference" + (light ? " light" : "")} onClick={click}>
        <Fragment html={reference.symbols} />
        <header className="premium-nav">
          <div className="premium-container premium-nav-inner">
            <PageLink className="premium-brand" href="/" aria-label="PayMob — главная">
              <span>PayMob</span>
              <sup>®</sup>
            </PageLink>
            <nav className="premium-links" aria-label="Основное меню">
              <PageLink href="/#products">Онлайн-касса</PageLink>
              <PageLink href="/cloud">М4касса</PageLink>
              <PageLink href={cloud ? "/cloud#plans" : "/#plans"}>Тарифы</PageLink>
              <PageLink href="/catalog">Каталог</PageLink>
              <PageLink href="/docs">Документация</PageLink>
              <PageLink href={cloud ? "/cloud#support" : "/#support"}>Поддержка</PageLink>
            </nav>
            <div className="premium-nav-actions">
              <button
                className="premium-theme"
                data-act="theme"
                aria-label={light ? "Включить тёмную тему" : "Включить светлую тему"}
                title={light ? "Тёмная тема" : "Светлая тема"}
              >
                {light ? "☾" : "☼"}
              </button>
              <PageLink className="premium-button outline" href="/lk">
                Личный кабинет
              </PageLink>
              <details className="premium-menu">
                <summary>Меню</summary>
                <nav aria-label="Мобильное меню">
                  <PageLink href="/#products">Онлайн-касса</PageLink>
                  <PageLink href="/cloud">М4касса</PageLink>
                  <PageLink href={cloud ? "/cloud#plans" : "/#plans"}>Тарифы</PageLink>
                  <PageLink href="/catalog">Каталог</PageLink>
                  <PageLink href={cloud ? "/cloud#support" : "/#support"}>Поддержка</PageLink>
                  <PageLink href="/docs">Документация</PageLink>
                  <PageLink href="/partners">Партнёрам</PageLink>
                </nav>
              </details>
            </div>
          </div>
        </header>
        <div id="top">{children}</div>
        <Fragment html={reference.footer} />
      </div>
    </>
  );
}
