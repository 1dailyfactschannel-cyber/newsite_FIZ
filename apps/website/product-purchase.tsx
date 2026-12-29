"use client";
import { type Core } from "../../packages/api-client";
import { useEffect } from "react";
import { Checkout } from "../../packages/ui/order-tools";
import { productPath, type Selection, type WebsiteProduct } from "./checkout-selection";
import "./store.css";

export function ProductPurchase({
  core,
  product,
  initialCheckout,
}: {
  core: Core;
  product: WebsiteProduct;
  initialCheckout: Selection | null;
}) {
  const terminal = product === "pos3";
  // The tariff anchor is now inside the shared checkout. Resolve deep links
  // once the fresh catalog has arrived, including /cloud#plans.
  const ready = !!core.data;
  useEffect(() => {
    if (ready && window.location.hash === "#plans") document.getElementById("plans")?.scrollIntoView();
  }, [ready]);
  return (
    <section className="premium-section" id="configure">
      <div className="premium-container">
        <div className="premium-section-heading">
          <h2>{terminal ? "Соберите комплект кассы" : "Подключите М4касса"}</h2>
          <p>
            {terminal
              ? "Выберите количество касс, фискальный накопитель, тариф, банк и услуги."
              : "Выберите количество лицензий, тариф, банк и дополнительные услуги. Смартфон в комплект не входит."}
          </p>
        </div>
        <div className="marketing reference-checkout product-specific-checkout">
          <Checkout
            photoDirectory="/store"
            core={core}
            fixedProduct={product}
            resumePath={productPath(product)}
            initialBank={initialCheckout?.bankId}
            initialPlan={initialCheckout?.plan}
            initialQuantity={initialCheckout?.quantity}
            initialExtras={initialCheckout?.selected}
          />
        </div>
      </div>
    </section>
  );
}
