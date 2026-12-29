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
  assert.equal(terminal.match(/id="plans"/g)?.length, 1);
  assert.match(terminal, /role="img" aria-label="ПЭЙМОБ-Ф"/);
  assert.match(terminal, /background-image:url\(\/store\/pos3\.webp\)/);
  assert.equal(cloud.match(/id="plans"/g)?.length, 1);
  assert.equal(terminal.match(/name="plan"/g)?.length, seed.plans.length);
});

test("new orders never show old prices, plans or banks while catalog is loading", () => {
  const core: Core = { data: null, busy: false, error: "", notice: "", locked: false, signedIn: null,
    refresh: async () => {}, mutate: async () => null };
  const page = renderToStaticMarkup(<Checkout core={core} onClose={() => {}} />);
  assert.match(page, /Загружаем данные/);
  assert.doesNotMatch(page, /name="plan"|Отправить заявку/);
});

test("storefront and customer checkout show current admin catalog values", async () => {
  const {applyCommand} = await import("../apps/core-api/application/commands");
  const {catalog} = await import("../apps/core-api/application/catalog");
  const {project} = await import("../apps/core-api/application/access");
  const state = structuredClone(seed);
  applyCommand(state,{type:"savePlan",id:"start",name:"Актуальный тариф",price:4321,description:"Новые условия",features:"Обновлено"});
  applyCommand(state,{type:"savePrice",id:"pos3",price:76543});
  const data = catalog(state);
  const customer = project(state,{id:"customer-test",email:"test@example.test",role:"customer",mustChange:false});
  assert.deepEqual(customer.plans,data.plans);
  assert.deepEqual(customer.pricing,data.pricing);
  assert.deepEqual(customer.bankTemplates,data.bankTemplates);
  const core: Core = {data,busy:false,error:"",notice:"",locked:false,signedIn:true,refresh:async()=>{},mutate:async()=>null};
  const site = renderToStaticMarkup(<Checkout core={core} fixedProduct="pos3" initialPlan="start"/>);
  const portal = renderToStaticMarkup(<Checkout core={core} onClose={()=>{}} initialPlan="start"/>);
  for (const html of [site,portal]) {
    assert.match(html,/Актуальный тариф/);
    assert.match(html,/4\s321/);
    assert.match(html,/76\s543/);
  }
});
