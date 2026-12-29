import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, fixtureDefaults } from "./fixtures/seed";
import { applyCommand } from "../apps/core-api/application/commands";
import { catalog } from "../apps/core-api/application/catalog";
import { commandSchema } from "../apps/core-api/presentation/validation";
import { rowFor } from "../packages/contracts/crm-view";
import type { Snapshot } from "../packages/contracts";
function setup() {
  const s: Snapshot = structuredClone(seed);
  const config = fixtureDefaults();
  config.rules.push({
    id: "a",
    name: "Вручную",
    event: "Новая заявка",
    field: "source",
    value: "CRM",
    action: "Назначить",
    target: "Анна Волкова",
    enabled: true,
  });
  const save = commandSchema.parse({
    type: "configureCRM",
    version: 0,
    config,
  });
  applyCommand(s, save);
  const { id } = applyCommand(
    s,
    commandSchema.parse({
      type: "createOrder",
      source: "CRM",
      bankId: "north",
      bankVersion: 1,
      customer: "Тест",
      email: "crm@example.test",
      phone: "+7 000 000-00-00",
      city: "Омск",
      productId: "pos3",
      planId: "start",
      quantity: 1,
      extras: [],
    }),
  );
  const crm = s.crm!;
  return { s, id, crm, r: crm.records[id], save };
}
test("CRM configuration is versioned, private and routes manual orders by source", () => {
  const { s, r, save } = setup();
  assert.equal(r.details.owner, "u1");
  assert.throws(() => applyCommand(s, save), /Настройки/);
  assert.equal(catalog(s).crm, undefined);
});
test("CRM assignment updates both views and rejects stale edits", () => {
  const { s, id, r, crm } = setup();
  const change = {
    type: "editCRM",
    id,
    revision: r.revision,
    details: { ...r.details, owner: "me" },
    reason: "Передача",
  } as const;
  applyCommand(s, change);
  assert.equal(rowFor(s, s.orders[0], crm, Date.now()).belongs("mine"), true);
  assert.equal(s.orders[0].manager, crm.config.name);
  assert.throws(() => applyCommand(s, change), /изменилась/);
});
test("CRM payment gate cannot be bypassed by dragging within a stage", () => {
  const { s, id } = setup();
  const move = (column: string) =>
    applyCommand(s, { type: "moveCRM", id, column });
  assert.throws(() => move("s3"));
  for (const column of ["s1", "s2", "s3"]) move(column);
  assert.throws(() => move("bank0"), /оплат/);
  applyCommand(s, { type: "invoice", id });
  applyCommand(s, { type: "updatePayment", id, payment: "Оплачено" });
  move("bank0");
  assert.equal(s.crm?.records[id].column, "bank0");
});
test("CRM recurring reminders produce only one next occurrence", () => {
  const { s, r, id } = setup();
  applyCommand(s, {
    type: "addCRM",
    id,
    item: {
      kind: "Напоминание",
      body: "Позвонить",
      due: "2026-12-17T10:00:00Z",
      who: "me",
      repeat: "Ежедневно",
    },
  });
  const finish = { type: "finishCRM", id, itemId: r.items[0].id } as const;
  applyCommand(s, finish);
  assert.throws(() => applyCommand(s, finish));
  assert.equal(r.items[0].due, "2026-12-18T10:00:00.000Z");
  assert.equal(r.items.length, 2);
});
