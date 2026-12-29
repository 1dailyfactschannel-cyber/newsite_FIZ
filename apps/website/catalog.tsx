"use client";
import "./store.css";
import { PageLink } from "../../packages/ui/navigation";
import Image from "next/image";
import { ReferenceFrame } from "./reference-frame";
import { money } from "../../packages/contracts";
import { productPath } from "./checkout-selection";
import { productPhoto } from "../../packages/contracts/catalog-items";
import { Checkout } from "../../packages/ui/order-tools";
import { configure } from "../../packages/contracts/configuration";

import { useCore } from "../../packages/api-client";
import { publicProducts, isPriced } from "../../packages/contracts/catalog";
import { Feedback, Loading } from "../../packages/ui";

const specs: Record<string, string[][]> = {
  pos3: [
    ["Формат", "Касса, терминал и кассовое ПО в одном корпусе"],
    ["Платформа", "Android"],
    ["Фискализация", "На устройстве, ФН на 15 или 36 месяцев"],
    ["Сценарии", "Торговая точка, кафе, выездная продажа"],
  ],
  softpos: [
    ["Формат", "Лицензия на приложение, телефон в комплект не входит"],
    ["Платформа", "Совместимый Android-смартфон с NFC"],
    ["Фискализация", "Чек формируется на облачной кассе"],
    ["Сценарии", "Курьерская доставка, услуги на выезде"],
  ],
};
function cartUrl(id: string, selection: string) {
  const query = new URLSearchParams(selection);
  const same = query.get("product") === id;
  const options = query.get("extras")?.split(",");
  query.set("product", id);
  query.set("plan", query.get("plan") || "");
  query.set("extras", same && options ? options.join(",") : configure(id).join(","));
  return productPath(id) + "?" + query + "#configure";
}
export function Catalog({ focus, selection = "" }: { focus?: string; selection?: string }) {
  const core = useCore("website");
  const data = core.data;
  const selected = new URLSearchParams(selection);
  const listed = data ? publicProducts(data).filter((p) => !focus || p.id === focus) : [];
  return (
    <ReferenceFrame>
      <div className="marketing reference-inner">
        <main className="site-container storefront">
          {focus && (
            <PageLink className="text-button" href="/catalog">
              Весь каталог
            </PageLink>
          )}
          <h1>{focus ? listed[0]?.name || "Оборудование" : "Каталог"}</h1>
          <p>Выберите оборудование для вашего бизнеса</p>
          <Feedback core={core} />
          {!data && !core.error && <Loading />}
          {data && listed.length === 0 && (
            <p className="notice">
              {focus ? "Продукт временно недоступен." : "В каталоге пока нет доступных продуктов."}
            </p>
          )}
          <div className={focus ? "detail-grid" : "catalog-grid"}>
            {listed.map((p) => (
              <article key={p.id}>
                <div className="catalog-media">
                  <a
                    href={focus ? productPhoto(p) || "/catalog/" + p.id : "/catalog/" + p.id}
                    className="catalog-photo"
                  >
                    {p.photo ? (
                      <Image unoptimized width={720} height={720} src={productPhoto(p)} alt={p.name} />
                    ) : (
                      <span>Фото не добавлено</span>
                    )}
                  </a>
                  {focus && (p.id === "pos3" || p.id === "softpos") && (
                    <a
                      className="other-view"
                      href={p.id === "pos3" ? "/store/premium-terminal.webp" : "/store/premium-softpos.webp"}
                    >
                      <Image
                        unoptimized
                        width={64}
                        height={64}
                        src={p.id === "pos3" ? "/store/premium-terminal.webp" : "/store/premium-softpos.webp"}
                        alt=""
                      />
                      Посмотреть в использовании
                    </a>
                  )}
                </div>
                <div className="stack">
                  <span className="eyebrow">{p.title}</span>
                  {!focus && (
                    <h2>
                      <a href={"/catalog/" + p.id}>{p.name}</a>
                    </h2>
                  )}
                  <p>{p.description}</p>
                  {focus ? (
                    <dl>
                      {(p.specs?.map((x) => [x.label, x.value]) ?? specs[p.id] ?? []).map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <a className="text-button" href={"/catalog/" + p.id}>
                      Характеристики
                    </a>
                  )}
                  <div className="row between wrap">
                    <strong>{data && isPriced(data, p.id) ? money(data.pricing![p.id]) : "Цена не задана"}</strong>
                    {data && isPriced(data, p.id) && (
                      <a className="btn primary" href={cartUrl(p.id, selection)}>
                        Добавить в корзину
                      </a>
                    )}
                  </div>
                  {selection && (
                    <a
                      className="text-button"
                      href={
                        productPath(new URLSearchParams(selection).get("product") || p.id) +
                        "?" +
                        selection +
                        "#configure"
                      }
                    >
                      Вернуться к комплекту
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
          {focus && listed[0] && focus !== "pos3" && focus !== "softpos" && selected.get("product") === focus && (
            <div id="configure">
              <Checkout
                core={core}
                fixedProduct={focus}
                initialProduct={focus}
                initialPlan={selected.get("plan") || ""}
                initialQuantity={Number(selected.get("qty")) || 1}
                initialExtras={selected.get("extras")?.split(",").filter(Boolean)}
                initialBank={selected.get("bank") || ""}
                resumePath={"/catalog/" + focus}
              />
            </div>
          )}
        </main>
      </div>
    </ReferenceFrame>
  );
}
