import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { Shell } from "../packages/ui";
import { Board } from "../apps/admin-portal/crm/board";
import { Tasks } from "../apps/admin-portal/operations/tasks";
import { getCRM } from "../packages/contracts/crm-view";
import { seed } from "./fixtures/seed";
import type { Core } from "../packages/api-client";
const core: Core = { data: structuredClone(seed), busy:false,error:"",notice:"",locked:false,signedIn:true,refresh:async()=>{},mutate:async()=>null };
const noop = () => {};
test("compact admin shell does not render a duplicate heading, but keeps navigation and return action",()=>{
  const html = renderToStaticMarkup(<Shell active="/admin" nav={[]} page="deals" onPage={noop} title="POS-001" subtitle="Воронка продаж" identity="CRM" core={core} compactHeader recordLayout actions={<button>Назад к списку</button>}>Карточка</Shell>);
  assert.doesNotMatch(html,/page-heading|Воронка продаж|<h1/);
  assert.match(html,/<header[^>]*>.*Назад к списку.*POS-001.*<\/header>/);
  assert.match(html,/<main aria-label="POS-001"/);
});
test("other portals retain normal title, subtitle and heading actions",()=>{
  const html = renderToStaticMarkup(<Shell active="/lk" nav={[]} page="orders" onPage={noop} title="Заказы" subtitle="История" identity="ЛК" core={core} actions={<button>Действие</button>}>Список</Shell>);
  assert.match(html,/<div class="page-heading">/);
  assert.match(html,/<h1>Заказы<\/h1>/);
  assert.match(html,/<p>История<\/p>/);
});
test("new deal action sits in the filter toolbar with an accessible label",()=>{
  const html=renderToStaticMarkup(<Board core={core} rows={[]} c={getCRM(core.data!).config} open={noop} filter="all" setFilter={noop} operators={[]} setOperators={noop} go={noop} search="" setSearch={noop} view="table" setView={noop}/>);
  const toolbar=html.split('class="row between wrap crm-summary"')[0];
  assert.match(toolbar,/aria-label="Фильтр заявок"/);
  assert.match(toolbar,/class="btn primary crm-create-action" title="Новая заявка" aria-label="Новая заявка"/);
});
test("tasks toolbar keeps the operator filter and accessible create action",()=>{
  const html=renderToStaticMarkup(<Tasks core={core} time={Date.now()} go={noop}/>);
  assert.match(html,/aria-label="Операторы"/);
  assert.match(html,/class="btn primary crm-create-action" title="Новая задача" aria-label="Новая задача"/);
});
