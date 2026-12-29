import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "./fixtures/seed";
import { applyCommand } from "../apps/core-api/application/commands";
import { catalog } from "../apps/core-api/application/catalog";
import { commandSchema } from "../apps/core-api/presentation/validation";
const order = { type: "createOrder", bankId: "north", bankVersion: 1, customer: "Тест", email: "bank@example.test", city: "Омск", productId: "pos3", planId: "start", quantity: 1, extras: [] } as const;
const create = (s = structuredClone(seed), bankId = "north") => { const result = applyCommand(s, { ...order, extras: [], bankId }); applyCommand(s, { type: "assignBankTemplates", orderId:result.id, templates:s.bankTemplates.filter(t=>t.bankId===bankId).map(t=>({templateId:t.id,version:t.version})) }); return s; };
test("bank selection is required and versioned", () => {
  const s = structuredClone(seed);
  assert.equal(commandSchema.safeParse({ ...order, bankId: undefined }).success, false);
  assert.throws(() => create(s, "bad"));
  s.banks[0].active = false; assert.throws(() => create(s));
  s.banks[0].active = true;
  assert.throws(() => applyCommand(s, { ...order, extras: [], bankVersion: 9 }));
  assert.equal(s.orders.length, seed.orders.length);
});
test("selected bank templates differ and are frozen when sent", () => {
  const s = create(); const d = s.documents[0]; const bank = structuredClone(s.banks[0]);
  assert.equal(s.documents.filter(d => d.orderId === s.orders[0].id).length, 2);
  applyCommand(s, { type: "saveTemplate", template: { ...s.bankTemplates[0], body: "Новая анкета {{Новое поле}}" } });
  assert.deepEqual(d.form?.bank, bank);
  assert.ok(!s.documents.some(d => d.form?.fields.some(f => f.label === "Новое поле")));
  const orbit = create(structuredClone(seed), "orbit");
  assert.equal(orbit.documents.filter(d => d.orderId === orbit.orders[0].id).length, 1);
  assert.ok(catalog(s).bankTemplates.every(t => t.body === ""));
});
test("form requires generation, explicit demo signing and submission; returns preserve history", () => {
  const s = create(), doc = s.documents[0];
  const ref = () => ({ id: doc.id, revision: doc.form!.revision });
  assert.throws(() => applyCommand(s, { type: "submitBankForm", ...ref() }));
  assert.throws(() => applyCommand(s, { type: "signBankForm", ...ref(), confirmed: true, signer: "Тест" }));
  assert.throws(() => applyCommand(s, { type: "fillBankForm", ...ref(), values: doc.form!.fields.map(() => ""), generate: true }));
  applyCommand(s, { type: "fillBankForm", ...ref(), values: doc.form!.fields.map(() => "<script>тест</script>"), generate: true });
  assert.ok(doc.form!.generated?.includes("<script>тест</script>"));
  assert.throws(() => applyCommand(s, { type: "submitBankForm", ...ref() }));
  applyCommand(s, { type: "signBankForm", ...ref(), confirmed: true, signer: "Тест" });
  assert.throws(() => applyCommand(s, { type: "fillBankForm", ...ref(), values: [], generate: false }));
  assert.throws(() => applyCommand(s, { type: "updateDocument", id: doc.id, status: "Принят", notes: "", fileName: "" }));
  assert.throws(() => applyCommand(s, { type: "reviewBankForm", ...ref(), accept: true, comment: "" }));
  applyCommand(s, { type: "submitBankForm", ...ref() });
  assert.throws(() => applyCommand(s, { type: "reviewBankForm", ...ref(), accept: false, comment: "" }));
  applyCommand(s, { type: "reviewBankForm", ...ref(), accept: false, comment: "Уточнить адрес" });
  assert.equal(doc.form!.previous.length, 1); assert.equal(doc.status, "На доработке");
  applyCommand(s, { type: "fillBankForm", ...ref(), values: doc.form!.fields.map(() => "Новый ответ"), generate: true });
  applyCommand(s, { type: "signBankForm", ...ref(), confirmed: true, signer: "Тест" });
  applyCommand(s, { type: "submitBankForm", ...ref() });
  applyCommand(s, { type: "reviewBankForm", ...ref(), accept: true, comment: "Проверено" });
  assert.equal(doc.status, "Принят");
});
test("stale revisions and activating banks without templates are rejected", () => {
  const s = create(), doc = s.documents[0];
  assert.throws(() => applyCommand(s, { type: "fillBankForm", id: doc.id, revision: 99, values: [], generate: false }));
  assert.throws(() => applyCommand(s, { type: "saveBank", bank: { ...s.banks[0], id: "", version: 0, active: true } }));
  assert.throws(() => applyCommand(s, { type: "saveTemplate", template: { ...s.bankTemplates[0], body: "Неполное {{поле}" } }));
  applyCommand(s, { type: "saveTemplate", template: { ...s.bankTemplates[2], active: false } });
  assert.equal(s.banks.find(b => b.id === "orbit")!.active, false);
});

test("manual dispatch uses current templates, supports unpaid orders and payment never issues documents", () => {
  const s = structuredClone(seed);
  const {id} = applyCommand(s, { ...order, extras: [] });
  const forOrder = () => s.documents.filter(d => d.orderId === id);
  assert.equal(forOrder().length, 0);
  applyCommand(s, { type:"saveTemplate",template:{...s.bankTemplates[0],body:"Новый текст {{Новое поле}}"} });
  const refs = [{templateId:"north-1",version:2},{templateId:"north-2",version:1}];
  assert.throws(()=>applyCommand(s,{type:"assignBankTemplates",orderId:id,templates:[refs[0],{...refs[1],version:99}]}));
  assert.equal(forOrder().length,0);
  assert.throws(()=>applyCommand(s,{type:"assignBankTemplates",orderId:id,templates:[refs[0],{templateId:"orbit-1",version:1}]}));
  assert.equal(forOrder().length,0);
  applyCommand(s,{type:"assignBankTemplates", orderId:id, templates:[refs[0]]});
  const doc = forOrder()[0];
  assert.equal(doc.form!.template.version,2);
  assert.equal(doc.status,"Ожидает заполнения");
  assert.ok(doc.form!.events?.[0].action.includes("отправил"));
  assert.throws(()=>applyCommand(s,{type:"assignBankTemplates",orderId:id,templates:refs}),/уже назначен/);
  assert.equal(forOrder().length,1);
  applyCommand(s,{type:"openBankForm",id:doc.id,revision:0});
  applyCommand(s,{type:"invoice",id});
  applyCommand(s,{type:"updatePayment",id,payment:"Оплачено"});
  applyCommand(s,{type:"updatePayment",id,payment:"Возврат"});
  applyCommand(s,{type:"fillBankForm",id:doc.id,revision:1,values:["Ответ"],generate:true});
  assert.equal(forOrder().length,1);
  applyCommand(s,{type:"assignBankTemplates",orderId:id,templates:[refs[1]]});
  assert.equal(forOrder().length,2);
});

test("folder visibility controls manual dispatch; sent documents survive folder changes", () => {
  const s = structuredClone(seed);
  const {id} = applyCommand(s, { ...order, extras: [] });
  applyCommand(s,{type:"assignBankTemplate",orderId:id,templateId:"north-1",version:1});
  const folder = s.documentSets.find(f => f.bankId === "north")!;
  applyCommand(s, { type: "saveDocumentSet", folder: { ...folder, active: false } });
  assert.equal(s.banks.find(b => b.id === "north")!.active, false);
  assert.equal(catalog(s).bankTemplates.some(t => t.bankId === "north"), false);
  assert.throws(()=>applyCommand(s,{type:"assignBankTemplate",orderId:id,templateId:"north-2",version:1}));
  assert.equal(s.documents.filter(d => d.orderId === id).length,1);
  const foreign = s.documentSets.find(f => f.bankId === "orbit")!;
  assert.throws(() => applyCommand(s, { type: "saveTemplate", template: { ...s.bankTemplates[0], setId: foreign.id } }), /комплект/);
});

test("legacy folders are normalized without changing saved template text", async () => {
  const { normalizeDocumentSets } = await import("../apps/core-api/domain/document-sets");
  const s = structuredClone(seed), body = s.bankTemplates[0].body;
  s.documentSets = []; s.bankTemplates.forEach(t => delete t.setId);
  normalizeDocumentSets(s); normalizeDocumentSets(s);
  assert.equal(s.documentSets.length, 3);
  assert.equal(s.bankTemplates[0].body, body);
  assert.equal(s.bankTemplates[0].setId, "north-onboarding");
});

test("only values are accepted from the customer; body and fields are server-owned", () => {
  const s = create(), doc = s.documents[0], before = doc.form!.template.body;
  const parsed = commandSchema.parse({ type: "fillBankForm", id: doc.id, revision: 0, values: doc.form!.fields.map(() => "Ответ"), generate: true, body: "Подмена", fields: [] });
  applyCommand(s, parsed);
  assert.equal(doc.form!.template.body, before);
  assert.ok(doc.form!.generated?.includes("Ответ"));
  assert.ok(!doc.form!.generated?.includes("Подмена"));
  assert.ok(!doc.form!.generated?.includes("{{"));
});

test("full configuration reaches CRM with all five extras and selected plan", () => {
  const snapshot = structuredClone(seed);
  const request = { ...order, planId: "pro", extras: ["fn", "ofd", "registration", "training", "delivery"] };
  commandSchema.parse({ ...request, phone: "+7 000 000-00-00" });
  applyCommand(snapshot, request);
  const saved = snapshot.orders[0];
  assert.equal(saved.amount, 56700);
  assert.match(saved.plan, /Профи/);
  assert.equal(saved.services.split(", ").length, 5);
  assert.match(saved.services, /Обучение кассиров/);
});

test("bank draft and setup guidance use the same eligibility as publication", async () => {
  const { bankSetup } = await import("../packages/contracts/banking");
  const s = structuredClone(seed);
  const {id} = applyCommand(s, {type:"saveBank", bank:{id:"", name:"Новый банк", rate:"1%", settlement:"1 день", terms:"Условия", version:0, active:false}});
  const bank = () => s.banks.find(b=>b.id===id)!;
  assert.equal(bankSetup(s,id)?.kind,"new-set");
  assert.equal(catalog(s).banks.some(b=>b.id===id),false);
  assert.throws(()=>applyCommand(s,{type:"saveBank",bank:{...bank(),active:true}}));
  const {id:setId} = applyCommand(s,{type:"saveDocumentSet",folder:{id:"",bankId:id,name:"Комплект",active:true,version:0}});
  assert.equal(bankSetup(s,id)?.kind,"new-template");
  const {id:templateId} = applyCommand(s,{type:"saveTemplate",template:{id:"",bankId:id,setId,title:"Анкета",body:"{{Адрес точки}}",active:false,version:0}});
  const step = bankSetup(s,id);
  assert.equal(step?.kind,"enable-template");
  if(step?.kind==="enable-template") assert.equal(step.template.id, templateId);
  applyCommand(s,{type:"saveTemplate",template:{...s.bankTemplates.find(t=>t.id===templateId)!,active:true}});
  assert.equal(bankSetup(s,id),null);
  applyCommand(s,{type:"saveBank",bank:{...bank(),active:true}});
  assert.equal(catalog(s).banks.some(b=>b.id===id),true);
  applyCommand(s,{type:"saveDocumentSet",folder:{...s.documentSets.find(f=>f.id===setId)!,active:false}});
  assert.equal(bankSetup(s,id)?.kind,"enable-set");
  assert.equal(catalog(s).banks.some(b=>b.id===id),false);
});
