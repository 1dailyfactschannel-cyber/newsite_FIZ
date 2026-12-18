import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { DocumentReader } from "../packages/ui/document-reader";
import { BankDocument } from "../packages/ui/bank-document";
import { DocumentsWorkspace } from "../apps/admin-portal/documents";
import { seed } from "../apps/core-api/infrastructure/seed";
import { applyCommand } from "../apps/core-api/application/commands";
import type { Core } from "../packages/api-client";
const state = () => {
  const data = structuredClone(seed);
  const order = applyCommand(data, { type: "createOrder", bankId: "north", bankVersion: 1, productId: "pos3", planId: "start", customer: "Тест", email: "test@example.test", city: "Омск", quantity: 1, extras: [] });
  applyCommand(data, { type: "updatePayment", id: order.id, payment: "Оплачено" });
  const core: Core = { data, busy: false, error: "", notice: "", locked: false, signedIn: true, refresh: async () => { }, mutate: async () => null };
  return { core, doc: data.documents[0] };
};
test("read-only paper shows the whole document, placeholders and escaped values", () => {
  const html = renderToStaticMarkup(<DocumentReader title="Заявление" body={"Неизменяемый текст. Адрес: {{Адрес}}. Заключительная часть."} values={{ Адрес: "<script>test</script>" }} />);
  assert.ok(html.includes("Неизменяемый текст"));
  assert.ok(html.includes("Заключительная часть"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<textarea"));
  const blank = renderToStaticMarkup(<DocumentReader title="Тест" body="{{Адрес}}" />);
  assert.ok(blank.includes("[Адрес]"));
  const literal = renderToStaticMarkup(<DocumentReader title="Готово" body="{{Ответ клиента}}" literal />);
  assert.ok(literal.includes("{{Ответ клиента}}"));
});
test("customer can edit only server-defined inputs, without downloading a template", () => {
  const { core, doc } = state();
  const html = renderToStaticMarkup(<BankDocument core={core} doc={doc} onClose={() => { }} />);
  for (const field of doc.form!.fields) assert.ok(html.includes(field.label));
  assert.ok(html.includes("Текст только для чтения"));
  assert.ok(html.includes("Далее"));
  assert.ok(!html.includes("Сформировать документ"));
  assert.equal((html.match(/<input/g) || []).length, 1);
  assert.ok(!html.includes("<textarea"));
  assert.ok(!html.includes('download='));
  assert.ok(!html.includes("contenteditable"));
});
test("secondary document navigation includes banks, sets and document leaves", () => {
  const { core } = state();
  const html = renderToStaticMarkup(<DocumentsWorkspace core={core} />);
  assert.ok(html.includes('aria-label="Папки документов"'));
  assert.ok(html.includes("Подключение эквайринга"));
  assert.ok(html.includes("Север"));
  assert.ok(html.includes("Заявление на эквайринг"));
  assert.ok(html.includes("Документы клиентов"));
});
