import type { Command, Order, Snapshot } from "../../../packages/contracts";
import { getCRM, record } from "../../../packages/contracts/crm-view";
import { operatorEmployeeId, type Identity } from "../../../packages/contracts/identity";
import { lineStatus } from "../../../packages/contracts/operator-routing";
import { accessForEmployee, type OperatorAccess } from "../../../packages/contracts/operator-access";
import type { Config } from "../../../packages/contracts/crm";

export function activeOperator(s: Snapshot, actor: Identity) {
  const employeeId = operatorEmployeeId(actor);
  return employeeId ? getCRM(s).config.people.find((p) => p.id === employeeId && p.active) : undefined;
}
export function ownsAssignedOrder(s: Snapshot, order: Order, employeeId: string) {
  return s.crm?.records[order.id]?.details.owner === employeeId;
}
export function scopedOrder(s: Snapshot, order: Order, employee: Config["people"][number], access: OperatorAccess) {
  if (!access.sections.length) return false;
  const config = getCRM(s).config;
  if (access.scope === "all") return true;
  if (ownsAssignedOrder(s, order, employee.id)) return true;
  if (access.scope !== "department" || !employee.department || !config.departments.includes(employee.department))
    return false;
  const owner = s.crm?.records[order.id]?.details.owner;
  return !!owner && config.people.some((p) => p.id === owner && p.department === employee.department);
}
export function operatorPermission(s: Snapshot, actor: Identity, c: Command) {
  const employee = activeOperator(s, actor);
  if (!employee || actor.mustChange) return false;
  const crm = getCRM(s),
    access = accessForEmployee(crm.config, employee),
    actions = access.actions;
  if (c.type === "setLineStatus")
    return c.employeeId === employee.id && (c.status !== "online" || actions.includes("queue"));
  if (c.type === "dispatchQueue") return actions.includes("queue") && lineStatus(crm, employee.id) === "online";
  const own = (id: string) => s.orders.some((o) => o.id === id && scopedOrder(s, o, employee, access));
  const ownDoc = (id: string) => s.documents.some((d) => d.id === id && own(d.orderId));
  switch (c.type) {
    case "moveCRM": {
      const col = crm.config.columns.find((x) => x.id === c.column);
      return actions.includes("move") && own(c.id) && !!col && (!col.role || col.role === employee.role);
    }
    case "addCRM":
      return (
        actions.includes("comment") &&
        own(c.id) &&
        c.item.kind === "Комментарий" &&
        !c.item.who &&
        !c.item.due &&
        c.item.repeat === "Нет"
      );
    case "readCRM":
      return (
        access.sections.includes("Заявки") && c.id !== "all" && crm.alerts.some((a) => a.id === c.id && own(a.order))
      );
    case "assignBankTemplate":
    case "assignBankTemplates":
      return actions.includes("sendDocuments") && own(c.orderId);
    case "reviewBankForm":
      return actions.includes("reviewDocuments") && ownDoc(c.id);
    case "publishFinalDocument":
      return actions.includes("finalDocument") && own(c.orderId);
    case "invoice":
      return actions.includes("invoice") && own(c.id);
    case "setBankStatus":
      return actions.includes("bankStatus") && own(c.id);
    case "finishCRM":
      return (
        actions.includes("completeTask") &&
        own(c.id) &&
        !!crm.records[c.id]?.items.some(
          (i) => i.id === c.itemId && i.kind === "Задача" && i.who === employee.id && !i.done,
        )
      );
    case "replyCRM":
      return actions.includes("serviceReply") && s.tickets.some((t) => t.id === c.id && own(t.orderId));
    case "editCRM": {
      if (!actions.includes("bankStatus") || !own(c.id)) return false;
      const order = s.orders.find((o) => o.id === c.id)!;
      const old = (crm.records[c.id] ?? record(order, crm.config)).details;
      const keys = Object.keys(old.values);
      return (
        ["Ожидание", "На проверке", "Одобрено", "Отклонено", "Подключено"].includes(c.details.bankStatus) &&
        (Object.keys(old) as (keyof typeof old)[]).every(
          (k) => k === "bankStatus" || k === "values" || c.details[k] === old[k],
        ) &&
        keys.length === Object.keys(c.details.values).length &&
        keys.every((k) => c.details.values[k] === old.values[k])
      );
    }
    default:
      return false;
  }
}
