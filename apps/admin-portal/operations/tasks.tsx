import { useState } from "react";
import { tasks, taskStates, type Work } from "../../../packages/contracts/operations";
import type { Item } from "../../../packages/contracts/crm";
import { getCRM, split } from "../../../packages/contracts/crm-view";
import type { Core } from "../../../packages/api-client";
import { Button, Card, Table, LinkButton, SearchBox } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { CreateAction } from "../../../packages/ui/create-action";
import { CompactSelect } from "../../../packages/ui/compact-select";
import { Lanes } from "../crm/board";
export const local = (v: string | number) => {
  if (!v) return "";
  const d = new Date(v);
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const when = (v: string) =>
  v
    ? new Date(v).toLocaleString("ru-RU", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "Без срока";
const state = (t: Item) => taskStates[t.done ? 2 : t.started ? 1 : 0];
export function Tasks({
  core,
  id,
  parentId,
  time,
  go,
}: {
  core: Core;
  id?: string;
  parentId?: string;
  time: number;
  go: (s: string) => void;
}) {
  const s = core.data!,
    all = tasks(s),
    staff = getCRM(s).config.people.filter((p) => p.active),
    current = all.find((t) => t.id === id),
    parent = all.find((t) => t.id === parentId);
  const [q, search] = useState(""),
    [view, mode] = useState("Список"),
    [filter, pick] = useState("Все"),
    [operators, setOperators] = useState<string[]>([]),
    [offset, shift] = useState(0);
  const links = [
    ...s.orders.map((x) => ({
      id: "deals/" + x.id,
      name: x.id + " · " + x.customer,
    })),
    ...s.customers.map((x) => ({ id: "clients/" + x.id, name: x.name })),
    ...s.devices.map((x) => ({
      id: "devices/" + x.id,
      name: x.model + " · " + x.serial,
    })),
    ...s.tickets
      .filter((t) => t.kind === "Ремонт")
      .map((x) => ({ id: "repairs/" + x.id, name: x.id + " · " + x.subject })),
  ];
  const late = (t: Item) => !t.done && Date.parse(t.due) < time;
  const chosen = all
    .filter(
      (t) =>
        (t.body + " " + t.link).toLowerCase().includes(q.toLowerCase()) &&
        (!operators.length || operators.includes(t.who)) &&
        {
          Все: true,
          Мои: t.who === "me",
          "Поставленные мной": t.author === "me",
          Наблюдаю: t.watch?.includes("me"),
          Просроченные: late(t),
          Повторяющиеся: t.repeat !== "Нет",
          Открытые: !t.done,
        }[filter],
    )
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due || "~").localeCompare(b.due || "~"));
  const open = (id: string) => go("tasks/" + id);
  const change = async (t: Item, v: string) => {
    const target = taskStates.find((x) => x === v);
    if (!t.done && target && state(t) !== target)
      return core.mutate({
        type: "taskState",
        id: t.id,
        state: target,
        stamp: t.stamp || "",
      });
  };
  const status = (t: Item) => (
    <CompactSelect
      label="Статус задачи"
      disabled={core.busy || t.done}
      value={state(t)}
      options={taskStates}
      onChange={(value) => void change(t, value)}
      allowEmpty={false}
    />
  );
  const person = (t: Item) => staff.find((p) => p.id === t.who)?.name || "Без исполнителя";
  const due = (t: Item) => <small className={late(t) ? "late" : ""}>{when(t.due)}</small>;
  const title = (t: Item) => (
    <LinkButton onClick={() => open(t.id)}>
      {t.parent ? "↳ " : ""}
      {t.body}
    </LinkButton>
  );
  const [stamp, setStamp] = useState(current?.stamp || "");
  const [reason, setReason] = useState("");
  const [data, set] = useState<Work>(() => ({
    body: current?.body || "",
    who: current?.who || "me",
    watch: current?.watch || [],
    steps: current?.steps || [],
    repeat: current?.repeat || "Нет",
    due: current?.due || "",
    link: current?.link || parent?.link || "",
    parent: current?.parent || parent?.id || "",
  }));
  const patch = (d: Partial<Work>) => set({ ...data, ...d });
  if (id) {
    if (!current && id !== "new") return <Card>Задача не найдена</Card>;
    return (
      <div className="record-workspace">
        <section className="record-content">
          <Card
            title={current ? "Задача" : "Новая задача"}
            extra={
              current &&
              (current.done && current.repeat === "Нет" ? (
                <Button
                  disabled={core.busy}
                  variant="secondary"
                  onClick={async () => {
                    const reason = prompt("Причина возвращения в работу");
                    if (
                      reason?.trim() &&
                      (await core.mutate({
                        type: "taskState",
                        id: current.id,
                        state: "В работе",
                        stamp: current.stamp || "",
                        reason,
                      }))
                    )
                      go("tasks");
                  }}
                >
                  Вернуть в работу
                </Button>
              ) : (
                status(current)
              ))
            }
          >
            <fieldset className="stack op-fields" disabled={current?.done || core.busy}>
              <Input name="Что нужно сделать" type="textarea" v={data.body} set={(body) => patch({ body })} />
              <h3>Чек-лист</h3>
              {data.steps.map((x, i) => (
                <div className="row" key={i}>
                  <input
                    type="checkbox"
                    checked={x.done}
                    onChange={() =>
                      patch({
                        steps: data.steps.map((a) => (a === x ? { ...x, done: !x.done } : a)),
                      })
                    }
                  />
                  <input
                    aria-label="Пункт"
                    value={x.name}
                    onChange={(e) =>
                      patch({
                        steps: data.steps.map((a) => (a === x ? { ...x, name: e.target.value } : a)),
                      })
                    }
                  />
                  <button type="button" onClick={() => patch({ steps: data.steps.filter((a) => a !== x) })}>
                    ×
                  </button>
                </div>
              ))}
              <LinkButton onClick={() => patch({ steps: [...data.steps, { name: "", done: false }] })}>
                + Добавить пункт
              </LinkButton>
              {!current?.done && (
                <Button
                  disabled={
                    !data.body.trim() ||
                    !data.who ||
                    data.steps.some((x) => !x.name.trim()) ||
                    (!!current && current.due !== data.due && !reason.trim()) ||
                    (!!current && (current.stamp || "") !== stamp)
                  }
                  onClick={async () => {
                    if (
                      await core.mutate({
                        type: "taskSave",
                        data,
                        id: current?.id || "",
                        stamp,
                        reason,
                      })
                    )
                      go("tasks");
                  }}
                >
                  Сохранить задачу
                </Button>
              )}
            </fieldset>
          </Card>
          {current && (
            <Card title="Подзадачи">
              {all
                .filter((t) => t.parent === current.id)
                .map((t) => (
                  <div key={t.id} className="row between list-item">
                    {title(t)}
                    {status(t)}
                  </div>
                ))}
              {!current.done && !current.parent && (
                <Button variant="secondary" onClick={() => go("tasks/new/" + current.id)}>
                  + Подзадача
                </Button>
              )}
            </Card>
          )}
          {current?.changes?.length ? (
            <Card title="История изменений">
              {current.changes.map((x, i) => (
                <div className="list-item" key={i}>
                  <small>{when(x.at)}</small>
                  <p>{x.text}</p>
                </div>
              ))}
            </Card>
          ) : null}
          {current && (current.stamp || "") !== stamp && !current.done && (
            <Card title="Задача изменена">
              <p>Загрузите свежую версию перед сохранением. Несохранённые поля будут заменены.</p>
              <Button
                onClick={() => {
                  set({
                    body: current.body,
                    who: current.who,
                    watch: current.watch || [],
                    steps: current.steps || [],
                    repeat: current.repeat,
                    due: current.due,
                    link: current.link || "",
                    parent: current.parent || "",
                  });
                  setStamp(current.stamp || "");
                  setReason("");
                }}
              >
                Загрузить версию
              </Button>
            </Card>
          )}
        </section>
        <aside className="record-settings">
          <h2>Параметры</h2>
          <fieldset className="stack op-fields" disabled={current?.done || core.busy}>
            <Input name="Исполнитель" v={data.who} list={staff} set={(who) => patch({ who })} />
            <Input
              name="Наблюдатели"
              v={data.watch.join(",")}
              multi
              list={staff}
              set={(x) => patch({ watch: split(x) })}
            />
            <Input
              name="Срок"
              type="datetime-local"
              v={local(data.due)}
              set={(x) => patch({ due: x ? new Date(x).toISOString() : "" })}
            />
            {!!current && current.due !== data.due && (
              <Input name="Причина переноса срока" v={reason} set={setReason} />
            )}
            {!data.parent && (
              <Input
                name="Повтор"
                v={data.repeat}
                list={["Нет", "Ежедневно", "Еженедельно", "Ежемесячно"]}
                set={(x) => patch({ repeat: (x || "Нет") as Work["repeat"] })}
              />
            )}
            {!current && (
              <Input name="Связать с записью" list={links} v={data.link} set={(link) => patch({ link, parent: "" })} />
            )}
            <Input
              name="Родительская задача"
              list={all.filter((t) => !t.parent && !t.done && t.id !== id).map((t) => ({ id: t.id, name: t.body }))}
              v={data.parent}
              set={(parent) =>
                patch({
                  parent,
                  repeat: "Нет",
                  link: all.find((t) => t.id === parent)?.link || data.link,
                })
              }
            />
          </fieldset>
          {data.link && <a href={"#" + data.link}>{links.find((x) => x.id === data.link)?.name}</a>}
        </aside>
      </div>
    );
  }
  const date = new Date(time),
    month = new Date(date.getFullYear(), date.getMonth() + offset, 1),
    start = (month.getDay() + 6) % 7;
  return (
    <>
      <div className="toolbar">
        <SearchBox value={q} onChange={search} placeholder="Поиск задач" />
        <CompactSelect
          label="Фильтр задач"
          value={filter}
          onChange={pick}
          options={["Все", "Открытые", "Мои", "Поставленные мной", "Наблюдаю", "Просроченные", "Повторяющиеся"]}
          allowEmpty={false}
        />
        <CompactSelect
          label="Операторы"
          placeholder="Все операторы"
          options={getCRM(s).config.people}
          multiple
          value={operators}
          onChange={setOperators}
        />
        <CreateAction label="Новая задача" onClick={() => go("tasks/new")} />
        <div className="grow" />
        {["Список", "Канбан", "Календарь"].map((x) => (
          <Button key={x} variant={view === x ? "primary" : "secondary"} onClick={() => mode(x)}>
            {x}
          </Button>
        ))}
      </div>
      {view === "Список" ? (
        <Card>
          <Table
            columns={["Задача", "Исполнитель", "Срок", "Чек-лист", "Статус"]}
            rows={chosen.map((t) => [
              title(t),
              person(t),
              due(t),
              t.steps?.length ? t.steps.filter((x) => x.done).length + "/" + t.steps.length : "—",
              status(t),
            ])}
          />
        </Card>
      ) : view === "Канбан" ? (
        <Lanes
          storage="tasks"
          move={(id, col) => void change(all.find((t) => t.id === id)!, col)}
          lanes={taskStates.map((x, i) => ({
            id: x,
            name: x,
            color: ["#5578b8", "#bb8126", "#168869"][i],
            width: 305,
            items: chosen
              .filter((t) => state(t) === x)
              .map((t) => ({
                id: t.id,
                open: () => open(t.id),
                content: (
                  <div className="stack">
                    <b>{t.body}</b>
                    {person(t)}
                    {due(t)}
                  </div>
                ),
              })),
          }))}
        />
      ) : (
        <Card
          title={month.toLocaleDateString("ru", {
            month: "long",
            year: "numeric",
          })}
          extra={
            <div className="row">
              <Button variant="secondary" onClick={() => shift(offset - 1)}>
                ←
              </Button>
              <LinkButton onClick={() => shift(0)}>Сегодня</LinkButton>
              <Button variant="secondary" onClick={() => shift(offset + 1)}>
                →
              </Button>
            </div>
          }
        >
          <div className="op-calendar">
            {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((x) => (
              <strong key={x}>{x}</strong>
            ))}
            {Array.from({ length: 42 }, (_, i) => {
              const dt = new Date(month.getFullYear(), month.getMonth(), 1 + i - start, 12),
                day = local(+dt).slice(0, 10);
              return (
                <div
                  key={i}
                  style={{
                    opacity: dt.getMonth() === month.getMonth() ? 1 : 0.5,
                    background: local(time).startsWith(day) ? "#dff4eb" : "",
                  }}
                >
                  {dt.getDate()}
                  {chosen
                    .filter((t) => local(t.due).startsWith(day))
                    .map((t) => (
                      <div key={t.id}>{title(t)}</div>
                    ))}
                </div>
              );
            })}
          </div>
          <h3>Без срока</h3>
          {chosen
            .filter((t) => !t.due)
            .map((t) => (
              <div key={t.id}>{title(t)}</div>
            ))}
        </Card>
      )}
    </>
  );
}
