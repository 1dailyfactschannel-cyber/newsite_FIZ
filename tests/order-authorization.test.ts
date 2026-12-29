import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "./fixtures/seed";
import { commandSchema } from "../apps/core-api/presentation/validation";
import { permitted, project } from "../apps/core-api/application/access";
import { applyCommand } from "../apps/core-api/application/commands";
import type { Identity } from "../packages/contracts/identity";
import type { Command } from "../packages/contracts";

const client: Identity = { id:"client-a", role:"customer", email:"login-a@example.test", mustChange:false };
const other: Identity = { id:"client-b", role:"customer", email:"login-b@example.test", mustChange:false };
const service: Identity = { id:"service-a", role:"service", email:"service@example.test", mustChange:false };
const admin: Identity = { id:"admin-a", role:"admin", email:"admin@example.test", mustChange:false };
function order(email: string): Extract<Command,{type:"createOrder"}> {
  return {type:"createOrder",requestId:crypto.randomUUID(),bankId:"north",bankVersion:1,customer:"Контакт клиента",phone:"+79990000001",email,productId:"pos3",planId:"start",quantity:1,extras:[]};
}
test("a customer can submit their order with a different contact email; only their account owns the order", () => {
  const data = structuredClone(seed);
  // A contact may coincide with another account's login. It must not attach to that account.
  const second = applyCommand(data,order(other.email),other);
  const c = order(other.email);
  const parsed = commandSchema.parse({...c, accountId:other.id, customerId:"injected"});
  assert.ok(!("accountId" in parsed) && !("customerId" in parsed));
  assert.equal(permitted(data,client,parsed),true);
  assert.equal(permitted(data,service,parsed),false);
  assert.equal(permitted(data,client,{...c,source:"CRM"}),false);
  assert.equal(permitted(data,client,{...c,initialColumn:"work"}),false);
  const {id} = applyCommand(data,parsed,client);
  const saved = data.orders.find(o=>o.id===id)!;
  assert.equal(saved.email,other.email);
  assert.equal(data.crm?.records[id].details.phone,c.phone);
  applyCommand(data,{type:"invoice",id},admin);
  assert.equal(data.ops?.invoices.find(i=>i.order===id)?.snapshot?.email,other.email);
  const owner=data.customers.find(x=>x.id===saved.customerId)!;
  assert.equal(owner.accountId,client.id);
  assert.equal(owner.email,client.email);
  assert.ok(project(data,admin).orders.some(o=>o.id===id));
  assert.ok(project(data,client).orders.some(o=>o.id===id));
  assert.ok(!project(data,other).orders.some(o=>o.id===id));
  assert.ok(!project(data,client).orders.some(o=>o.id===second.id));
  assert.equal(permitted(data,other,{type:"setFiscalReminder",id,days:30}),false);
  // Resume/retry is account-scoped, even if contact is edited.
  assert.deepEqual(applyCommand(data,{...c,email:"corrected@example.test"},client),{id});
  const otherResult=applyCommand(data,c,other);
  assert.notEqual(otherResult.id,id);
  assert.equal(data.orders.filter(o=>o.applicationRequestId===c.requestId).length,2);
});
test("an old customer with the login email is linked safely without losing previous orders", () => {
  const data=structuredClone(seed);
  const old=applyCommand(data,order(client.email),admin);
  const current=applyCommand(data,order("contact@example.test"),client);
  const a=data.orders.find(o=>o.id===old.id)!;
  const b=data.orders.find(o=>o.id===current.id)!;
  assert.equal(a.customerId,b.customerId);
  assert.equal(data.customers.find(c=>c.id===a.customerId)?.accountId,client.id);
  assert.ok(project(data,client).orders.some(o=>o.id===old.id));
  assert.ok(project(data,client).orders.some(o=>o.id===current.id));
});

test("manual dispatch before payment is admin-only and the received form belongs to the order owner", () => {
  const data = structuredClone(seed);
  const {id} = applyCommand(data,order(other.email),client);
  const cmd:Command = {type:"assignBankTemplates",orderId:id,templates:[{templateId:"north-1",version:1}]};
  assert.equal(permitted(data,admin,cmd),true);
  for (const actor of [client,other,service]) assert.equal(permitted(data,actor,cmd),false);
  applyCommand(data,commandSchema.parse(cmd),admin);
  const doc = data.documents.find(d=>d.orderId===id)!;
  assert.ok(project(data,client).documents.some(d=>d.id===doc.id));
  assert.ok(!project(data,other).documents.some(d=>d.id===doc.id));
  const open:Command = {type:"openBankForm",id:doc.id,revision:0};
  assert.equal(permitted(data,client,open),true);
  assert.equal(permitted(data,other,open),false);
  for (const actor of [admin,service]) {
    assert.equal(permitted(data,actor,open),false);
    assert.equal(permitted(data,actor,{type:"signBankForm",id:doc.id,revision:0,signer:"Клиент",confirmed:true}),false);
    assert.equal(permitted(data,actor,{type:"submitBankForm",id:doc.id,revision:0}),false);
  }
  const review:Command={type:"reviewBankForm",id:doc.id,revision:0,accept:true,comment:""};
  assert.equal(permitted(data,admin,review),true);
  assert.equal(permitted(data,client,review),false);
  applyCommand(data,open,client);
  assert.equal(doc.status,"Заполняется");
  data.orders.find(o=>o.id===id)!.stage="Отменён";
  assert.equal(permitted(data,client,open),false);
  assert.throws(()=>applyCommand(data,{type:"assignBankTemplate",orderId:id,templateId:"north-2",version:1},admin),/отменена/);
});
