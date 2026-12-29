"use client";
import { useState } from "react";
import type { Order } from "../contracts";
import { money, shortDate } from "../contracts";
import type { Core } from "../api-client";
import { paymentMethodLabel, paymentStatusLabel } from "../contracts/payment";
import { financeAmounts, invoiceIssue } from "../contracts/finance";
import { paidAmount } from "../contracts/operations";
import { Badge, Button, Card } from "./index";
import { DemoCardPayment } from "./demo-card-payment";

export function InvoiceSummary({
  order,
  core,
  admin = false,
  readOnly = false,
}: {
  order: Order;
  core: Core;
  admin?: boolean;
  readOnly?: boolean;
}) {
  const [online, setOnline] = useState(false);
  const invoice = core.data?.ops?.invoices.find((i) => i.order === order.id);
  const balance = core.data
    ? financeAmounts(core.data, order)
    : { total: order.amount, received: 0, remaining: order.amount };
  const requested = order.paymentMethod === "invoice";
  const demo = order.paymentMethod === "demo_online";
  const unpaid = order.payment === "Не оплачено" && order.stage !== "Отменён" && order.stage !== "Завершён";
  const offerOnline =
    unpaid && !invoice && !demo && !!core.data && paidAmount(core.data, order) === 0 && order.amount > 0;
  if (invoice) {
    const bill = invoice.snapshot || order;
    return (
      <Card title={"Счёт " + invoice.id} extra={<Badge>{paymentStatusLabel(order, core.data ?? undefined)}</Badge>}>
        <p className="small muted">
          От {shortDate(invoice.at)} · {order.id}
        </p>
        <p>
          {bill.customer} · {bill.email}
        </p>
        {!invoice.snapshot && <small>Ранее созданный счёт: состав восстановлен из заказа.</small>}
        <div className="row between">
          <span>
            {bill.product} × {bill.quantity}
          </span>
          <strong>{money(bill.amount)}</strong>
        </div>
        <p className="small muted">
          {bill.plan}
          {bill.services ? " · " + bill.services : ""}
        </p>
        <div className="row wrap">
          <span>
            Учтено: <b>{money(balance.received)}</b>
          </span>
          <span>
            К оплате: <b>{money(balance.remaining)}</b>
          </span>
        </div>
        {unpaid && <div className="notice">Поступление средств по счёту подтверждает оператор.</div>}
      </Card>
    );
  }
  return (
    <Card
      title={admin ? "Оплата заказа" : "Оплата · " + order.id}
      extra={<Badge>{paymentStatusLabel(order, core.data ?? undefined)}</Badge>}
    >
      <div className="row between">
        <span>
          {order.product} × {order.quantity}
        </span>
        <strong>{money(balance.total)}</strong>
      </div>
      <div className="row wrap">
        <span>
          Учтено: <b>{money(balance.received)}</b>
        </span>
        <span>
          К оплате: <b>{money(balance.remaining)}</b>
        </span>
      </div>
      {order.paymentMethod && <p className="small muted">Способ оплаты: {paymentMethodLabel(order)}</p>}
      {demo && <div className="notice">Тестовая онлайн-оплата. Реальные средства не списывались.</div>}
      {!readOnly &&
        unpaid &&
        !demo &&
        (admin ? (
          <>
            <p className="muted">
              {requested ? "Клиент запросил счёт на оплату." : "Клиент ещё не выбрал способ оплаты."}
            </p>
            <Button
              disabled={core.busy || !core.data || !!invoiceIssue(core.data, order)}
              onClick={() => void core.mutate({ type: "invoice", id: order.id })}
            >
              Выставить счёт
            </Button>
          </>
        ) : (
          <>
            {requested && (
              <div className="notice" role="status">
                Запрос счёта передан оператору. Счёт появится здесь после выставления.
              </div>
            )}
            <div className="row wrap">
              {offerOnline && (
                <Button disabled={core.busy} onClick={() => setOnline(true)}>
                  Оплатить онлайн
                </Button>
              )}
              <Button
                variant="secondary"
                disabled={core.busy || requested}
                onClick={() => void core.mutate({ type: "requestInvoice", id: order.id })}
              >
                {requested ? "Счёт запрошен" : "Выставить счёт"}
              </Button>
            </div>
          </>
        ))}
      {!readOnly && online && offerOnline && (
        <DemoCardPayment order={order} core={core} onClose={() => setOnline(false)} />
      )}
    </Card>
  );
}
