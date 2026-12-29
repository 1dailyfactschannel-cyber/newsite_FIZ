import type { Snapshot } from "../../../packages/contracts";
import { operatorPermission } from "./operator-access";
import type { Identity } from "../../../packages/contracts/identity";
import { getCRM, record } from "../../../packages/contracts/crm-view";
import {
  activeOperatorLoads,
  lineLabels,
  lineStatus,
  nextOperator,
  pendingOrders,
  waitMinutes,
  type OperatorCommand,
} from "../../../packages/contracts/operator-routing";
import { appendHistory } from "./rules";

export function dispatchQueue(s: Snapshot, time = Date.now()) {
  const crm = (s.crm ??= getCRM(s));
  if (!crm.config.routing?.enabled) return 0;
  let count = 0;
  const at = new Date(time).toISOString();
  const loads = activeOperatorLoads(s, crm);
  for (const order of pendingOrders(s, crm)) {
    const id = nextOperator(crm, time, loads);
    if (!id) break;
    const p = crm.config.people.find((p) => p.id === id)!;
    const operators = (crm.operators ??= { history: [], assignments: [] });
    const r = (crm.records[order.id] ??= record(order, crm.config));
    r.details.owner = id;
    order.manager = p.name;
    r.revision++;
    r.updated = at;
    delete r.undo;
    const text = "Очередь · назначено: " + p.name;
    r.log.unshift({ at, text });
    order.history = appendHistory(order.history, text);
    operators.lastAssigned = id;
    operators.assignments.unshift({
      orderId: order.id,
      employeeId: id,
      employeeName: p.name,
      at,
      mode: crm.config.routing.mode,
      waitMinutes: waitMinutes(order.created, time),
    });
    crm.alerts.unshift({
      id: crypto.randomUUID(),
      order: order.id,
      body: "Новая заявка назначена: " + p.name,
      at,
      read: false,
    });
    crm.alerts.splice(200);
    loads.set(id, (loads.get(id) ?? 0) + 1);
    count++;
  }
  return count;
}
export function applyOperatorCommand(s: Snapshot, c: OperatorCommand, actor?: Identity, time = Date.now()) {
  if (!actor || (actor.role !== "admin" && !operatorPermission(s, actor, c))) throw new Error("Недостаточно прав");
  const crm = (s.crm ??= getCRM(s));
  if (c.type === "dispatchQueue") {
    const count = dispatchQueue(s, time);
    return { entity: "Очередь", action: count ? "Распределены заявки · " + count : "" };
  }
  const p = crm.config.people.find((p) => p.id === c.employeeId);
  if (!p || (!p.active && c.status !== "offline")) throw new Error("Сотрудник недоступен");
  const operators = (crm.operators ??= { history: [], assignments: [] });
  if (lineStatus(crm, p.id) === c.status) return { entity: p.id, action: "" };
  const at = new Date(time).toISOString();
  operators.history.unshift({
    id: crypto.randomUUID(),
    employeeId: p.id,
    employeeName: p.name,
    status: c.status,
    at,
    actorId: actor.id,
    actorEmail: actor.email,
  });
  const count = dispatchQueue(s, time);
  return {
    entity: p.id,
    action: p.name + " · Статус линии: " + lineLabels[c.status] + (count ? " · назначено заявок: " + count : ""),
  };
}
