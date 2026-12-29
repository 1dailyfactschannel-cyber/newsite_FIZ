import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { seed } from "./fixtures/seed";
import { applyCommand } from "../apps/core-api/application/commands";
import { catalog } from "../apps/core-api/application/catalog";
import { project, permitted } from "../apps/core-api/application/access";
import { catalogRevision, productPlans, publicProducts } from "../packages/contracts/catalog";
import { Checkout } from "../packages/ui/order-tools";
import type { Core } from "../packages/api-client";
import type { Command } from "../packages/contracts";

const customer={id:"customer-catalog",email:"catalog@example.test",role:"customer" as const,mustChange:false};
const request=(revision:number,overrides:Partial<Extract<Command,{type:"createOrder"}>>={}):Extract<Command,{type:"createOrder"}>=>({
  type:"createOrder",requestId:crypto.randomUUID(),bankId:"north",bankVersion:1,catalogRevision:revision,
  customer:"Тест",phone:"+79990000001",email:customer.email,productId:"pos3",planId:"start",quantity:1,extras:[],...overrides
});
test("catalog version rejects stale new orders and preserves prior order price and idempotent retry",()=>{
  const s=structuredClone(seed);
  const c=request(catalogRevision(s));
  const {id}=applyCommand(s,c,customer);
  const original=s.orders.find(o=>o.id===id)!.amount;
  applyCommand(s,{type:"saveCatalogItem",id:"pos3",price:76543,active:true,revision:0});
  assert.equal(catalogRevision(s),1);
  assert.throws(()=>applyCommand(s,request(0),customer),/Условия каталога изменились/);
  assert.throws(()=>applyCommand(s,{type:"saveCatalogItem",id:"pos3",price:100,active:true,revision:0}),/Условия каталога изменились/);
  assert.equal(applyCommand(s,c,customer).id,id);
  const next=applyCommand(s,request(1),customer).id;
  assert.equal(s.orders.find(o=>o.id===id)!.amount,original);
  assert.equal(s.orders.find(o=>o.id===next)!.amount,76543);
});
test("hidden product, service and restricted tariff are unavailable in every customer projection and server",()=>{
  const s=structuredClone(seed);
  const hide={type:"saveCatalogItem" as const,id:"softpos",price:4900,active:false,revision:0};
  assert.equal(permitted(s,customer,hide),false);
  applyCommand(s,hide);
  applyCommand(s,{type:"saveCatalogItem",id:"training",price:1500,active:false,revision:1});
  applyCommand(s,{type:"savePlan",id:"start",version:1,name:"Старт",price:990,description:"Только SoftPOS",features:"",active:true,products:["softpos"]});
  applyCommand(s,{type:"savePlan",id:"pro",version:1,name:"Профи",price:3990,description:"Черновик",features:"",active:false});
  const data=catalog(s);
  assert.deepEqual(publicProducts(data).map(p=>p.id),["pos3"]);
  assert.deepEqual(productPlans(data,"pos3").map(p=>p.id),["business"]);
  assert.equal(data.pricing?.softpos,undefined);
  assert.equal(data.pricing?.training,undefined);
  assert.equal(project(s,customer).catalogRevision,data.catalogRevision);
  assert.deepEqual(project(s,customer).plans,data.plans);
  assert.throws(()=>applyCommand(s,request(4,{productId:"softpos"}),customer),/Продукт больше недоступен/);
  assert.throws(()=>applyCommand(s,request(4),customer),/Тариф больше недоступен/);
  assert.throws(()=>applyCommand(s,request(4,{planId:"business",extras:["training"]}),customer),/услуга больше недоступна/);
  const core:Core={data,busy:false,error:"",notice:"",locked:false,signedIn:true,refresh:async()=>{},mutate:async()=>null};
  const html=renderToStaticMarkup(<Checkout core={core} initialPlan="start" initialBank="north" initialExtras={["training"]}/>);
  assert.doesNotMatch(html,/\/catalog\/softpos|Только SoftPOS|Черновик/);
  assert.match(html,/Убрать недоступные услуги/);
  assert.match(html,/<button[^>]*disabled[^>]*>Отправить заявку/);
});
