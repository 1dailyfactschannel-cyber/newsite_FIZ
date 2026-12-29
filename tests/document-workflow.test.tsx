import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { seed } from "./fixtures/seed";
import { applyCommand } from "../apps/core-api/application/commands";
import { DocumentDetail, SendDocument } from "../packages/ui/order-tools";
import { BankDocument } from "../packages/ui/bank-document";
import { bankFormActivity } from "../packages/contracts/banking";
import { makeDocx, markTemplateField } from "../packages/documents/word";
import { unzipSync, strFromU8 } from "fflate";
import type { Core } from "../packages/api-client";
const setup = () => {
  const data = structuredClone(seed);
  const { id } = applyCommand(data, { type: "createOrder", bankId: "north", bankVersion: 1, productId: "pos3", planId: "start", customer: "Тест", email: "test@example.test", city: "Омск", quantity: 1, extras: [] });
  applyCommand(data, { type: "invoice", id });
  applyCommand(data, { type: "updatePayment", id, payment: "Оплачено" });
  applyCommand(data, {type:"assignBankTemplate", orderId:id, templateId:"north-1", version:1});
  const doc = data.documents[0];
  const core: Core = { data, busy: false, error: "", notice: "", locked: false, signedIn: true, refresh: async () => { }, mutate: async () => null };
  return { data, doc, core, ref: () => ({ id: doc.id, revision: doc.form!.revision }) };
};

test("wizard persists each next step, resumes and presents generation only at the end", () => {
  const { data, doc, core, ref } = setup(), f = doc.form!;
  const view = () => renderToStaticMarkup(<BankDocument doc={doc} core={core} onClose={() => { }} />);
  assert.match(view(), />Заполнить</);
  assert.equal((view().match(/<input/g) || []).length, 0);
  assert.ok(!view().includes("Сформировать документ"));
  applyCommand(data, { type: "openBankForm", ...ref() });
  assert.equal(doc.status, "Заполняется");
  assert.match(view(), /Шаг 1 из 2/);
  assert.ok(f.startedAt);
  assert.throws(() => applyCommand(data, { type: "saveBankField", ...ref(), value: " ", direction: "next" }));
  assert.throws(() => applyCommand(data, { type: "setBankFormStep", ...ref(), step: 1 }));
  applyCommand(data, { type: "saveBankField", ...ref(), value: "Тестовая улица", direction: "next" });
  assert.equal(f.currentStep, 1);
  assert.match(bankFormActivity(f), /поле 2 из 2/);
  assert.match(view(), /Шаг 2 из 2/);
  applyCommand(data, { type: "saveBankField", ...ref(), value: "Розница", direction: "stay" });
  assert.equal(f.currentStep, 1);
  applyCommand(data, { type: "saveBankField", ...ref(), value: "Розница", direction: "next" });
  assert.equal(doc.status, "Готов к формированию");
  assert.match(view(), /Сформировать документ/);
  assert.equal((view().match(/<input/g) || []).length, 0);
  assert.ok(f.events?.some(e => e.action.includes("поле 1")));
  const restored = structuredClone(data);
  assert.equal(restored.documents[0].form?.currentStep, 2);
  assert.throws(() => applyCommand(data, { type: "saveBankField", ...ref(), value: "лишнее", direction: "next" }));
  applyCommand(data, { type: "fillBankForm", ...ref(), values: f.fields.map(x => x.value), generate: true });
  assert.equal(doc.status, "Сформирован");
  assert.equal((view().match(/<input/g) || []).length, 0);
  assert.match(view(), /Подтвердить документ/);
  assert.ok(!view().includes("Отправить документ на проверку"));
  const frozen = f.generated;
  applyCommand(data, { type: "signBankForm", ...ref(), signer: "Демо-клиент", confirmed: true });
  assert.match(f.signatureId!, /^ACK-/);
  assert.match(view(), /Документ подтверждён/);
  assert.match(view(), /Отправить документ на проверку/);
  assert.throws(() => applyCommand(data, { type: "setBankFormStep", ...ref(), step: 0 }));
  applyCommand(data, { type: "submitBankForm", ...ref() });
  assert.equal(f.generated, frozen);
  assert.equal(doc.status, "На проверке");
  const operator = renderToStaticMarkup(<BankDocument doc={doc} core={core} admin onClose={() => { }} />);
  assert.match(operator, /Документ отправлен оператору/);
  assert.match(operator, /Документ подтверждён/);
  assert.match(operator, /История действий/);
  assert.ok(f.lastActivityAt);
});

test("back and edits invalidate unsigned generation but cannot modify signed fields", () => {
  const { data, doc, ref } = setup(), f = doc.form!;
  applyCommand(data, { type: "openBankForm", ...ref() });
  applyCommand(data, { type: "saveBankField", ...ref(), value: "Адрес", direction: "next" });
  applyCommand(data, { type: "saveBankField", ...ref(), value: "Деятельность", direction: "back" });
  assert.equal(f.currentStep, 0); assert.equal(f.fields[1].value, "Деятельность");
  applyCommand(data, { type: "fillBankForm", ...ref(), values: f.fields.map(x => x.value), generate: true });
  applyCommand(data, { type: "setBankFormStep", ...ref(), step: 0 });
  assert.equal(f.generated, undefined); assert.equal(doc.status, "Заполняется");
  assert.throws(() => applyCommand(data, { type: "signBankForm", ...ref(), signer: "Демо", confirmed: true }));
  assert.throws(() => applyCommand(data, { type: "saveBankField", id: doc.id, revision: 0, value: "Устарело", direction: "next" }));
});

test("DOCX export is an OOXML ZIP with escaped Cyrillic text, tabs and template fields", () => {
  const bytes = makeDocx('Документ {{Адрес}}\nСумма < 5 & > 2\nРеквизиты\tТест');
  assert.equal(bytes[0], 0x50); assert.equal(bytes[1], 0x4b);
  const files = unzipSync(bytes);
  assert.ok(files["[Content_Types].xml"]); assert.ok(files["_rels/.rels"]);
  const xml = strFromU8(files["word/document.xml"]);
  assert.ok(xml.includes("{{Адрес}}")); assert.ok(xml.includes("&lt; 5 &amp; &gt; 2"));
  assert.ok(xml.includes("<w:tab/>")); assert.equal((xml.match(/<w:p>/g) || []).length, 3);
  assert.ok(!xml.includes("<html"));
});

test("marking imported text creates fields without rewriting the surrounding document", () => {
  const text = "Заявитель: Иван. Адрес: Москва.";
  const start = text.indexOf("Иван");
  assert.equal(markTemplateField(text, start, start + 4, "Имя"), "Заявитель: {{Имя}}. Адрес: Москва.");
  assert.throws(() => markTemplateField(text, 0, 0, "Имя"));
  assert.throws(() => markTemplateField(text, 0, 2, "{Некорректно}"));
  const existing = "Поле {{Адрес}}.";
  assert.throws(() => markTemplateField(existing, 9, 11, "Вложенное"));
});

test("operator document selector lists current unsent templates for an unpaid order", () => {
  const {data,core,doc} = setup();
  const order=data.orders.find(o=>o.id===doc.orderId)!;
  order.payment="Не оплачено";
  const html=renderToStaticMarkup(<SendDocument current={order} core={core}/>);
  assert.match(html,/Отправить клиенту/);
  assert.match(html,/Подключение эквайринга/);
  assert.match(html,/Анкета торговой точки/);
  assert.doesNotMatch(html,/Заявление на эквайринг/);
  assert.doesNotMatch(html,/Заявка на обслуживание/);
  assert.match(renderToStaticMarkup(<BankDocument doc={doc} core={core} onClose={()=>{}}/>),/>Заполнить</);
});


test("issued files are read-only in the CRM and cannot enter the legacy editor", () => {
  const {data,core,doc}=setup();
  const issued=applyCommand(data,{type:"publishFinalDocument",orderId:doc.orderId,title:"Чек",file:{kind:"receipt",url:"/api/media/abcd",name:"receipt.pdf"}}).id;
  const final=data.documents.find(d=>d.id===issued)!;
  const html=renderToStaticMarkup(<DocumentDetail doc={final} core={core} admin onClose={()=>{}}/>);
  assert.match(html,/только для чтения/);
  assert.match(html,/role=admin/);
  assert.doesNotMatch(html,/<textarea|Статус проверки/);
});
