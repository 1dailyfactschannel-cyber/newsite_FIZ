import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import { money } from "../../../packages/contracts";
import { ops, type Contact } from "../../../packages/contracts/operations";
import type { Row } from "../../../packages/contracts/crm-view";
import { Button, Card, Table, SearchBox } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { when } from "./tasks";
export function Customers({
  core,
  rows,
  id,
}: {
  core: Core;
  rows: Row[];
  id?: string;
}) {
  const s = core.data!,
    a = ops(s),
    customer = s.customers.find((x) => x.id === id);
  const [q, set] = useState(""),
    [view, pick] = useState("Организации");
  const profiles = s.customers.map((c) => {
    const orders = rows.filter(
      (r) =>
        r.o.email.toLowerCase() === c.email.toLowerCase() ||
        (r.o.customer === c.name &&
          !s.customers.some((x) => x !== c && x.name === c.name)),
    );
    const profile = a.contacts[c.id] || {
      phone: orders.find((r) => r.r.details.phone)?.r.details.phone || "",
      inn: orders.find((r) => r.r.details.inn)?.r.details.inn || "",
      notes: "",
      contacts: "",
      places: "",
    };
    const points = [
      ...new Set(
        [
          ...s.devices
            .filter((d) => d.customer === c.name)
            .map((d) => d.location),
          ...profile.places.split("\n"),
        ].filter(Boolean),
      ),
    ];
    const sum = (status: string) =>
      orders.reduce(
        (n, r) =>
          n +
          (r.o.payment === status &&
          (status === "Оплачено" || r.o.stage !== "Отменён")
            ? r.o.amount
            : 0),
        0,
      );
    return {
      c,
      profile,
      orders,
      points,
      paid: sum("Оплачено"),
      debt: sum("Не оплачено"),
    };
  });
  const p = profiles.find((x) => x.c === customer);
  const [draft, update] = useState<Contact | null>(null);
  const norm = (x: string) => x.replace(/\D/g, "").slice(-10);
  function matches(c: (typeof profiles)[number], v = c.profile) {
    return profiles.filter(
      (x) =>
        x !== c &&
        (x.c.email.toLowerCase() === c.c.email.toLowerCase() ||
          (v.inn && x.profile.inn === v.inn) ||
          (norm(v.phone) && norm(x.profile.phone) === norm(v.phone))),
    );
  }
  if (!p)
    return (
      <div className="stack">
        <div className="toolbar">
          <SearchBox
            value={q}
            onChange={set}
            placeholder="Клиент, телефон, ИНН, адрес"
          />
          {["Организации", "Контакты", "Торговые точки", "Дубли"].map((x) => (
            <Button
              variant={x === view ? "primary" : "secondary"}
              key={x}
              onClick={() => pick(x)}
            >
              {x}
            </Button>
          ))}
        </div>
        <Card>
          <Table
            columns={[
              "Клиент",
              view === "Торговые точки"
                ? "Адреса"
                : view === "Контакты"
                  ? "Контактные лица"
                  : "ИНН",
              "Телефон",
              "Выручка",
              "К оплате",
            ]}
            rows={profiles
              .filter(
                (x) =>
                  (view !== "Дубли" || matches(x).length) &&
                  [
                    ...Object.values(x.c),
                    ...Object.values(x.profile),
                    ...x.points,
                  ]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.toLowerCase()),
              )
              .map((x) => [
                <a href={"#clients/" + x.c.id} key="name">
                  {x.c.name}
                  {matches(x).length ? " · Дубль?" : ""}
                  <small>{x.c.email}</small>
                </a>,
                (view === "Торговые точки"
                  ? x.points.join(", ")
                  : view === "Контакты"
                    ? x.profile.contacts
                    : x.profile.inn) || "—",
                x.profile.phone || "—",
                money(x.paid),
                money(x.debt),
              ])}
          />
        </Card>
      </div>
    );
  const v = draft || p.profile,
    dupes = matches(p, v),
    field = (key: keyof Contact, name: string, area = false) => (
      <Input
        name={name}
        type={area ? "textarea" : "text"}
        v={v[key]}
        set={(value) => update({ ...v, [key]: value })}
      />
    );
  const ids = p.orders.map((r) => r.o.id);
  return (
    <div className="record-workspace">
      <section className="record-content">
        <Card title={p.c.name}>
          <p>
            {p.c.email} · {p.c.city}
          </p>
          <h3>
            Выручка {money(p.paid)} · К оплате {money(p.debt)}
          </h3>
          {dupes.map((x) => (
            <a key={x.c.id} href={"#clients/" + x.c.id}>
              Возможный дубль · {x.c.name}
            </a>
          ))}
        </Card>
        <Card title="Заявки и подписки">
          <Table
            columns={["Заявка", "Этап", "Тариф и продление", "Банк", "Оплата"]}
            rows={p.orders.map((r) => [
              <a key="o" href={"#deals/" + r.o.id}>
                {r.o.id}
              </a>,
              r.col.name,
              r.o.plan + " · " + (r.o.nextBillingOn || "—"),
              r.cells.bank || "—",
              money(r.o.amount) + " · " + r.o.payment,
            ])}
          />
        </Card>
        <Card title="Оборудование и торговые точки">
          <p>{p.points.join(" · ")}</p>
          {s.devices
            .filter((d) => d.customer === p.c.name)
            .map((d) => (
              <p key={d.id}>
                {d.model} · {d.serial} · {d.status}
              </p>
            ))}
        </Card>
        <Card title="Документы">
          {s.documents
            .filter((d) => ids.includes(d.orderId))
            .map((d) => (
              <p key={d.id}>
                <a href={"#deals/" + d.orderId}>
                  {d.title} · {d.status}
                </a>
              </p>
            ))}
        </Card>
        <Card title="Сервис">
          {s.tickets
            .filter((t) => ids.includes(t.orderId) || t.customer === p.c.name)
            .map((t) => (
              <p key={t.id}>
                <a href={"#support/" + t.id}>
                  {t.subject} · {t.status}
                </a>
              </p>
            ))}
        </Card>
        <Card title="История платежей">
          {a.payments
            .filter((x) => ids.includes(x.order))
            .map((x, i) => (
              <p key={i}>
                {when(x.at)} · {x.order} · {money(x.amount)} · {x.status}
              </p>
            ))}
        </Card>
      </section>
      <aside className="record-settings">
        <h2>Параметры клиента</h2>
        {field("inn", "ИНН")}
        {field("phone", "Телефон")}
        {field("contacts", "Контактные лица", true)}
        {field("places", "Точки · по одному адресу в строке", true)}
        {field("notes", "Заметки", true)}
        <Button
          disabled={!draft || core.busy}
          onClick={async () => {
            if (
              await core.mutate({
                type: "customerDetails",
                id: p.c.id,
                data: v,
              })
            )
              update(null);
          }}
        >
          Сохранить
        </Button>
      </aside>
    </div>
  );
}
