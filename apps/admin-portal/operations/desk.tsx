import { useState, type ReactNode } from "react";
import type { Core } from "../../../packages/api-client";
import {
  ops,
  tasks,
  widgets,
  type Desk,
} from "../../../packages/contracts/operations";
import { money } from "../../../packages/contracts";
import { getCRM, type Row } from "../../../packages/contracts/crm-view";
import { Button, LinkButton, Card } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { CreateAction } from "../../../packages/ui/create-action";
import { local, when } from "./tasks";
export function Dashboard({
  core,
  rows,
  time,
  onCreate,
}: {
  core: Core;
  rows: Row[];
  time: number;
  onCreate: () => void;
}) {
  const s = core.data!,
    c = getCRM(s).config,
    desk = ops(s).desk;
  const [draft, set] = useState<Desk | null>(null);
  const d = draft || desk,
    patch = (v: Partial<Desk>) => set({ ...d, ...v });
  const today = local(time).slice(0, 10),
    work = tasks(s).filter(
      (t) => t.who === "me" && !t.done && local(t.due).startsWith(today),
    );
  const paid = rows
    .filter(
      (r) =>
        r.o.payment === "Оплачено" &&
        local(r.o.created).startsWith(today.slice(0, 7)),
    )
    .reduce((n, r) => n + r.o.amount, 0);
  const pct = Math.round((paid * 100) / (d.plan || 1));
  const line = (href: string, label: string, info: string, key = href) => (
    <a key={key} href={"#" + href} className="op-line">
      <span>{label}</span>
      <small>{info}</small>
    </a>
  );
  const content: Record<(typeof widgets)[number], ReactNode> = {
    "План продаж": (
      <>
        <div className="row between">
          <h2>{money(paid)}</h2>
          <b>{pct}%</b>
        </div>
        <progress max="100" value={pct} />
        <small>Из {money(d.plan)} · оплаченные заявки этого месяца</small>
      </>
    ),
    Сегодня: work.map((t) =>
      line("tasks/" + t.id, t.body, local(t.due).slice(-5)),
    ),
    "Требуют внимания": rows
      .filter((r) => r.belongs("attention"))
      .map((r) =>
        line(
          "deals/" + r.o.id,
          r.o.customer,
          [
            r.late ? "Просрочено" : "",
            !r.r.details.owner ? "Не назначен" : "",
            r.flags.docs ? "Проверка" : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      ),
    Документы: s.documents
      .filter((x) => x.status === "На проверке")
      .map((x) => line("deals/" + x.orderId, x.title, x.customer, x.id)),
    Напоминания: rows
      .flatMap((r) =>
        r.r.items
          .filter((x) => x.kind === "Напоминание" && !x.done)
          .map((x) => ({ ...x, order: r.o.id })),
      )
      .sort((a, b) => a.due.localeCompare(b.due))
      .map((x) => line("deals/" + x.order, x.body, when(x.due), x.id)),
    Команда: c.people
      .filter((p) => p.active)
      .map((p) =>
        line(
          "staff",
          p.name,
          rows.filter((r) => r.flags.active && r.r.details.owner === p.id)
            .length + " в работе",
          p.id,
        ),
      ),
    "Последние действия": s.audit
      .slice(0, 12)
      .map((x) => line("audit", x.action, when(x.created), x.id)),
    Сервис: s.tickets
      .filter((t) => t.status !== "Закрыта")
      .map((t) => line("support/" + t.id, t.subject, t.status)),
  };
  return (
    <div className="stack">
      <div className="toolbar">
        <span className="small">
          {new Date(time).toLocaleDateString("ru-RU", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}{" "}
          · {c.name}
        </span>
        <div className="grow"/>
        <CreateAction label="Новая заявка" onClick={onCreate}/>
        <Button variant="secondary" onClick={() => set(draft ? null : desk)}>
          {draft ? "Отменить" : "Настроить рабочий стол"}
        </Button>
      </div>
      {draft && (
        <Card title="Виджеты и интерфейс">
          <div className="row wrap">
            {["Руководитель", "Менеджер", "Сервис"].map((x) => (
              <LinkButton
                key={x}
                onClick={() =>
                  patch({
                    layout:
                      x === "Менеджер"
                        ? [
                            "Сегодня",
                            "Напоминания",
                            "Требуют внимания",
                            "Документы",
                          ]
                        : x === "Сервис"
                          ? ["Сервис", "Сегодня", "Команда", "Напоминания"]
                          : [...widgets],
                  })
                }
              >
                {x}
              </LinkButton>
            ))}
          </div>
          <div className="crm-grid">
            {[...d.layout, ...widgets.filter((x) => !d.layout.includes(x))].map(
              (x, i) => (
                <div className="row" key={x}>
                  <label>
                    <input
                      type="checkbox"
                      checked={d.layout.includes(x)}
                      onChange={() =>
                        patch({
                          layout: d.layout.includes(x)
                            ? d.layout.filter((y) => y !== x)
                            : [...d.layout, x],
                        })
                      }
                    />
                    {x}
                  </label>
                  {d.layout.includes(x) && (
                    <>
                      <button
                        disabled={!i}
                        onClick={() => {
                          const l = [...d.layout];
                          l.splice(i, 1);
                          l.splice(i - 1, 0, x);
                          patch({ layout: l });
                        }}
                      >
                        ↑
                      </button>
                      <button
                        onClick={() =>
                          patch({
                            wide: d.wide.includes(x)
                              ? d.wide.filter((y) => y !== x)
                              : [...d.wide, x],
                          })
                        }
                      >
                        {d.wide.includes(x) ? "½" : "↔"}
                      </button>
                    </>
                  )}
                </div>
              ),
            )}
          </div>
          <div className="crm-grid">
            {(["plan", "left", "second", "right"] as const).map((k, i) => (
              <Input
                key={k}
                type="number"
                name={
                  [
                    "План на месяц, ₽",
                    "Меню, 200–310 px",
                    "Подменю, 160–280 px",
                    "Параметры, 280–490 px",
                  ][i]
                }
                v={String(d[k])}
                set={(x) => patch({ [k]: +x })}
              />
            ))}
          </div>
          <div className="row wrap">
            <label>
              <input
                type="checkbox"
                checked={d.density}
                onChange={() => patch({ density: !d.density })}
              />{" "}
              Компактный режим
            </label>
            <label>
              <input
                type="checkbox"
                checked={d.autosave}
                onChange={() => patch({ autosave: !d.autosave })}
              />{" "}
              Автосохранение параметров заявки
            </label>
            <Button
              disabled={core.busy}
              onClick={async () => {
                if (await core.mutate({ type: "desk", data: d })) set(null);
              }}
            >
              Сохранить
            </Button>
          </div>
        </Card>
      )}
      <div className="op-desk">
        {d.layout.map((k) => (
          <div
            key={k}
            style={{ gridColumn: d.wide.includes(k) ? "1/-1" : undefined }}
          >
            <Card title={k}>
              <div className="op-list">
                {Array.isArray(content[k]) && !content[k].length ? (
                  <small>Пока нет записей</small>
                ) : (
                  content[k]
                )}
              </div>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
