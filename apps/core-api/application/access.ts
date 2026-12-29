import type { Command, Snapshot } from "../../../packages/contracts";
import type { Identity } from "../../../packages/contracts/identity";
import { operatorPermission } from "../domain/operator-access";
import { operatorProjection } from "./operator-projection";
import { catalog } from "./catalog";
import { ops } from "../../../packages/contracts/operations";
import { ownsCustomer, ownsOrder } from "./customer-ownership";

function owned(s: Snapshot, u: Identity) {
  const customers = s.customers.filter((c) => ownsCustomer(c, u));
  const ids = new Set(customers.map((c) => c.id));
  const orders = s.orders.filter((o) => ownsOrder(s, o, u));
  const orderIds = new Set(orders.map((o) => o.id));
  return {
    customers,
    orders,
    orderIds,
    tickets: s.tickets.filter((t) => (t.customerId ? ids.has(t.customerId) : !!t.orderId && orderIds.has(t.orderId))),
    devices: s.devices.filter((d) => !!d.customerId && ids.has(d.customerId)),
    documents: s.documents.filter((d) => orderIds.has(d.orderId)),
  };
}
function service(s: Snapshot, u: Identity) {
  const partners = s.partners.filter((p) => p.email.trim().toLowerCase() === u.email && p.status === "Аккредитован");
  return partners.length === 1 ? partners[0] : undefined;
}
export function project(s: Snapshot, u: Identity): Snapshot {
  if (u.role === "admin") return s;
  if (u.role === "operator") return operatorProjection(s, u);
  const base = catalog(s);
  if (u.role === "service") {
    const p = service(s, u);
    return {
      ...base,
      partners: p ? [p] : [],
      tickets: p ? s.tickets.filter((t) => t.partner === p.id) : [],
      engineers: p ? s.engineers.filter((e) => e.partner === p.id) : [],
    };
  }
  const own = owned(s, u),
    ledger = ops(s);
  return {
    ...base,
    customers: own.customers,
    orders: own.orders,
    notificationEvents: s.notificationEvents?.filter((n) => !!n.orderId && own.orderIds.has(n.orderId)),
    tickets: own.tickets,
    devices: own.devices,
    documents: own.documents,
    ops: {
      ...ops(base),
      invoices: ledger.invoices.filter((i) => own.orderIds.has(i.order)),
      payments: ledger.payments.filter((i) => own.orderIds.has(i.order)),
      settlements: Object.fromEntries(Object.entries(ledger.settlements ?? {}).filter(([id]) => own.orderIds.has(id))),
    },
  };
}
export function permitted(s: Snapshot, u: Identity, c: Command) {
  if (c.type === "readNotifications" || c.type === "setNotificationCategories")
    return u.role === "admin" || u.role === "operator" || u.role === "customer";
  if (c.type === "requestInvoice" || c.type === "demoOnlinePayment")
    return u.role === "customer" && owned(s, u).orderIds.has(c.id);
  // An operator can dispatch and review forms, but may not act as the customer.
  if (
    ["openBankForm", "saveBankField", "setBankFormStep", "fillBankForm", "signBankForm", "submitBankForm"].includes(
      c.type,
    ) &&
    u.role !== "customer"
  )
    return false;
  if (u.role === "admin") return true;
  if (u.role === "operator") return operatorPermission(s, u, c);
  if (u.role === "service") {
    const partner = service(s, u);
    if (!partner) return false;
    if (c.type === "saveEngineer") return c.engineer.partner === partner.id;
    if (c.type === "updateTicket")
      return (
        s.tickets.some((t) => t.id === c.id && t.partner === partner.id) &&
        (c.partner === partner.id || c.partner === "")
      );
    return false;
  }
  const own = owned(s, u);
  switch (c.type) {
    case "createOrder":
      return !c.source && !c.initialColumn;
    case "createTicket":
      return own.customers.some((x) => x.name === c.customer) && (!c.orderId || own.orderIds.has(c.orderId));
    case "readTicket":
    case "sendTicketMessage":
    case "rateTicket":
      return own.tickets.some((t) => t.id === c.id);
    case "dismissServiceReminder":
    case "setFiscalReminder":
    case "dismissFiscalReminder":
      return own.orderIds.has(c.id);
    case "openBankForm":
    case "saveBankField":
    case "setBankFormStep":
    case "fillBankForm":
    case "signBankForm":
    case "submitBankForm":
      return own.documents.some(
        (d) => d.id === c.id && !!d.form && own.orders.some((o) => o.id === d.orderId && o.stage !== "Отменён"),
      );
    case "saveProfile":
      return true;
    default:
      return false;
  }
}
