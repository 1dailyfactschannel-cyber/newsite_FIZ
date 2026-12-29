"use client";
import { useState } from "react";
import { type Core } from "../../packages/api-client";
import { money } from "../../packages/contracts";
import { getCRM } from "../../packages/contracts/crm-view";
import { type OperatorRight } from "../../packages/contracts/operator-access";
import { Button, Card, Empty, Field, LinkButton, Table } from "../../packages/ui";

export function ScopedSection({ core, section }: { core: Core; section: OperatorRight }) {
  const s = core.data!,
    p = s.operator!,
    actions = p.access.actions;
  const [selected, select] = useState(""),
    [reply, setReply] = useState("");
  if (!p.rights.includes(section)) return <Empty text="Нет доступа к разделу" />;
  if (section === "Клиенты")
    return (
      <Card>
        <Table columns={["Клиент", "Email", "Город"]} rows={s.customers.map((c) => [c.name, c.email, c.city])} />
      </Card>
    );
  if (section === "Устройства")
    return (
      <Card>
        <Table
          columns={["Модель", "Серийный номер", "Клиент", "Статус"]}
          rows={s.devices.map((d) => [d.model, d.serial, d.customer, d.status])}
        />
      </Card>
    );
  if (section === "Задачи")
    return (
      <Card>
        <Table
          columns={["Заявка", "Задача", "Срок", "Статус", "Действие"]}
          rows={Object.entries(getCRM(s).records).flatMap(([id, r]) =>
            r.items
              .filter((i) => i.kind === "Задача")
              .map((i) => [
                id,
                i.body,
                i.due ? new Date(i.due).toLocaleDateString("ru-RU") : "—",
                i.done ? "Выполнена" : "Открыта",
                actions.includes("completeTask") && i.who === p.employeeId && !i.done ? (
                  <Button
                    key={i.id}
                    disabled={core.busy}
                    onClick={() => void core.mutate({ type: "finishCRM", id, itemId: i.id })}
                  >
                    Завершить
                  </Button>
                ) : (
                  "—"
                ),
              ]),
          )}
        />
      </Card>
    );
  if (section === "Отчёты")
    return (
      <Card>
        <Table
          columns={["Этап", "Заявки", ...(p.rights.includes("Финансы") ? ["Сумма"] : [])]}
          rows={p.reportRows.map((r) => [
            r.stage,
            r.count,
            ...(p.rights.includes("Финансы") ? [money(r.amount ?? 0)] : []),
          ])}
        />
      </Card>
    );
  if (section === "Сервис") {
    const ticket = s.tickets.find((t) => t.id === selected);
    return (
      <Card>
        {!ticket ? (
          <Table
            columns={["Номер", "Обращение", "Заявка", "Статус"]}
            rows={s.tickets.map((t) => [
              <LinkButton key={t.id} onClick={() => select(t.id)}>
                {t.id}
              </LinkButton>,
              t.subject,
              t.orderId,
              t.status,
            ])}
          />
        ) : (
          <div className="stack">
            <Button
              variant="secondary"
              onClick={() => {
                select("");
                setReply("");
              }}
            >
              Назад
            </Button>
            <strong>{ticket.subject}</strong>
            <p>{ticket.message}</p>
            {ticket.messages?.map((m) => (
              <div key={m.id} className="list-item">
                <strong>{m.author}</strong>
                <p>{m.text}</p>
                {m.attachment && <a href={m.attachment + "?role=admin"}>Вложение</a>}
              </div>
            ))}
            {actions.includes("serviceReply") && ticket.status !== "Закрыта" && (
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (reply.trim() && (await core.mutate({ type: "replyCRM", id: ticket.id, body: reply })))
                    setReply("");
                }}
              >
                <Field label="Ответ">
                  <textarea value={reply} maxLength={2000} onChange={(e) => setReply(e.target.value)} />
                </Field>
                <Button type="submit" disabled={!reply.trim() || core.busy}>
                  Ответить
                </Button>
              </form>
            )}
          </div>
        )}
      </Card>
    );
  }
  return <Empty text="Нет доступных данных" />;
}
