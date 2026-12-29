import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {seed,fixtureDefaults} from "./fixtures/seed";
import {getCRM,record,rowFor} from "../packages/contracts/crm-view";
import {ops} from "../packages/contracts/operations";
import {reportData,reportRange,lineDurations} from "../packages/contracts/reporting";
import {Reports} from "../apps/admin-portal/operations/reports";
import {reportWorkbook} from "../apps/admin-portal/operations/report-export";
import type {Core} from "../packages/api-client";
const now=Date.parse("2026-12-28T12:00:00Z");
const period={from:"2026-12-28",to:"2026-12-28"};
function setup(){
  const s=structuredClone(seed),crm=getCRM(s);
  crm.config=fixtureDefaults();crm.config.timezone="Europe/Moscow";
  s.crm=crm;s.ops=ops(s);s.ops.payments=[];s.ops.invoices=[];s.ops.movements=[];
  s.orders=s.orders.slice(0,2);
  const [old,newer]=s.orders;
  old.created="2026-12-01T10:00:00Z";old.stage="Завершён";
  newer.created="2026-12-27T22:00:00Z";newer.stage="Отменён";
  crm.records=Object.fromEntries(s.orders.map(o=>[o.id,record(o,crm.config)]));
  crm.records[old.id].details.owner="u1";crm.records[newer.id].details.owner="u2";
  crm.records[newer.id].visited=[0,1,3,8];crm.records[newer.id].loss="Цена";
  s.ops.payments=[
    {order:old.id,at:"2026-12-27T22:01:00Z",amount:123.45,status:"Поступление",source:"manual"},
    {order:old.id,at:"2026-12-28T01:00:00Z",amount:23.45,status:"Возврат",source:"manual"},
    {order:newer.id,at:"2026-12-28T02:00:00Z",amount:555,status:"Тестовая онлайн-оплата",source:"demo"},
    {order:old.id,at:"2026-12-28T03:00:00Z",amount:90,status:"Подписка",source:"subscription"},
    {order:old.id,at:"2026-12-27T20:59:59Z",amount:999,status:"Поступление",source:"manual"},
  ];
  crm.operators={history:[],assignments:[{orderId:newer.id,employeeId:"u1",employeeName:"Сотрудник 1",at:"2026-12-28T01:00:00Z",waitMinutes:180}]};
  return {s,rows:s.orders.map(o=>rowFor(s,o,crm,now)),old,newer};
}
test("cohort dates and event dates differ; period respects Moscow midnight, refunds and test segregation",()=>{
  const {s,rows,newer}=setup(),d=reportData(s,rows,period,now)!;
  assert.deepEqual(d.cohort.map(r=>r.o.id),[newer.id]);
  assert.equal(d.lost.length,1);assert.equal(d.funnel[3].reached,1);assert.equal(d.funnel[4].reached,0);
  assert.deepEqual(d.money,{received:123.45,refunds:23.45,demoReceived:555,demoRefunds:0,subscriptions:90});
  assert.equal(d.daily.length,1);assert.equal(d.daily[0].orders,1);
  assert.equal(reportData(s,rows,period,now,"u1")!.money.received,123.45);
  assert.equal(reportData(s,rows,period,now,"u1")!.cohort.length,0);
  assert.equal(reportData(s,rows,period,now,"u1")!.people[0].assigned,1);
  assert.equal(reportData(s,rows,period,now,"u2")!.people[0].assigned,0);
  assert.equal(reportData(s,rows,{from:"2026-12-29",to:"2026-12-28"},now),null);
});
test("line duration clips start/end and does not invent time before the first event; local DST date is 23 hours",()=>{
  const start=Date.parse("2026-12-28T00:00:00Z"),end=start+4*3600000;
  assert.deepEqual(lineDurations([{at:new Date(start+3600000).toISOString(),status:"online"},{at:new Date(start+2*3600000).toISOString(),status:"break"}],start,end),{unknown:3600000,online:3600000,break:7200000,offline:0});
  assert.deepEqual(lineDurations([{at:new Date(start-3600000).toISOString(),status:"online"}],start,end),{online:14400000,unknown:0,break:0,offline:0});
  const dst=reportRange({from:"2026-03-29",to:"2026-03-29"},"Europe/Berlin",Date.parse("2026-04-01"))!;
  assert.equal(dst.end-dst.start,23*3600000);
});
test("report pages render actual tables, export numeric values and XML namespace safely",()=>{
  const {s,rows}=setup();
  const core:Core={data:s,locked:false,signedIn:true,busy:false,error:"",notice:"",refresh:async()=>{},mutate:async()=>null};
  const team=renderToStaticMarkup(<Reports rows={rows} core={core} page="reports-team" now={now}/>);
  assert.match(team,/Время на линии/);assert.match(team,/Автоназначено/);assert.match(team,/История распределения/);
  const finance=renderToStaticMarkup(<Reports rows={rows} core={core} page="reports-finance" now={now}/>);
  assert.match(finance,/Тестовые поступления/);assert.match(finance,/Доход от подписок/);assert.match(finance,/Excel · XML/);
  const xml=reportWorkbook([{title:'A & "B"',head:["Показатель"],values:[[123.45],["=1+1 < &"]]}]);
  assert.match(xml,/xmlns:ss=/);assert.match(xml,/A &amp; &quot;B&quot;/);assert.match(xml,/ss:Type="Number">123.45/);assert.match(xml,/ss:Type="String">=1\+1 &lt; &amp;/);
});
