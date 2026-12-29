import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import { type Snapshot } from "../../../packages/contracts";
import { events, type CRM, type Config } from "../../../packages/contracts/crm";
import { rowFor, ruleIssue } from "../../../packages/contracts/crm-view";
import { Button, Card } from "../../../packages/ui";
import { Tile } from "./board";
import { Input } from "./settings-fields";
export function StaffTransfer({ core, crm }: { core: Core; crm: CRM }) {
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const people = crm.config.people;
  return (
    <Card title="Передача нагрузки">
      <div className="crm-grid">
        <Input name="Передать от" v={from} set={setFrom} list={people.map((p) => ({ id: p.id, name: p.name }))} />
        <Input
          name="Передать кому"
          v={to}
          set={setTo}
          list={people.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name }))}
        />
      </div>
      <Button
        disabled={core.busy || !from || !to || from === to}
        onClick={() => {
          if (confirm("Передать заявки и незавершённые задачи выбранному сотруднику?"))
            void core.mutate({ type: "transferStaff", source: from, target: to });
        }}
      >
        Передать
      </Button>
      <small>Доступно для сотрудников сохранённого справочника.</small>
    </Card>
  );
}

export function RulePreview({ core, c, crm }: { core: Core; c: Config; crm: CRM }) {
  const [id, select] = useState(""),
    [event, setEvent] = useState<(typeof events)[number]>("Новая заявка"),
    [time] = useState(() => Date.now());
  const s = core.data!,
    o = s.orders.find((x) => x.id === id);
  const row = o ? rowFor(s, o, crm, time) : null;
  return (
    <Card title="Проверка правил без выполнения">
      <p className="muted">Условия черновика проверяются по сохранённым данным заявки.</p>
      <div className="crm-grid">
        <Input
          name="Заявка"
          v={id}
          set={select}
          list={s.orders.map((x) => ({ id: x.id, name: x.id + " · " + x.customer }))}
        />
        <Input name="Событие" v={event} set={(v) => setEvent(events.find((e) => e === v) || events[0])} list={events} />
      </div>
      {row &&
        c.rules.map((rule) => {
          const issue = ruleIssue(rule, event, row.cells);
          return (
            <div className="list-item" key={rule.id}>
              <b>{rule.name}</b>
              <p>
                {rule.event} →{" "}
                {rule.conditions?.length
                  ? rule.conditions
                      .map((t) => t.field + " " + t.op + " " + t.value)
                      .join(rule.matchAll === false ? " ИЛИ " : " И ")
                  : rule.value
                    ? rule.field + " = " + rule.value
                    : "Любая заявка"}{" "}
                → {rule.action} · {rule.target}
              </p>
              <small>{issue || "Условие выполнено · действие не запускалось"}</small>
            </div>
          );
        })}
      <h3>Последние запуски</h3>
      {Object.entries(crm.records)
        .flatMap(([order, r]) =>
          r.log.filter((x) => x.text.startsWith("Автоматизация ·")).map((x) => ({ ...x, order })),
        )
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 20)
        .map((x, i) => (
          <div className="list-item" key={i}>
            <a href={"#deals/" + x.order}>{x.order}</a> · {x.text}
            <small>{new Date(x.at).toLocaleString("ru-RU")}</small>
          </div>
        ))}
    </Card>
  );
}

export function Preview({ c, s }: { c: Config; s: Snapshot }) {
  const [time] = useState(() => Date.now());
  if (!s.orders.length || !c.columns.length || !c.priorities.length) return <p>Нет данных для просмотра</p>;
  const row = rowFor(s, s.orders[0], { config: c, records: {}, alerts: [], version: 0, previous: [] }, time);
  return (
    <div className="crm-grid" style={{ background: c.background, padding: 15 }}>
      <div className="crm-tile">
        <Tile c={c} row={row} />
      </div>
      <div>
        {c.blocks.map((b) => (
          <div key={b.id}>
            <b>{b.name}</b>
            <p>
              {c.fields
                .filter((x) => x.block === b.id && x.visible)
                .map((x) => x.name)
                .join(" · ")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
