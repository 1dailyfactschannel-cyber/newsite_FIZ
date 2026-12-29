"use client";
import { useCore } from "../../packages/api-client";
import { M4Industries, M4Connection, M4Faq, M4News } from "./m4-sections";
import { Fragment, ReferenceFrame } from "./reference-frame";
import { reference } from "./reference-markup";
import { ProductHero } from "./product-hero";
import { ProductPurchase } from "./product-purchase";
import { type Selection } from "./checkout-selection";

export function Partners() {
  return (
    <ReferenceFrame>
      <Fragment html={reference.partners} />
    </ReferenceFrame>
  );
}
export function Cloud({ initialCheckout = null }: { initialCheckout?: Selection | null }) {
  const core = useCore("website");
  return (
    <ReferenceFrame cloud>
      <main className="premium-cloud">
        <ProductHero product="softpos" standalone />
        <section className="premium-section" id="how">
          <div className="premium-container premium-service">
            <div>
              <h2>Что такое облачная фискализация?</h2>
              <p>
                Фискальный накопитель находится в удалённой онлайн-кассе, а не в смартфоне. При продаже данные
                передаются на кассу по интернету. Она формирует электронный чек и передаёт фискальные данные через ОФД.
                Покупатель получает чек в электронном виде.
              </p>
              <p>
                Подход особенно удобен там, где разрешено применение удалённой ККТ: для курьеров и выездного
                обслуживания. Не нужно размещать отдельное кассовое оборудование на каждом рабочем месте.
              </p>
            </div>
            <div className="premium-service-list">
              <article>
                <h3>Оплата на смартфоне</h3>
                <p>Сотрудник принимает бесконтактный платёж через SoftPOS на совместимом Android с NFC.</p>
              </article>
              <article>
                <h3>Чек в облаке</h3>
                <p>Сведения о продаже поступают на удалённую кассу, которая фискализирует расчёт.</p>
              </article>
              <article>
                <h3>Электронный чек</h3>
                <p>
                  Чек доставляется покупателю предусмотренным способом. Бумажный принтер у сотрудника не нужен в
                  подходящих сценариях.
                </p>
              </article>
            </div>
          </div>
        </section>
        <M4Industries />
        <ProductPurchase core={core} product="softpos" initialCheckout={initialCheckout} />
        <M4Connection />
        <M4Faq />
        <M4News core={core} />
      </main>
    </ReferenceFrame>
  );
}
