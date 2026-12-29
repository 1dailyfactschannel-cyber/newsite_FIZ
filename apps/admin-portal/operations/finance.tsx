import { subscriptionState, subscriptionLabels } from "../../../packages/contracts/lifecycle";
import { useState } from "react";
import { money, type Order } from "../../../packages/contracts";
import type { Core } from "../../../packages/api-client";
import {
  financeAmounts,
  invoiceFor,
  invoiceIssue,
  paymentDirection,
  paymentLedgerTotals,
  paymentSource,
} from "../../../packages/contracts/finance";
import { monthlyPrice, ops } from "../../../packages/contracts/operations";
import { paymentStatusLabel, paymentMethodLabel } from "../../../packages/contracts/payment";
import { getCRM } from "../../../packages/contracts/crm-view";
import { lineDay } from "../../../packages/contracts/operator-routing";
import { Badge, Button, Card, Field, LinkButton, Stat, Table } from "../../../packages/ui";
import { PaymentHistory } from "../../../packages/ui/payment-history";
import { InvoiceSummary } from "../../../packages/ui/invoice-summary";
import { SettlementEditor } from "./settlement-editor";
import { Input } from "../crm/settings";
const tabs = ["Расчёты", "Счета", "Платежи", "Возвраты", "Задолженность", "Подписки", "Журнал"] as const;
type Tab = (typeof tabs)[number];
const orderLink = (o: Order) => (
  <a key={o.id} href={"#deals/" + o.id}>
    {o.id} · {o.customer}
  </a>
);
export function Finance({ core }: { core: Core }) {
  const s = core.data!,
    ledger = ops(s),
    timezone = getCRM(s).config.timezone;
  const [tab, setTab] = useState<Tab>("Расчёты"),
    [selected, select] = useState(""),
    [search, setSearch] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [status, setStatus] = useState("Все"),
    [source, setSource] = useState("Все");
  const order = s.orders.find((o) => o.id === selected),
    q = search.trim().toLowerCase();
  const matches = (o: Order) =>
    !q || [o.id, o.customer, o.email, invoiceFor(s, o)?.id].some((v) => v?.toLowerCase().includes(q));
  const totals = paymentLedgerTotals(s),
    debt =
      s.orders
        .filter((o) => o.stage !== "Отменён" && o.paymentMethod !== "demo_online")
        .reduce((n, o) => n + Math.round(financeAmounts(s, o).remaining * 100), 0) / 100;
  const matchesStatus = (o: Order) => status === "Все" || paymentStatusLabel(o, s) === status;
  const orders = s.orders.filter((o) => matches(o) && matchesStatus(o));
  const entries = ledger.payments.filter((p) => {
    const day = lineDay(p.at, timezone),
      o = s.orders.find((o) => o.id === p.order);
    return (
      (!from || day >= from) &&
      (!to || day <= to) &&
      (source === "Все" || paymentSource(s, p) === source) &&
      (!q || (!!o && matches(o)) || p.reference?.toLowerCase().includes(q) || p.order.toLowerCase().includes(q)) &&
      (tab !== "Платежи" || paymentDirection(p) === "receipt") &&
      (tab !== "Возвраты" || paymentDirection(p) === "refund")
    );
  });
  const isJournal = tab === "Платежи" || tab === "Возвраты" || tab === "Журнал";
  if (order)
    return (
      <div className="stack">
        <div className="row wrap between">
          <Button variant="secondary" onClick={() => select("")}>
            Назад к финансам
          </Button>
          <a href={"#deals/" + order.id}>Открыть заявку {order.id}</a>
          {invoiceFor(s, order) && (
            <Button variant="secondary" onClick={() => window.print()}>
              Печать / PDF
            </Button>
          )}
        </div>
        <Card title={order.customer}>
          <p>
            {order.id} · {order.email}
          </p>
          <p>{paymentMethodLabel(order)}</p>
        </Card>
        <div className="finance-invoice-print">
          <InvoiceSummary order={order} core={core} admin />
        </div>
        <SettlementEditor key={order.id} core={core} order={order} />
        <Card title="История оплаты">
          <PaymentHistory data={s} entries={ledger.payments.filter((p) => p.order === order.id)} />
        </Card>
      </div>
    );
  return (
    <div className="stack">
      <div className="stat-grid">
        <Stat
          label="Учтено поступлений"
          value={money(totals.received)}
          detail="По журналу, без тестовых и подписок"
          icon="Wallet"
        />
        <Stat label="К оплате" value={money(debt)} detail="Без отменённых и тестовых" icon="CreditCard" />
        <Stat label="Учтено возвратов" value={money(totals.refunds)} detail="По журналу, без тестовых" icon="History" />
        <Stat
          label="Тестовые расчёты (нетто)"
          value={money(totals.demoReceived - totals.demoRefunds)}
          detail="Без реальных списаний"
          icon="Activity"
        />
      </div>
      <small className="muted">
        DEV: вводите только тестовые данные. Ручные записи не выполняют банковские операции.
      </small>
      <div className="row wrap">
        {tabs.map((t) => (
          <Button
            key={t}
            variant={t === tab ? "primary" : "secondary"}
            onClick={() => {
              setTab(t);
              setStatus("Все");
            }}
          >
            {t}
          </Button>
        ))}
      </div>
      <div className="toolbar wrap">
        <Field label="Поиск">
          <input placeholder="Заявка, счёт, клиент, номер" value={search} onChange={(e) => setSearch(e.target.value)} />
        </Field>
        {isJournal ? (
          <>
            <Input name="С" type="date" v={from} set={setFrom} />
            <Input name="По" type="date" v={to} set={setTo} />
            <Field label="Источник">
              <select value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="Все">Все</option>
                <option value="manual">Ручная запись</option>
                <option value="demo">Тест</option>
                <option value="legacy">Ранее внесено</option>
                <option value="subscription">Подписка</option>
              </select>
            </Field>
          </>
        ) : (
          <Input
            name="Оплата"
            v={status}
            set={setStatus}
            list={[
              "Все",
              "Не оплачено",
              "Частично оплачено",
              "Частичный возврат",
              "Оплачено",
              "Возврат",
              "Оплачено (тест)",
              "Частичный возврат (тест)",
              "Возврат (тест)",
            ]}
          />
        )}
      </div>
      {isJournal ? (
        <Card title={tab}>
          <PaymentHistory
            data={s}
            entries={entries}
            orderLink={(id) => <LinkButton onClick={() => select(id)}>{id}</LinkButton>}
            formatDate={(at) => new Date(at).toLocaleString("ru-RU", { timeZone: timezone })}
          />
        </Card>
      ) : tab === "Подписки" ? (
        <Card title="Подписки">
          <a href="#reg0">Управление лицензиями и сроками</a>
          <Table
            columns={["Заявка", "Тариф", "В месяц", "Продление", "Действие"]}
            rows={orders
              .filter((o) => o.payment === "Оплачено" && o.stage !== "Отменён")
              .map((o) => {
                const amount = monthlyPrice(s, o),
                  date = o.nextBillingOn;
                return [
                  orderLink(o),
                  o.plan,
                  amount === undefined ? "—" : money(amount),
                  subscriptionLabels[subscriptionState(o)] + " · " + (date || "Не задано"),
                  date && amount && subscriptionState(o) === "active" ? (
                    <Button
                      key={o.id + "-renew"}
                      disabled={core.busy}
                      onClick={() => {
                        if (confirm("Учесть продление за " + date + "? Реальное списание не выполняется."))
                          void core.mutate({ type: "renew", id: o.id, date });
                      }}
                    >
                      Учесть продление
                    </Button>
                  ) : (
                    <a key={o.id + "-edit"} href={"#reg0/" + o.id}>
                      Настроить
                    </a>
                  ),
                ];
              })}
          />
        </Card>
      ) : (
        <Card title={tab}>
          <Table
            columns={["Заявка", "Счёт", "Сумма", "Учтено", "К оплате", "Статус", "Действие"]}
            rows={orders
              .filter((o) => tab !== "Счета" || !!invoiceFor(s, o) || o.paymentMethod === "invoice")
              .filter(
                (o) =>
                  tab !== "Задолженность" ||
                  (o.stage !== "Отменён" && o.paymentMethod !== "demo_online" && financeAmounts(s, o).remaining > 0),
              )
              .map((o) => {
                const inv = invoiceFor(s, o),
                  a = financeAmounts(s, o);
                return [
                  orderLink(o),
                  inv ? (
                    <LinkButton key={o.id + "-open"} onClick={() => select(o.id)}>
                      {inv.id}
                    </LinkButton>
                  ) : !invoiceIssue(s, o) ? (
                    <LinkButton key={o.id + "-invoice"} onClick={() => void core.mutate({ type: "invoice", id: o.id })}>
                      {o.paymentMethod === "invoice" ? "Запрошен · выставить" : "Выставить"}
                    </LinkButton>
                  ) : (
                    "—"
                  ),
                  money(a.total),
                  money(a.received),
                  money(a.remaining),
                  <Badge key={o.id}>{paymentStatusLabel(o, s)}</Badge>,
                  <LinkButton key={o.id + "-open"} onClick={() => select(o.id)}>
                    Расчёты
                  </LinkButton>,
                ];
              })}
          />
        </Card>
      )}
    </div>
  );
}
