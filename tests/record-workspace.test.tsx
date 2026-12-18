import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { seed } from "../apps/core-api/infrastructure/seed";
import { OrderDetail, TicketDetail } from "../packages/ui/order-tools";
import type { Core } from "../packages/api-client";

const core: Core = { data: structuredClone(seed), busy: false, error: "", notice: "", locked: false, signedIn: true, refresh: async () => {}, mutate: async () => null };
const close = () => {};

test("admin order opens in the record workspace, with payment and dates in the right panel", () => {
  const html = renderToStaticMarkup(<OrderDetail order={seed.orders[0]} core={core} onClose={close} admin page />);
  assert.doesNotMatch(html, /modal-backdrop/);
  const [main, settings] = html.split('<aside class="record-settings"');
  assert.match(main, /Данные заказа/);
  assert.match(main, /История/);
  assert.match(settings, /Статус оплаты/);
  assert.match(settings, /Следующий этап/);
  assert.match(settings, /Сроки обслуживания/);
});

test("admin ticket has central history and comment and editable settings on the right", () => {
  const html = renderToStaticMarkup(<TicketDetail ticket={seed.tickets[0]} core={core} onClose={close} editable page />);
  assert.doesNotMatch(html, /modal-backdrop/);
  const [main, settings] = html.split('<aside class="record-settings"');
  assert.match(main, /История обращения/);
  assert.match(main, /Комментарий к обращению/);
  assert.match(settings, /Сервисный центр/);
  assert.match(settings, /Сохранить/);
});

test("customer and service detail variants retain their original modal behavior", () => {
  assert.match(renderToStaticMarkup(<OrderDetail order={seed.orders[0]} core={core} onClose={close} />), /modal-backdrop/);
  assert.match(renderToStaticMarkup(<TicketDetail ticket={seed.tickets[0]} core={core} onClose={close} editable service />), /modal-backdrop/);
});
