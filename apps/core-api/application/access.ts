import type { Command, Snapshot } from "../../../packages/contracts";
import type { Identity } from "../../../packages/contracts/identity";
import { catalog } from "./catalog";
import { ops } from "../../../packages/contracts/operations";

function owned(s: Snapshot, u: Identity) {
  const customers = s.customers.filter(c => c.email.toLowerCase() === u.email);
  const ids = new Set(customers.map(c => c.id));
  const orders = s.orders.filter(o => o.customerId ? ids.has(o.customerId) : o.email.toLowerCase() === u.email);
  const orderIds = new Set(orders.map(o => o.id));
  return { customers, orders, orderIds, tickets: s.tickets.filter(t => t.customerId ? ids.has(t.customerId) : !!t.orderId && orderIds.has(t.orderId)), devices: s.devices.filter(d=>!!d.customerId && ids.has(d.customerId)), documents: s.documents.filter(d=>orderIds.has(d.orderId)) };
}
function service(s: Snapshot, u: Identity) {
  const partners = s.partners.filter(p=>p.email.trim().toLowerCase()===u.email && p.status === "Аккредитован");
  return partners.length === 1 ? partners[0] : undefined;
}
export function project(s: Snapshot, u: Identity): Snapshot {
  if (u.role === "admin") return s;
  const base = catalog(s);
  if (u.role === "service") {
    const p = service(s,u);
    return {...base, partners:p?[p]:[], tickets:p?s.tickets.filter(t=>t.partner===p.id):[], engineers:p?s.engineers.filter(e=>e.partner===p.id):[]};
  }
  const own = owned(s,u), ledger = ops(s);
  return {...base, customers:own.customers, orders:own.orders, tickets:own.tickets, devices:own.devices, documents:own.documents,
    ops:{...ops(base),invoices:ledger.invoices.filter(i=>own.orderIds.has(i.order)),payments:ledger.payments.filter(i=>own.orderIds.has(i.order))}};
}
export function permitted(s: Snapshot, u: Identity, c: Command) {
  if (u.role === "admin") return true;
  if (u.role === "service") {
    const partner = service(s,u);
    if (!partner) return false;
    if (c.type === "saveEngineer") return c.engineer.partner===partner.id;
    if (c.type === "updateTicket") return s.tickets.some(t=>t.id===c.id && t.partner===partner.id) && (c.partner===partner.id || c.partner==="");
    return false;
  }
  const own = owned(s,u);
  switch(c.type) {
    case "createOrder": return c.email.trim().toLowerCase()===u.email && !c.source && !c.initialColumn;
    case "createTicket": return own.customers.some(x=>x.name===c.customer) && (!c.orderId || own.orderIds.has(c.orderId));
    case "readTicket": case "sendTicketMessage": case "rateTicket": return own.tickets.some(t=>t.id===c.id);
    case "setFiscalReminder": case "dismissFiscalReminder": return own.orderIds.has(c.id);
    case "openBankForm": case "saveBankField": case "setBankFormStep": case "fillBankForm": case "signBankForm": case "submitBankForm": return own.documents.some(d=>d.id===c.id && own.orders.some(o=>o.id===d.orderId && o.payment==="Оплачено"));
    case "saveProfile": return true;
    default: return false;
  }
}
