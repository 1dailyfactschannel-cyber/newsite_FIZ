import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { Checkout } from "../packages/ui/order-tools";
import { seed } from "./fixtures/seed";
import { commandSchema } from "../apps/core-api/presentation/validation";
import { applyCommand } from "../apps/core-api/application/commands";
import { catalog } from "../apps/core-api/application/catalog";
import type { Core } from "../packages/api-client";
const contact = {type:"createOrder", bankId:"north",bankVersion:1,customer:"Иван Тест",phone:"+7 000 123-45-67",email:"contact@example.test",productId:"pos3",planId:"start",quantity:1,extras:[]};
test("every order checkout has three contact inputs only",()=>{
  const core: Core={data:seed,busy:false,error:"",notice:"",locked:false,signedIn:true,refresh:async()=>{},mutate:async()=>null};
  for(const options of [{fixedProduct:"pos3" as const},{fixedProduct:"softpos" as const},{operator:true},{}]){
    const summary=renderToStaticMarkup(<Checkout core={core} initialBank="north" {...options}/>).split("<aside")[1];
    assert.match(summary,/Имя/);assert.match(summary,/Номер телефона/);assert.match(summary,/Электронная почта/);
    assert.doesNotMatch(summary,/Организация или ИП|Город/);
    assert.equal((summary.match(/<input\b/g)||[]).length,3);
  }
});
test("contact form validates required data and stores them privately in CRM",()=>{
  for(const patch of [{customer:" "},{phone:undefined},{phone:"abc1234567"},{phone:"123"},{email:"invalid"}])assert.equal(commandSchema.safeParse({...contact,...patch}).success,false);
  const s=structuredClone(seed);
  const {id}=applyCommand(s,commandSchema.parse(contact));
  const order=s.orders.find(o=>o.id===id)!;
  assert.equal(order.contactName,contact.customer);
  assert.equal(order.email,contact.email);assert.equal(order.city,"");
  assert.equal(s.crm!.records[id].details.phone,contact.phone);
  assert.ok(!JSON.stringify(catalog(s)).includes(contact.phone));
  applyCommand(s,{type:"invoice",id});
  applyCommand(s,{type:"updatePayment",id,payment:"Оплачено"});
  applyCommand(s,{type:"assignBankTemplate",orderId:id,templateId:"north-1",version:1});
  const doc=s.documents.find(d=>d.orderId===id && d.form?.template.body.includes("{{Город}}"))!;
  assert.ok(doc.form!.fields.some(f=>f.label==="Организация"&&!f.value));
  assert.ok(doc.form!.fields.some(f=>f.label==="Город"&&!f.value));
  applyCommand(s,{type:"fillBankForm",id:doc.id,revision:0,values:doc.form!.fields.map(f=>f.label==="Организация"?"Тестовая компания":f.label==="Город"?"Омск":"Тестовый ответ"),generate:true});
  assert.match(doc.form!.generated!,/Тестовая компания/);assert.match(doc.form!.generated!,/Омск/);
  assert.doesNotMatch(doc.form!.generated!,/Иван Тест/);
});
