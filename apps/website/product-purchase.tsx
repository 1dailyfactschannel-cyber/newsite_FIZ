"use client";
import { type Core } from "../../packages/api-client";
import { money } from "../../packages/contracts";
import { Checkout } from "../../packages/ui/order-tools";
import { PageLink } from "../../packages/ui/navigation";
import { Feedback, Loading } from "../../packages/ui";
import { checkoutHref, productPath, type Selection, type WebsiteProduct } from "./checkout-selection";
import "./store.css";

export function ProductPurchase({ core, product, initialCheckout }: { core:Core; product:WebsiteProduct; initialCheckout:Selection | null }) {
  const terminal = product === "pos3";
  return <>
    <section className="premium-section" id="plans">
      <div className="premium-container"><div className="premium-section-heading"><h2>{terminal ? "Тарифы онлайн-кассы" : "Тарифы М4касса"}</h2><p>Выберите подписку по масштабу бизнеса.</p></div>
        <div className="premium-plans">{core.data?.plans.map(p=><article key={p.id}><h3>{p.name}</h3><p className="premium-plan-price">{money(p.price)} <small>/ мес.</small></p><p>{p.description}</p><div className="premium-plan-links"><PageLink className="premium-button outline" href={checkoutHref(product,p.id)}>Выбрать тариф</PageLink></div></article>)}</div>
        {core.data && core.data.plans.length === 0 && <p>Тарифы пока не опубликованы.</p>}
        {!core.data && !core.error && <Loading/>}
      </div>
    </section>
    <section className="premium-section" id="configure">
      <div className="premium-container"><div className="premium-section-heading"><h2>{terminal ? "Соберите комплект кассы" : "Подключите М4касса"}</h2><p>{terminal ? "Выберите количество касс, фискальный накопитель, тариф, банк и услуги." : "Выберите количество лицензий, тариф, банк и дополнительные услуги. Смартфон в комплект не входит."}</p></div>
        <div className="marketing reference-checkout product-specific-checkout"><Feedback core={core}/><Checkout photoDirectory="/store" core={core} fixedProduct={product} resumePath={productPath(product)} initialBank={initialCheckout?.bankId} initialPlan={initialCheckout?.plan} initialQuantity={initialCheckout?.quantity} initialExtras={initialCheckout?.selected}/></div>
      </div>
    </section>
  </>;
}
