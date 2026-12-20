import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "../apps/core-api/infrastructure/seed";
import { applyCommand } from "../apps/core-api/application/commands";
import { commandSchema } from "../apps/core-api/presentation/validation";
import { catalog } from "../apps/core-api/application/catalog";
import { balances, ops, tasks, type Work } from "../packages/contracts/operations";
import { defaults } from "../packages/contracts/crm";
import { timedEvents } from "../packages/contracts/crm-view";

function setup() {
  const s = structuredClone(seed);
  const run = (input: unknown) => applyCommand(s, commandSchema.parse(input));
  return { s, run };
}
const task: Work = {
  body: "Проверка", who: "me", due: "", repeat: "Нет",
  steps: [], parent: "", watch: [], link: "",
};
test("Independent tasks enforce parent completion and reject stale edits", () => {
  const {s,run}=setup();
  const create = {type:"taskSave",id:"",stamp:"",data:task};
  run(create);
  const parent = tasks(s)[0];
  const finish = {type:"taskState",id:parent.id,stamp:parent.stamp,state:"Выполнено"};
  run({...create,data:{...task,parent:parent.id}});
  assert.throws(()=>run(finish),/подзадачи/);
  const child=tasks(s)[0];
  run({...finish,id:child.id,stamp:child.stamp});
  run(finish);
  assert.throws(()=>run(finish),/изменилась/);
  assert.equal(tasks(s).filter(x=>x.done).length,2);
  assert.equal(catalog(s).ops,undefined);
});
test("CRM and task views share checklist and completion guards",()=>{
  const {s,run}=setup(), id=s.orders[0].id;
  run({type:"taskSave",id:"",stamp:"",data:{...task,link:"deals/"+id,steps:[{name:"Акт",done:false}]}});
  const item=tasks(s)[0];
  assert.equal(ops(s).tasks.length,0);
  assert.throws(()=>run({type:"finishCRM",id,itemId:item.id}),/чек-лист/);
  assert.equal(tasks(s)[0].done,false);
});
test("Stock transfers conserve value and shipping respects paid quantity",()=>{
  const {s,run}=setup(),o=s.orders[0];
  const data={kind:"Приход",sku:o.product,qty:4,warehouse:"А",to:"",order:"",cost:150};
  run({type:"stockMove",data});
  run({type:"stockMove",data:{...data,kind:"Перемещение",qty:2,to:"Б"}});
  const ship={type:"stockMove",data:{...data,kind:"Отгрузка",warehouse:"Б",qty:1,order:o.id}};
  run(ship);
  assert.equal(balances(ops(s).movements).reduce((n,x)=>n+x.value,0),450);
  assert.throws(()=>run({...ship,data:{...ship.data,qty:3}}),/Недостаточно/);
  assert.throws(()=>run({...ship,data:{...ship.data,order:s.orders[1].id}}),/оплаченная/);
});
test("Invoices are unique, payments recorded once per change",()=>{
  const {s,run}=setup(),id=s.orders[1].id;
  run({type:"invoice",id});
  const invoice = ops(s).invoices[0];
  const original = s.orders[1].amount;
  s.orders[1].amount = original + 500;
  assert.equal(invoice.snapshot?.amount, original);
  assert.throws(()=>run({type:"invoice",id}),/уже создан/);
  for(const payment of ["Оплачено","Оплачено","Возврат"]) run({type:"updatePayment",id,payment});
  assert.equal(ops(s).payments.length,2);
});
test("Moving back needs the current stamp and cannot repeat",()=>{
  const {s,run}=setup(),id=s.orders[1].id;
  run({type:"moveCRM",id,column:"s1"});
  const undo={type:"undoStage",id,stamp:s.crm!.records[id].undo!.stamp};
  run(undo);
  assert.equal(s.orders[1].stage,"Новая заявка");
  assert.throws(()=>run(undo));
});
test("Timed automation fires once per renewal date",()=>{
  const {s,run}=setup(),config=defaults();
  s.orders[0].nextBillingOn=new Date(Date.now()+86400000).toISOString();
  config.rules.push({name:"Продление",id:"renew",event:"Продление подписки",field:"source",value:"",action:"Добавить задачу",target:"Позвонить",enabled:true});
  run({type:"configureCRM",version:0,config});
  assert.ok(timedEvents(s,Date.now()).length);
  run({type:"runTimers"});
  assert.equal(timedEvents(s,Date.now()).length,0);
  assert.equal(tasks(s).filter(t=>t.link==="deals/"+s.orders[0].id).length,1);
});
test("Renewals clamp month end, preserve revenue and reject replay", () => {
  const {s,run}=setup();
  const o=s.orders[0];
  o.nextBillingOn="2027-01-31";
  o.monthlyPrice=1990;
  const payment={type:"renew",id:o.id,date:o.nextBillingOn};
  run(payment);
  assert.equal(o.nextBillingOn,"2027-02-28");
  assert.equal(ops(s).payments[0].amount,1990);
  assert.throws(()=>run(payment));
});
test("Stage changes with automation cannot be undone without addressing side effects",()=>{
  const {s,run}=setup(),id=s.orders[1].id,config=defaults();
  config.rules.push({name:"Проверка",id:"onmove",event:"Этап изменён",field:"source",value:"",action:"Добавить задачу",target:"Согласовать",enabled:true});
  run({type:"configureCRM",version:0,config});
  run({type:"moveCRM",id,column:"s1"});
  assert.equal(s.crm!.records[id].undo,undefined);
  assert.equal(tasks(s).filter(t=>t.link==="deals/"+id).length,1);
});
test("Rescheduling and reopening require a reason and keep history",()=>{
  const {s,run}=setup();
  run({type:"taskSave",id:"",stamp:"",data:task});
  const t=tasks(s)[0];
  const edit={type:"taskSave",id:t.id,stamp:t.stamp,data:{...task,due:"2026-12-19T10:00:00Z"}};
  assert.throws(()=>run(edit),/причину/);
  run({...edit,reason:"Клиент перенёс встречу"});
  const finish={type:"taskState",id:t.id,stamp:tasks(s)[0].stamp,state:"Выполнено"};
  run(finish);
  const reopen={...finish,stamp:tasks(s)[0].stamp,state:"В работе"};
  assert.throws(()=>run(reopen),/причину/);
  run({...reopen,reason:"Дополнительная проверка"});
  assert.equal(tasks(s)[0].done,false);
  assert.equal(tasks(s)[0].changes?.length,2);
});

test("Partial receipts are bounded and replay safe; legacy payment cannot override settlement",()=>{
  const {s,run}=setup(), o=s.orders[1], amount=o.amount;
  const pay={type:"settleOrder",id:o.id,kind:"Приход",amount:100,reference:"a"};
  run(pay);
  assert.equal(o.payment,"Не оплачено");
  assert.equal(ops(s).settlements?.[o.id],100);
  assert.throws(()=>run(pay),/номером/);
  assert.throws(()=>run({...pay,reference:"b",amount}),/превышает/);
  assert.throws(()=>run({type:"updatePayment",id:o.id,payment:"Оплачено"}),/Финансы/);
  run({...pay,reference:"b",amount:amount-100});
  assert.equal(o.payment,"Оплачено");
  run({...pay,reference:"r",kind:"Возврат",amount:100});
  assert.equal(o.payment,"Не оплачено");
  assert.equal(ops(s).settlements?.[o.id],amount-100);
});
test("Device passports enforce unique serial and known owner",()=>{
  const {s,run}=setup(), data={customerId:s.customers[0].id,model:"Касса",serial:"TEST-UNIQUE",location:"Точка",version:"1",warranty:"2027-12-20",status:"Назначено"};
  run({type:"saveDevice",id:"",data});
  const d=s.devices[0];
  assert.equal(d.customerId,data.customerId);
  assert.throws(()=>run({type:"saveDevice",id:"",data}),/Серийный/);
  assert.throws(()=>run({type:"saveDevice",id:d.id,data:{...data,serial:"OTHER"}}),/неизменяем/);
  run({type:"saveDevice",id:d.id,data:{...data,status:"В ремонте"}});
  assert.equal(d.history?.length,2);
});
test("Customer linking preserves source records and prevents cycles",()=>{
  const {s,run}=setup(), [a,b]=s.customers;
  run({type:"linkCustomer",id:a.id,target:b.id});
  assert.equal(ops(s).customerAliases?.[a.id],b.id);
  assert.ok(s.customers.some(c=>c.id===a.id));
  assert.throws(()=>run({type:"linkCustomer",id:b.id,target:a.id}),/основные/);
});
test("Workflow supports AND and OR conditions",()=>{
  const {s,run}=setup(),config=defaults(),o=s.orders[1];
  config.rules.push({id:"multi",name:"Условия",event:"Этап изменён",field:"source",value:"",action:"Добавить задачу",target:"Позвонить",enabled:true,matchAll:true,conditions:[{field:"source",op:"=",value:"Сайт"},{field:"customer",op:"=",value:"Не существует"}]});
  run({type:"configureCRM",version:0,config});
  run({type:"moveCRM",id:o.id,column:"s1"});
  assert.equal(tasks(s).filter(t=>t.link==="deals/"+o.id).length,0);
});
test("Staff configuration rejects missing roles and departments",()=>{
  const {run}=setup(),config=defaults();
  config.people[1].role="Нет роли";
  assert.throws(()=>run({type:"configureCRM",version:0,config}),/отдел и роль/);
});
test("Staff transfer moves assigned deals and unfinished work",()=>{
  const {s,run}=setup(), config=defaults(),o=s.orders[0];
  run({type:"configureCRM",version:0,config});
  s.crm!.records[o.id].details.owner="u1";
  run({type:"taskSave",id:"",stamp:"",data:{...task,who:"u1",link:"deals/"+o.id}});
  run({type:"transferStaff",source:"u1",target:"u2"});
  assert.equal(s.crm!.records[o.id].details.owner,"u2");
  assert.equal(tasks(s).find(t=>t.link==="deals/"+o.id)?.who,"u2");
});
