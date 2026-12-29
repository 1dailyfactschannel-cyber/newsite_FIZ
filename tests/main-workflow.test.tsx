import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {seed} from "./fixtures/seed";
import {applyCommand} from "../apps/core-api/application/commands";
import {commandSchema} from "../apps/core-api/presentation/validation";
import {formsReviewed} from "../packages/contracts/crm-view";
import {orderForms, OrderForms} from "../apps/customer-portal/order-documents";
import {InvoiceSummary} from "../packages/ui/invoice-summary";
import {BankDocument} from "../packages/ui/bank-document";
import type {Core} from "../packages/api-client";
import type {Command} from "../packages/contracts";

for(const productId of ["pos3","softpos"]) test("сквозной оплаченный заказ: " + productId, () => {
  const data = structuredClone(seed);
  const run = (c:Command) => applyCommand(data, c);
  const {id} = run({type:"createOrder", bankId:"north",bankVersion:1,productId,planId:"start",customer:"Тестовый клиент",email:"scenario@example.test",phone:"+7 000 000-00-00",quantity:1,extras:[]});
  const order=data.orders.find(o=>o.id===id)!;
  const core:Core={data,busy:false,error:"",notice:"",locked:false,signedIn:true,refresh:async()=>{},mutate:async()=>null};
  const move=(column:string)=>run({type:"moveCRM",id,column});
  for(const column of ["s1","s2","s3"]) move(column);
  assert.throws(()=>run({type:"updatePayment",id,payment:"Оплачено"}),/счёт/);
  assert.throws(()=>run({type:"settleOrder",id,kind:"Приход",amount:1,reference:"test-1"}),/счёт/);
  assert.equal(orderForms(core,[order]).length,0);
  assert.throws(()=>run({type:"assignBankTemplate",orderId:id,templateId:"north-1",version:1}),/оплаты/);
  run({type:"invoice",id});
  assert.match(renderToStaticMarkup(<InvoiceSummary order={order} core={core}/>), /INV-/);
  run({type:"settleOrder",id,kind:"Приход",amount:1,reference:"test-2"});
  assert.equal(orderForms(core,[order]).length,0);
  run({type:"settleOrder",id,kind:"Приход",amount:order.amount-1,reference:"test-3"});
  move("bank0");
  const docs = orderForms(core,[order]);
  assert.equal(docs.length,2);
  assert.match(renderToStaticMarkup(<OrderForms forms={docs} onOpen={()=>{}}/>), /Анкета торговой точки/);
  assert.throws(()=>move("bank2"),/проверьте/);
  const bankStatus=(bankStatus:string)=>{const r=data.crm!.records[id];return run({type:"editCRM",id,revision:r.revision,details:{...r.details,bankStatus},reason:"Тест"});};
  assert.throws(()=>bankStatus("На проверке"),/примите/);
  // A new library template may be issued after payment, outside the frozen package.
  const template={...data.bankTemplates[0],id:"",version:0,title:"Анкета клиента",body:"Имя: {{ФИО}}\nТелефон: {{Телефон}}",purpose:"questionnaire" as const};
  const t=run({type:"saveTemplate",template}).id;
  assert.ok(commandSchema.safeParse({type:"assignBankTemplate",orderId:id,templateId:t,version:1}).success);
  run({type:"assignBankTemplate",orderId:id,templateId:t,version:1});
  assert.throws(()=>run({type:"assignBankTemplate",orderId:id,templateId:t,version:1}),/уже назначен/);
  assert.throws(()=>run({type:"assignBankTemplate",orderId:id,templateId:"orbit-1",version:1}));
  for(const doc of orderForms(core,[order])) {
    const f=doc.form!;
    const cmd=(c:Omit<Extract<Command,{type:"saveBankField"}>,"id"|"revision">)=>run({...c,id:doc.id,revision:f.revision});
    const ref=()=>({id:doc.id,revision:f.revision});
    assert.match(renderToStaticMarkup(<BankDocument doc={doc} core={core} onClose={()=>{}}/>),/>Заполнить</);
    run({type:"openBankForm",...ref()});
    cmd({type:"saveBankField",value:"Тестовый черновик",direction:"stay"});
    assert.equal(f.currentStep,0);
    for(const field of f.fields) cmd({type:"saveBankField",value:"Тест: "+field.label,direction:"next"});
    run({type:"fillBankForm",...ref(),values:f.fields.map(x=>x.value),generate:true});
    if(f.template.purpose!=="questionnaire") run({type:"signBankForm",...ref(),confirmed:true,signer:"Тест"});
    run({type:"submitBankForm",...ref()});
    assert.throws(()=>run({type:"fillBankForm",...ref(),values:f.fields.map(x=>x.value),generate:true}));
    run({type:"reviewBankForm",...ref(),accept:true,comment:"Проверено"});
  }
  assert.ok(formsReviewed(data,id));
  move("bank1"); move("bank2");
  bankStatus("На проверке"); bankStatus("Одобрено");
  const final=run({type:"publishFinalDocument",orderId:id,title:"Соглашение об услугах",file:{kind:"agreement",url:"/api/media/abcd",name:"agreement.pdf"}}).id;
  assert.equal(data.documents.find(d=>d.id===final)?.finalFile?.kind,"agreement");
  run({type:"settleOrder",id,kind:"Возврат",amount:order.amount,reference:"test-4"});
  assert.equal(orderForms(core,[order]).length,0);
  assert.ok(data.documents.find(d=>d.id===final)?.finalFile);
});

test("повторная отправка после входа не дублирует заявку", () => {
  const data=structuredClone(seed), requestId=crypto.randomUUID();
  const c:Command={type:"createOrder",requestId,bankId:"north",bankVersion:1,productId:"pos3",planId:"start",customer:"Демо",email:"resume@example.test",phone:"+7 000 000-00-00",quantity:1,extras:[]};
  const first=applyCommand(data,c);
  assert.deepEqual(applyCommand(data,c),first);
  assert.equal(data.orders.filter(o=>o.applicationRequestId===requestId).length,1);
});
