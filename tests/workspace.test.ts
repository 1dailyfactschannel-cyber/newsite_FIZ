import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCommand } from "../apps/core-api/application/commands";
import { catalog } from "../apps/core-api/application/catalog";
import { seed } from "../apps/core-api/infrastructure/seed";

test("the public catalog contains only published content and no CRM records", () => {
  const state = structuredClone(seed);
  state.articles[0].status = "draft";
  const result = catalog(state);
  assert.equal(result.articles.some((a) => a.status === "draft"), false);
  assert.deepEqual(result.partners.map((p) => p.id), ["sc1"]);
  assert.equal(JSON.stringify(result).includes("@example.test"), false);
  for (const list of [result.customers, result.orders, result.devices, result.tickets, result.documents, result.audit])
    assert.equal(list.length, 0);
});

test("checkout, CRM and service share one snapshot without changing another workspace", () => {
  const state = structuredClone(seed);
  const { id } = applyCommand(state, {
    type: "createOrder", bankId:"north",bankVersion:1, customer: "Тест", email: "example@example.test", city: "Омск",
    productId: "pos3", planId: "start", quantity: 1, extras: ["delivery"],
  });
  assert.equal(state.orders[0].amount, 35800);
  assert.equal(state.orders[0].id, id);
  applyCommand(state, { type: "moveOrder", id, stage: "В работе" });
  const ticket = applyCommand(state, {
    type: "createTicket", customer: "Тест", orderId: id, subject: "Проверка", kind: "Ремонт", message: "Тест",
  });
  const update = { type: "updateTicket", id: ticket.id, status: "В работе", message: "Принято" } as const;
  assert.throws(() => applyCommand(state, { ...update, partner: "sc2" }));
  applyCommand(state, { ...update, partner: "sc1" });
  assert.equal(state.tickets[0].partner, "sc1");
  applyCommand(state, { ...update, partner: "" });
  assert.equal(state.tickets[0].owner, "Производитель");
  assert.equal(state.audit.length, seed.audit.length + 5);
  assert.equal(seed.orders.some((o) => o.id === id), false);
});

test("CMS and pricing changes appear only in the matching catalog", () => {
  const state = structuredClone(seed);
  applyCommand(state, { type: "savePlan", id: "start", name: "Новый", price: 1200, description: "Демо", features: "Касса" });
  const article = { ...seed.articles[0], id: "", title: "Тестовое объявление" };
  const { id } = applyCommand(state, { type: "saveArticle", article });
  assert.ok(catalog(state).articles.some((a) => a.id === id));
  assert.equal(catalog(state).plans[0].version, 2);
  assert.equal(catalog(seed).plans[0].version, 1);
  assert.ok(!catalog(seed).articles.some((a) => a.id === id));
});

test("engineer assignment respects center, open work and escalation", () => {
  const s = structuredClone(seed);
  const engineer = { ...s.engineers[0], id: "", partner: "sc2" };
  const foreign = applyCommand(s, { type: "saveEngineer", engineer });
  const update = { type: "updateTicket", id: "RMA-302", partner: "sc1", status: "В работе", message: "" } as const;
  assert.throws(() => applyCommand(s, { ...update, engineerId: foreign.id }));
  applyCommand(s, { ...update, engineerId: "eng1" });
  const disable = { type: "saveEngineer", engineer: { ...s.engineers[0], active: false } } as const;
  assert.throws(() => applyCommand(s, disable));
  applyCommand(s, { ...update, partner: "" });
  assert.doesNotThrow(() => applyCommand(s, disable));
  assert.equal(catalog(s).engineers.length, 0);
});
