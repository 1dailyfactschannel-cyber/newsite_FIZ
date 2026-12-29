import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { seed } from "./fixtures/seed";
import { Checkout } from "../packages/ui/order-tools";
import { extras, products } from "../packages/contracts";
import type { Core } from "../packages/api-client";

test("checkout links every product and itemizes the full selection", () => {
  const core: Core = { data: seed, busy: false, error: "", notice: "", locked: false, signedIn: true,
    refresh: async () => {}, mutate: async () => null };
  const html = renderToStaticMarkup(<Checkout core={core} onClose={() => {}}
    initialBank="north" initialPlan="pro" initialExtras={extras.filter(x=>!["fn36","setup"].includes(x.id)).map(x => x.id)} />);
  for (const product of products) assert.ok(html.includes('/catalog/' + product.id));
  assert.equal(html.match(/name="plan"/g)?.length, 3);
  const summary = html.split("<aside")[1];
  for (const extra of extras.filter(x=>!["fn36","setup"].includes(x.id))) assert.ok(summary.includes(extra.name));
  assert.match(summary, /Профи/);
  assert.match(summary, /Отправить заявку/);
  assert.match(summary, /56\s700/);
});

test("inline cloud configuration keeps only compatible services", () => {
  const core: Core = { data: seed, busy: false, error: "", notice: "", locked: false, signedIn: true,
    refresh: async () => {}, mutate: async () => null };
  const html = renderToStaticMarkup(<Checkout core={core} initialProduct="softpos"
    initialBank="north" initialExtras={["fn36","ofd","delivery","training"]}/>);
  assert.doesNotMatch(html, /role="dialog"|ФН на|Подключение ОФД|Доставка/);
  assert.match(html, /Обучение кассиров/);
  assert.match(html, /6\s400/);
  assert.match(html, /role="switch"/);
});

test("product-specific storefront checkout preserves product, tariff and return path", () => {
  const core: Core = { data: seed, busy: false, error: "", notice: "", locked: false, signedIn: false,
    refresh: async () => {}, mutate: async () => null };
  const cloud = renderToStaticMarkup(<Checkout core={core} fixedProduct="softpos" resumePath="/cloud" initialBank="north" initialPlan="pro" initialExtras={["fn36","training"]}/>);
  assert.match(cloud, /\/catalog\/softpos/);
  assert.doesNotMatch(cloud, /\/catalog\/pos3|ФН на|Подключение ОФД/);
  assert.match(cloud, /Отправить заявку/);
  assert.match(cloud, /Электронная почта/);
  const terminal = renderToStaticMarkup(<Checkout core={core} fixedProduct="pos3"/>);
  assert.match(terminal, /\/catalog\/pos3/);
  assert.doesNotMatch(terminal, /\/catalog\/softpos/);
  assert.match(terminal, /Фискальный накопитель/);
});
