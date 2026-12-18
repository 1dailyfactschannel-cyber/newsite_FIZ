import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import {
  money,
  products,
  stages,
  type Order,
} from "../../../packages/contracts";
import {
  balances,
  monthlyPrice,
  ops,
  type Movement,
} from "../../../packages/contracts/operations";
import type { Row } from "../../../packages/contracts/crm-view";
import { Button, Card, LinkButton, Table, Stat } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { local, when } from "./tasks";
const orderLink = (o: Order) => (
  <a href={"#deals/" + o.id}>
    {o.id} · {o.customer}
  </a>
);
export function Stock({ core }: { core: Core }) {
  const s = core.data!,
    a = ops(s),
    stock = balances(a.movements);
  const [kind, pick] = useState<Movement["kind"]>("Приход"),
    [warehouse, set] = useState("Основной"),
    [to, target] = useState(""),
    [qty, count] = useState("1"),
    [cost, price] = useState(""),
    [order, choose] = useState(""),
    [sku, select] = useState("");
  const names = [
    ...new Set([
      ...s.orders.map((x) => x.product),
      ...products.map((p) => p.name),
      ...stock.map((x) => x.sku),
    ]),
  ];
  const product =
    kind === "Отгрузка"
      ? s.orders.find((o) => o.id === order)?.product || ""
      : sku;
  return (
    <div className="stack">
      <Card title="Движение товара">
        <div className="row wrap">
          {(["Приход", "Перемещение", "Отгрузка"] as const).map((x) => (
            <Button
              key={x}
              variant={x === kind ? "primary" : "secondary"}
              onClick={() => pick(x)}
            >
              {x}
            </Button>
          ))}
        </div>
        <div className="crm-grid">
          <Input name="Склад" v={warehouse} set={set} />
          {kind === "Перемещение" && <Input name="Куда" v={to} set={target} />}
          {kind === "Отгрузка" ? (
            <Input
              name="Оплаченная заявка"
              v={order}
              list={s.orders
                .filter(
                  (o) => o.payment === "Оплачено" && o.stage !== "Отменён",
                )
                .map((o) => ({
                  id: o.id,
                  name: o.id + " · " + o.product + " · " + o.customer,
                }))}
              set={choose}
            />
          ) : (
            <Input name="Товар" v={sku} list={names} set={select} />
          )}
          <Input name="Количество" v={qty} type="number" set={count} />
          {kind === "Приход" && (
            <Input
              name="Цена за единицу, ₽"
              v={cost}
              type="number"
              set={price}
            />
          )}
        </div>
        <Button
          disabled={
            core.busy ||
            !product ||
            !warehouse.trim() ||
            +qty < 1 ||
            (kind === "Приход" && !cost)
          }
          onClick={async () => {
            if (
              await core.mutate({
                type: "stockMove",
                data: {
                  kind,
                  sku: product,
                  warehouse,
                  to: kind === "Перемещение" ? to : "",
                  qty: +qty,
                  cost: kind === "Приход" ? +cost : 0,
                  order: kind === "Отгрузка" ? order : "",
                },
              })
            ) {
              select("");
              choose("");
              price("");
              count("1");
            }
          }}
        >
          Провести операцию
        </Button>
      </Card>
      <Card title="Остатки">
        <Table
          columns={["Склад", "Товар", "В наличии", "Стоимость"]}
          rows={stock.map((x) => [x.warehouse, x.sku, x.qty, money(x.value)])}
        />
      </Card>
      <Card title="Журнал движений">
        <Table
          columns={["Дата", "Операция", "Маршрут", "Товар", "Шт.", "Стоимость"]}
          rows={a.movements.map((x) => [
            when(x.at),
            x.kind,
            x.warehouse + (x.to || x.order ? " → " + (x.to || x.order) : ""),
            x.sku,
            x.qty,
            money(x.value),
          ])}
        />
      </Card>
    </div>
  );
}
export function Finance({ core }: { core: Core }) {
  const s = core.data!,
    a = ops(s),
    [tab, pick] = useState("Все"),
    [id, show] = useState("");
  const invoice = a.invoices.find((x) => x.id === id),
    order = s.orders.find((o) => o.id === invoice?.order);
  const bill=invoice?.snapshot||order;
  const debt = (o: Order) =>
    o.stage !== "Отменён" && o.payment === "Не оплачено";
  const paid = (o: Order) => o.payment === "Оплачено";
  const sum = (f: (o: Order) => boolean) =>
    money(s.orders.filter(f).reduce((n, o) => n + o.amount, 0));
  if (invoice && order && bill)
    return (
      <Card
        title={"Счёт " + id}
        extra={
          <div className="row">
            <LinkButton onClick={() => show("")}>Назад</LinkButton>
            <Button onClick={() => window.print()}>Печать / PDF</Button>
          </div>
        }
      >
        <p>
          Демонстрационный счёт от {when(invoice.at)} · Без перевода средств
        </p>
        {!invoice.snapshot&&<small>Старый счёт · состав восстановлен из текущей заявки</small>}
        <h2>{bill.customer}</h2>
        <p>
          {order.id} · {bill.email} · {bill.city}
        </p>
        <Table
          columns={["Позиция", "Количество", "Тариф", "Услуги", "Итого"]}
          rows={[
            [
              bill.product,
              bill.quantity,
              bill.plan,
              bill.services,
              money(bill.amount),
            ],
          ]}
        />
        <h3>
          {order.payment} · {money(bill.amount)}
        </h3>
      </Card>
    );
  return (
    <div className="stack">
      <div className="stat-grid">
        <Stat
          label="Оплачено"
          value={sum(paid)}
          detail="Текущие заказы"
          icon="Wallet"
        />
        <Stat
          label="К оплате"
          value={sum(debt)}
          detail="Без отменённых"
          icon="CreditCard"
        />
        <Stat
          label="Возвраты"
          value={sum((o) => o.payment === "Возврат")}
          detail="Полная сумма"
          icon="History"
        />
      </div>
      <div className="row wrap">
        {["Все", "Счета", "Платежи", "Подписки", "Задолженность", "Возвраты", "Журнал"].map(
          (x) => (
            <Button
              key={x}
              variant={tab === x ? "primary" : "secondary"}
              onClick={() => pick(x)}
            >
              {x}
            </Button>
          ),
        )}
      </div>
      <Card title={tab + " · деморежим"}>
        {tab === "Подписки" ? (
          <Table columns={["Заявка", "Тариф", "В месяц", "Продление", "Действие"]}
            rows={s.orders.filter(o => paid(o) && o.stage !== "Отменён").map(o => {
              const amount = monthlyPrice(s, o);
              const date = o.nextBillingOn;
              return [orderLink(o), o.plan, amount === undefined ? "—" : money(amount), date || "Не задано",
                date && amount ? <Button disabled={core.busy} onClick={() => {
                  if (confirm("Отметить оплату подписки за " + date + " · " + money(amount) + " (демо)?"))
                    void core.mutate({type:"renew", id:o.id, date});
                }}>Продлить</Button> : <a href={"#deals/" + o.id}>Настроить в заявке</a>];
            })}/>
        ) : tab === "Журнал" ? (
          <Table
            columns={["Дата", "Заявка", "Статус", "Сумма"]}
            rows={a.payments.map((x) => [
              when(x.at),
              x.order,
              x.status,
              money(x.amount),
            ])}
          />
        ) : (
          <Table
            columns={["Заявка", "Сумма", "Статус", "Счёт", "Действие"]}
            rows={s.orders
              .filter(
                (o) =>
                  tab === "Все" ||
                  (tab === "Счета"
                    ? a.invoices.some((x) => x.order === o.id)
                    : tab === "Платежи"
                      ? paid(o)
                      : tab === "Возвраты"
                        ? o.payment === "Возврат"
                        : debt(o)),
              )
              .map((o) => {
                const inv = a.invoices.find((x) => x.order === o.id);
                return [
                  orderLink(o),
                  money(o.amount),
                  o.payment,
                  inv ? (
                    <LinkButton onClick={() => show(inv.id)}>
                      {inv.id}
                    </LinkButton>
                  ) : (
                    o.stage !== "Отменён" && (
                      <LinkButton
                        onClick={() =>
                          void core.mutate({ type: "invoice", id: o.id })
                        }
                      >
                        Выставить
                      </LinkButton>
                    )
                  ),
                  (paid(o) || debt(o)) && (
                    <LinkButton
                      onClick={() => {
                        if (
                          confirm(
                            (paid(o)
                              ? "Оформить возврат"
                              : "Подтвердить оплату") +
                              " · " +
                              o.id +
                              " · " +
                              money(o.amount) +
                              " (демо)?",
                          )
                        )
                          void core.mutate({
                            type: "updatePayment",
                            id: o.id,
                            payment: paid(o) ? "Возврат" : "Оплачено",
                          });
                      }}
                    >
                      {paid(o) ? "Вернуть" : "Оплачено"}
                    </LinkButton>
                  ),
                ];
              })}
          />
        )}
      </Card>
    </div>
  );
}
function excel(
  tables: { title: string; head: string[]; values: (string | number)[][] }[],
) {
  const esc = (v: string | number) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    tables
      .map(
        (t) =>
          '<Worksheet ss:Name="' +
          t.title +
          '"><Table>' +
          [t.head, ...t.values]
            .map(
              (row) =>
                "<Row>" +
                row
                  .map(
                    (v) =>
                      '<Cell><Data ss:Type="' +
                      (typeof v === "number" ? "Number" : "String") +
                      '">' +
                      esc(v) +
                      "</Data></Cell>",
                  )
                  .join("") +
                "</Row>",
            )
            .join("") +
          "</Table></Worksheet>",
      )
      .join("") +
    "</Workbook>";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([xml], { type: "application/vnd.ms-excel" }),
  );
  a.download = "POSCORE.xml";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function Reports({ rows, core }: { rows: Row[]; core: Core }) {
  const [from, start] = useState(""),
    [to, end] = useState("");
  const list = rows.filter((r) => {
    const d = local(r.o.created).slice(0, 10);
    return (!from || d >= from) && (!to || d <= to);
  });
  const a = ops(core.data!),
    paid = list.filter((r) => r.o.payment === "Оплачено"),
    total = paid.reduce((n, r) => n + r.o.amount, 0),
    cost = a.movements
      .filter(
        (m) => m.kind === "Отгрузка" && paid.some((r) => r.o.id === m.order),
      )
      .reduce((n, m) => n + m.value, 0);
  const shipped = paid.filter(r=>a.movements.filter(m=>m.kind==="Отгрузка"&&m.order===r.o.id).reduce((n,m)=>n+m.qty,0)>=r.o.quantity);
  const won = list.filter((r) => r.o.stage === "Завершён");
  const completed = won.filter(r => r.r.entered !== r.o.created);
  const renewals = a.payments.filter(p => p.period && list.some(r => r.o.id === p.order));
  const group = (title: string, key: (r: Row) => string, data = list) => ({
    title,
    head: ["Группа", "Заявок", "Завершено", "Просрочено", "Оплачено, ₽"],
    values: [...new Set(data.map(key))].map((k) => {
      const part = data.filter((r) => key(r) === k);
      return [
        k || "Не указано",
        part.length,
        part.filter((r) => r.o.stage === "Завершён").length,
        part.filter((r) => r.late).length,
        part.reduce(
          (n, r) => n + (r.o.payment === "Оплачено" ? r.o.amount : 0),
          0,
        ),
      ];
    }),
  });
  const reached = stages
    .slice(0, -1)
    .map(
      (_, i) =>
        list.filter(
          (r) =>
            Math.max(
              stages.indexOf(r.o.stage) == 8 ? 0 : stages.indexOf(r.o.stage),
              ...(r.r.visited || []),
            ) >= i,
        ).length,
    );
  const tables = [
    {
      title: "Воронка",
      head: ["Этап", "Сейчас", "Дошли", "От прошлого этапа"],
      values: stages
        .slice(0, -1)
        .map((x, i) => [
          x,
          list.filter((r) => r.o.stage === x).length,
          reached[i],
          i && reached[i - 1]
            ? Math.round((100 * reached[i]) / reached[i - 1]) + "%"
            : "—",
        ]),
    },
    {
      title: "Доход от подписок",
      head: ["Тариф", "Продлений", "Получено, ₽"],
      values: [...new Set(list.map(r => r.o.plan))].map(plan => {
        const part = renewals.filter(p => list.some(r => r.o.id === p.order && r.o.plan === plan));
        return [plan, part.length, part.reduce((n, p) => n + p.amount, 0)];
      }),
    },
    group("Менеджеры", (r) => r.cells.manager),
    group("Продукты", (r) => r.o.product),
    group("Тарифы", (r) => r.o.plan),
    group("Банки", (r) => r.cells.bank),
    group(
      "Причины отказа",
      (r) => r.r.loss || "",
      list.filter((r) => r.o.stage === "Отменён"),
    ),
    {
      title: "Финансовый итог",
      head: ["Оплачено", "Себестоимость отгрузок", "Разница", "Маржа"],
      values: [
        [
          total,
          cost,
          total - cost,
          total ? Math.round(((total - cost) / total) * 100) + "%" : "—",
        ],
      ],
    },
  ];
  return (
    <div className="stack">
      <div className="toolbar">
        <Input type="date" name="Созданы с" v={from} set={start} />
        <Input type="date" name="По" v={to} set={end} />
        <Button onClick={() => excel(tables)}>Excel · XML</Button>
        <Button variant="secondary" onClick={() => window.print()}>
          Печать / PDF
        </Button>
      </div>
      <div className="stat-grid">
        <Stat
          icon="ClipboardList"
          label="Заявки"
          value={list.length}
          detail={won.length + " завершено"}
        />
        <Stat
          icon="Activity"
          label="Конверсия"
          value={
            list.length
              ? Math.round((won.length / list.length) * 100) + "%"
              : "—"
          }
          detail="В завершённые"
        />
        <Stat
          icon="Wallet"
          label="Оплачено"
          value={money(total)}
          detail="По дате заявки"
        />
        <Stat
          icon="History"
          label="Средний цикл"
          value={
            completed.length
              ? Math.round(
                  completed.reduce(
                    (n, r) =>
                      n +
                      Math.max(
                        0,
                        Date.parse(r.r.entered) - Date.parse(r.o.created),
                      ),
                    0,
                  ) /
                    completed.length /
                    3600000,
                ) + " ч"
              : "—"
          }
          detail="Завершённые заявки"
        />
      </div>
      <small>
        Воронка оценивает пройденные этапы по максимальному статусу. Для старых
        заказов дата завершения может отсутствовать. Маржа учитывает только
        зарегистрированные отгрузки. Полная отгрузка учтена по {shipped.length} из {paid.length} оплаченных заявок. В тарифах показана полная сумма заказа.
      </small>
      {tables.map((t) => (
        <Card key={t.title} title={t.title}>
          <Table columns={t.head} rows={t.values} />
        </Card>
      ))}
    </div>
  );
}
