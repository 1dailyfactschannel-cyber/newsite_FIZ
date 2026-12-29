import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "./fixtures/seed";
import { applyCommand } from "../apps/core-api/application/commands";
import { catalog } from "../apps/core-api/application/catalog";
import { commandSchema } from "../apps/core-api/presentation/validation";
const order = { type: "createOrder", bankId: "north", bankVersion: 1, customer: "Тест", email: "bank@example.test", city: "Омск", productId: "pos3", planId: "start", quantity: 1, extras: [] } as const;
const create = (s = structuredClone(seed), bankId = "north") => { const result = applyCommand(s, { ...order, extras: [], bankId }); applyCommand(s, { type: "invoice", id: result.id }); applyCommand(s, { type: "updatePayment", id: result.id, payment: "Оплачено" }); return s; };
test("bank selection is required and versioned", () => {
  const s = structuredClone(seed);
  assert.equal(commandSchema.safeParse({ ...order, bankId: undefined }).success, false);
  assert.throws(() => create(s, "bad"));
  s.banks[0].active = false; assert.throws(() => create(s));
  s.banks[0].active = true;
  assert.throws(() => applyCommand(s, { ...order, extras: [], bankVersion: 9 }));
  assert.equal(s.orders.length, seed.orders.length);
});
test("bank packages differ and are frozen for each order", () => {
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

test("documents are released once after payment with the template frozen at order time", () => {
  const s = structuredClone(seed);
  const result = applyCommand(s, { ...order, extras: [] });
  assert.equal(s.documents.filter(d => d.orderId === result.id).length, 0);
  applyCommand(s, { type: "invoice", id: result.id });
  const snapshot = structuredClone(s.orders[0].bankTemplates);
  applyCommand(s, { type: "saveTemplate", template: { ...s.bankTemplates[0], body: "Изменённый текст {{Новое поле}}" } });
  applyCommand(s, { type: "updatePayment", id: result.id, payment: "Оплачено" });
  const documents = s.documents.filter(d => d.orderId === result.id);
  assert.deepEqual(documents.map(d => d.form!.template), snapshot);
  applyCommand(s, { type: "updatePayment", id: result.id, payment: "Оплачено" });
  assert.equal(s.documents.filter(d => d.orderId === result.id).length, documents.length);
  applyCommand(s, { type: "updatePayment", id: result.id, payment: "Возврат" });
  const doc = documents[0];
  assert.throws(() => applyCommand(s, { type: "fillBankForm", id: doc.id, revision: 0, values: doc.form!.fields.map(() => "Ответ"), generate: true }), /оплаты/);
  applyCommand(s, { type: "updatePayment", id: result.id, payment: "Оплачено" });
  assert.equal(s.documents.filter(d => d.orderId === result.id).length, documents.length);
});

test("folder visibility controls new orders; frozen packages survive folder changes", () => {
  const s = structuredClone(seed);
  const result = applyCommand(s, { ...order, extras: [] });
  applyCommand(s, { type: "invoice", id: result.id });
  const folder = s.documentSets.find(f => f.bankId === "north")!;
  applyCommand(s, { type: "saveDocumentSet", folder: { ...folder, active: false } });
  assert.equal(s.banks.find(b => b.id === "north")!.active, false);
  assert.equal(catalog(s).bankTemplates.some(t => t.bankId === "north"), false);
  applyCommand(s, { type: "updatePayment", id: result.id, payment: "Оплачено" });
  assert.equal(s.documents.filter(d => d.orderId === result.id).length, 2);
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
