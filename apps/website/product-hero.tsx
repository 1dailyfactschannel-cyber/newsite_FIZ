"use client";
import { useEffect, useRef, useState } from "react";
import { PageLink } from "../../packages/ui/navigation";
import { checkoutHref, type WebsiteProduct } from "./checkout-selection";

export function ProductHero({ product, standalone = false }: { product: WebsiteProduct; standalone?: boolean }) {
  const terminal = product === "pos3";
  const Heading = standalone || terminal ? "h1" : "h2";
  return (
    <section
      className={"premium-product product-hero " + (terminal ? "terminal" : "softpos")}
      aria-label={terminal ? "Онлайн-касса" : "М4касса — облачная касса"}
    >
      <div
        className="premium-visual"
        role="img"
        aria-label={terminal ? "Визуализация SmartPeak P4000 на тёмной стойке" : "Оплата смартфоном в торговой точке"}
      />
      <div className="premium-container premium-product-content">
        <div className="premium-copy">
          <p className="premium-kicker">{terminal ? "ПЭЙМОБ-Ф" : "SoftPOS · Облачная фискализация"}</p>
          <Heading>
            {terminal ? (
              <>
                Онлайн-касса
                <br />3 в 1
              </>
            ) : (
              <>
                М4касса —<br />
                <span className="cloud-hero-subtitle">облачная касса, которая работает за вас</span>
              </>
            )}
          </Heading>
          <p className="premium-lead">
            {terminal
              ? "Касса, банковский терминал и кассовое ПО в одном устройстве. Для торговли, кафе и услуг."
              : "Принимайте оплату на смартфоне с NFC. Чек формируется удалённой кассой и отправляется покупателю — без отдельной кассы у каждого сотрудника."}
          </p>
          {!terminal && (
            <div className="m4-hero-promise">
              <strong>Подключение от 1 дня</strong>
              <span>Фискализация по 54-ФЗ</span>
            </div>
          )}
          <div className="premium-price">
            <strong>Цена по конфигурации</strong>
          </div>
          <div className="premium-actions">
            {terminal ? (
              <>
                <PageLink className="premium-button primary" href={checkoutHref(product)}>
                  Выбрать комплектацию
                </PageLink>
                <PageLink className="premium-button outline" href="/catalog/pos3">
                  Характеристики
                </PageLink>
              </>
            ) : standalone ? (
              <PageLink className="premium-button primary" href="#plans">
                Выбрать тариф
              </PageLink>
            ) : (
              <PageLink className="premium-button primary" href="/cloud">
                Подробнее
              </PageLink>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProductCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (paused || focused || reduced) return;
    const timer = window.setTimeout(() => setActive((v) => 1 - v), 3000);
    return () => window.clearTimeout(timer);
  }, [active, paused, focused, reduced]);
  const choose = (index: number) => setActive(index);
  return (
    <div
      id="products"
      className="product-carousel"
      role="region"
      aria-roledescription="карусель"
      aria-label="Решения PayMob"
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          choose(1 - active);
        }
      }}
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const x = e.changedTouches[0].clientX - start.x,
          y = e.changedTouches[0].clientY - start.y;
        if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y)) choose(x < 0 ? 1 : 0);
      }}
    >
      <div className="product-carousel-track" style={{ transform: "translateX(-" + active * 100 + "%)" }}>
        <div className="product-carousel-slide" inert={active !== 0} aria-hidden={active !== 0}>
          <ProductHero product="pos3" />
        </div>
        <div className="product-carousel-slide" inert={active !== 1} aria-hidden={active !== 1}>
          <ProductHero product="softpos" />
        </div>
      </div>
      <div className="premium-container carousel-controls">
        <div className="carousel-options" aria-label="Выбор решения">
          <button type="button" aria-pressed={active === 0} onClick={() => choose(0)}>
            Онлайн-касса 3 в 1
          </button>
          <button type="button" aria-pressed={active === 1} onClick={() => choose(1)}>
            М4касса
          </button>
        </div>
        <button
          className="carousel-pause"
          type="button"
          aria-label={paused ? "Возобновить слайды" : "Приостановить слайды"}
          onClick={() => setPaused((v) => !v)}
        >
          {paused ? "▶" : "Ⅱ"}
        </button>
      </div>
    </div>
  );
}
