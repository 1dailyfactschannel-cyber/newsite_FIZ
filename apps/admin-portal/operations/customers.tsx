import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import { money } from "../../../packages/contracts";
import { ops, customerGroup, paidAmount, tasks, type Contact } from "../../../packages/contracts/operations";
import type { Row } from "../../../packages/contracts/crm-view";
import { Button, Card, Table, SearchBox } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { when } from "./tasks";
export function Customers({ core, rows, id }: { core: Core; rows: Row[]; id?: string }) {
  const s = core.data!,
    a = ops(s),
    customer = s.customers.find((x) => x.id === id);
  const [q, set] = useState(""),
    [view, pick] = useState("Организации");
  const profiles = s.customers.map((c) => {
    const group = customerGroup(s, c.id);
    const orders = rows.filter((r) =>
      group.some((member) =>
        r.o.customerId
          ? r.o.customerId === member.id
          : r.o.email.toLowerCase() === member.email.toLowerCase() ||
            (r.o.customer === member.name && !s.customers.some((x) => x !== member && x.name === member.name)),
      ),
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
            .filter((d) => group.some((x) => (d.customerId ? d.customerId === x.id : d.customer === x.name)))
            .map((d) => d.location),
          ...profile.places.split("\n"),
        ].filter(Boolean),
      ),
    ];
    return {
      c,
      group,
      profile,
      orders,
      points,
      paid: orders.reduce((n, r) => n + paidAmount(s, r.o), 0),
      debt: orders.reduce(
        (n, r) => n + (r.o.stage === "Отменён" ? 0 : Math.max(0, r.o.amount - paidAmount(s, r.o))),
        0,
      ),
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
          <SearchBox value={q} onChange={set} placeholder="Клиент, телефон, ИНН, адрес" />
          {["Организации", "Контакты", "Торговые точки", "Дубли"].map((x) => (
            <Button variant={x === view ? "primary" : "secondary"} key={x} onClick={() => pick(x)}>
              {x}
            </Button>
          ))}
        </div>
        <Card>
          <Table
            columns={[
              "Клиент",
              view === "Торговые точки" ? "Адреса" : view === "Контакты" ? "Контактные лица" : "ИНН",
              "Телефон",
              "Выручка",
              "К оплате",
            ]}
            rows={profiles
              .filter(
                (x) =>
                  !a.customerAliases?.[x.c.id] &&
                  (view !== "Дубли" || matches(x).length) &&
                  [
                    ...Object.values(x.c),
                    ...Object.values(x.profile),
                    ...(x.profile.people || []).flatMap((p) => Object.values(p)),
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
                    ? [x.profile.contacts, ...(x.profile.people || []).map((p) => p.name + " " + p.position)]
                        .filter(Boolean)
                        .join(", ")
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
    dupes = matches(p, v).filter((x) => !p.group.some((member) => member.id === x.c.id)),
    field = (key: Exclude<keyof Contact, "people">, name: string, area = false) => (
      <Input name={name} type={area ? "textarea" : "text"} v={v[key]} set={(value) => update({ ...v, [key]: value })} />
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
          {p.group.length > 1 && <p>Связанные организации: {p.group.map((x) => x.name).join(" · ")}</p>}
          {dupes
            .filter((x) => !a.customerAliases?.[x.c.id] && !a.customerAliases?.[p.c.id])
            .map((x) => (
              <div key={x.c.id} className="row">
                <Button
                  variant="secondary"
                  disabled={core.busy}
                  onClick={() => {
                    if (confirm("Связать " + x.c.name + " с этой карточкой? Исходные данные сохранятся."))
                      void core.mutate({ type: "linkCustomer", id: x.c.id, target: p.c.id });
                  }}
                >
                  Объединить · {x.c.name}
                </Button>
              </div>
            ))}
        </Card>
        <Card title="Контактные лица">
          {(v.people || []).map((person, i) => (
            <div className="crm-grid list-item" key={person.id}>
              {(["name", "position", "phone", "email"] as const).map((k, j) => (
                <Input
                  key={k}
                  name={["Имя", "Должность", "Телефон", "Email"][j]}
                  v={person[k]}
                  set={(value) =>
                    update({ ...v, people: (v.people || []).map((x, n) => (n === i ? { ...x, [k]: value } : x)) })
                  }
                />
              ))}
              <Button
                variant="secondary"
                onClick={() => update({ ...v, people: (v.people || []).filter((x) => x.id !== person.id) })}
              >
                Удалить контакт
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            onClick={() =>
              update({
                ...v,
                people: [
                  ...(v.people || []),
                  { id: crypto.randomUUID(), name: "", position: "", phone: "", email: "" },
                ],
              })
            }
          >
            + Контактное лицо
          </Button>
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
            .filter((d) => p.group.some((x) => (d.customerId ? d.customerId === x.id : d.customer === x.name)))
            .map((d) => (
              <p key={d.id}>
                <a href={"#devices/" + d.id}>
                  {d.model} · {d.serial}
                </a>{" "}
                · {d.status}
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
        <Card title="Задачи и история взаимодействий">
          {tasks(s)
            .filter((t) => t.link === "clients/" + p.c.id || ids.some((i) => t.link === "deals/" + i))
            .map((t) => (
              <p key={t.id}>
                <a href={"#tasks/" + t.id}>{t.body}</a> · {t.done ? "Выполнено" : "Открыта"}
              </p>
            ))}
          {p.orders
            .flatMap((r) => r.r.log.map((h, i) => ({ ...h, id: r.o.id + "-" + i, order: r.o.id })))
            .sort((a, b) => b.at.localeCompare(a.at))
            .slice(0, 40)
            .map((h) => (
              <p key={h.id}>
                {when(h.at)} · <a href={"#deals/" + h.order}>{h.order}</a> · {h.text}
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
