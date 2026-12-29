"use client";
import type { Order } from "../contracts";
import { money, shortDate } from "../contracts";
import type { Core } from "../api-client";
import { Badge, Button, Card } from "./index";
export function InvoiceSummary({order, core, admin = false}: {order: Order; core: Core; admin?: boolean}) {
  const invoice = core.data?.ops?.invoices.find(i => i.order === order.id);
  if (!invoice) return <Card title="Счёт на оплату">
    <p className="muted">{admin ? "После согласования заказа выставьте счёт клиенту." : "Оператор выставит счёт после согласования заказа."}</p>
    {admin && <Button disabled={core.busy || order.stage === "Отменён"} onClick={() => void core.mutate({type:"invoice", id:order.id})}>Выставить счёт</Button>}
  </Card>;
  const bill = invoice.snapshot || order;
  return <Card title={"Счёт " + invoice.id} extra={<Badge>{order.payment}</Badge>}>
    <p className="small muted">От {shortDate(invoice.at)} · {order.id}</p>
    <div className="row between"><span>{bill.product} × {bill.quantity}</span><strong>{money(bill.amount)}</strong></div>
    <p className="small muted">{bill.plan}{bill.services ? " · " + bill.services : ""}</p>
    <div className="notice">Поступление средств подтверждает оператор. Онлайн-оплата не подключена.</div>
  </Card>;
}
