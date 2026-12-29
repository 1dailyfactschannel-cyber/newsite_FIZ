import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { DealSidebar } from "../apps/admin-portal/crm/deal-sidebar";
import { Deal } from "../apps/admin-portal/crm/detail";
import { DealHistory, mergeDealHistory } from "../apps/admin-portal/crm/deal-history";
import { Shell } from "../packages/ui";
import { getCRM, rowFor } from "../packages/contracts/crm-view";
import { seed } from "./fixtures/seed";
import type { Core } from "../packages/api-client";
const data = structuredClone(seed);
const crm = getCRM(data);
const row = rowFor(data,data.orders[0],crm,Date.now());
const core:Core = {data,busy:false,error:"",notice:"",locked:false,signedIn:true,refresh:async()=>{},mutate:async()=>null};
const noop=()=>{};
test("deal sidebar sits after primary navigation and before main workspace; right settings remain separate",()=>{
  const html=renderToStaticMarkup(<Shell active="/admin" nav={[]} page="deals" onPage={noop} title={row.o.id} subtitle="" identity="CRM" core={core} compactHeader recordLayout secondMenu={<DealSidebar data={data} row={row} onDocuments={noop}/>}>
    <Deal row={row} c={crm.config} core={core} tab="Обзор" go={noop}/>
  </Shell>);
  const primary=html.indexOf('<aside class="sidebar');
  const secondary=html.indexOf('<aside class="crm-deal-sidebar"');
  const workspace=html.indexOf('<main');
  const settings=html.indexOf('<aside class="record-settings"');
  assert.ok(primary>=0 && primary<secondary && secondary<workspace && workspace<settings);
  const panel=html.slice(secondary,workspace);
  assert.match(panel,/Карточка клиента/);
  assert.match(panel,/Документы заявки/);
  assert.ok(panel.indexOf('aria-label="Документы заявки"') < panel.indexOf('aria-label="История заявки"'));
  assert.equal((html.match(/aria-label="История заявки"/g)||[]).length,1);
  assert.doesNotMatch(html.slice(workspace,settings),/История заявки|<button[^>]*>История<\/button>/);
  assert.equal((html.match(/aria-label="Карточка клиента"/g)||[]).length,1);
  assert.doesNotMatch(html.slice(workspace,settings),/<button[^>]*>Клиент<\/button>/);
  assert.match(html.slice(settings),/Параметры/);
});
test("document workflow remains available in the existing tab",()=>{
  const html=renderToStaticMarkup(<Deal row={row} c={crm.config} core={core} tab="Документы" go={noop}/>);
  assert.match(html,/Документы заявки/);
  assert.match(html,/class="active">Документы/);
});

test("deal history merges both sources and initially exposes only the latest event",()=>{
  const older = {at:"2026-12-25T10:00:00Z",text:"Старая запись"};
  const newest = {at:"2026-12-27T15:10:33Z",text:"Последнее действие"};
  const middle = {at:"2026-12-26T14:00:00Z",text:"Промежуточное действие"};
  const history = JSON.stringify([newest,older]);
  assert.deepEqual(mergeDealHistory(history,[middle]),[older,middle,newest]);
  const html = renderToStaticMarkup(<DealHistory history={history} log={[middle]}/>);
  assert.match(html,/aria-expanded="false"/);
  assert.match(html,/aria-controls="[^"]+"/);
  assert.match(html,/Последнее действие/);
  assert.doesNotMatch(html,/Старая запись|Промежуточное действие/);
});

test("deal history handles empty and unreadable order histories and preserves CRM events",()=>{
  const event = {at:"2026-12-27T15:10:33Z",text:"Комментарий CRM"};
  assert.deepEqual(mergeDealHistory("bad JSON",[event]),[event]);
  assert.match(renderToStaticMarkup(<DealHistory history="[]" log={[]}/>),/Пока нет действий/);
  const html=renderToStaticMarkup(<DealHistory history="bad JSON" log={[event]}/>);
  assert.match(html,/Комментарий CRM/);
  assert.doesNotMatch(html,/aria-expanded/);
});


test("compact process path preserves the current stage and navigation to work tabs",()=>{
  const html=renderToStaticMarkup(<Deal row={row} c={crm.config} core={core} tab="Оплата" go={noop}/>);
  assert.match(html,/class="crm-path"[^>]*aria-label="Этапы заявки"/);
  assert.equal((html.match(/aria-current="step"/g)||[]).length,1);
  assert.match(html,/class="crm-tabs" aria-label="Разделы заявки"/);
  assert.match(html,/class="active">Оплата/);
  assert.match(html,/История оплаты/);
});

test("equipment deadlines are compact sidebar rows, highlighted before and after expiry, not duplicated in payment editor",()=>{
 const o={...row.o,fiscalExpiresOn:"2027-01-20",warrantyExpiresOn:"2026-12-20"};
 const snapshot={...data,serviceToday:"2026-12-28"};
 const html=renderToStaticMarkup(<DealSidebar data={snapshot} row={{...row,o}} onDocuments={noop} core={core}/>);
 assert.match(html,/aria-label="Сроки ФН и гарантии"/);
 assert.match(html,/data-state="due"[^>]*><span>ФН/);
 assert.match(html,/data-state="expired"[^>]*><span>Гарантия/);
 assert.doesNotMatch(html,/type="date"/);
 const payment=renderToStaticMarkup(<Deal row={row} c={crm.config} core={core} tab="Оплата" go={noop}/>);
 assert.doesNotMatch(payment,/Окончание ФН/);
 const soft=renderToStaticMarkup(<DealSidebar data={snapshot} row={{...row,o:{...o,product:"PayMob для Android"}}} onDocuments={noop}/>);
 assert.doesNotMatch(soft,/Сроки ФН и гарантии/);
});
