import { ops } from "../../../packages/contracts/operations";
import { useState, useRef, useLayoutEffect, type ReactNode } from "react";
import {
  Kanban,
  LayoutList,
  Settings2,
  ChevronDown,
  Plus,
  Clock3,
  GripVertical,
} from "lucide-react";
import { money, type Snapshot, type Ticket } from "../../../packages/contracts";
import { cardLabels, type Config } from "../../../packages/contracts/crm";
import { builtins, moveIssue, type Row } from "../../../packages/contracts/crm-view";
import {
  SearchBox,
  Card,
  Button,
  Table,
  Badge,
  LinkButton,
} from "../../../packages/ui";
import type { Core } from "../../../packages/api-client";
export function Lanes({
  lanes,
  move,
  storage,
  empty = true,
  add, issue,
}: {
  lanes: {
    id: string;
    name: string;
    width: number;
    color: string;
    limit?: number;
    total?: string;
    items: { id: string; content: ReactNode; open: () => void }[];
  }[];
  move: (id: string, column: string) => void;
  storage: string;
  empty?: boolean;
  add?: (id: string) => void;
  issue?: (id:string,column:string)=>string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragging,setDragging]=useState("");
  const [fold, setFold] = useState<string[]>([]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.scrollLeft = Number(sessionStorage.getItem(storage));
    el.querySelectorAll<HTMLElement>("[data-scroll]").forEach(
      (n) =>
        (n.scrollTop = Number(
          sessionStorage.getItem(storage + n.dataset.scroll),
        )),
    );
  }, [storage]);
  return (
    <div
      ref={ref}
      className="crm-lanes"
      onScroll={(e) =>
        sessionStorage.setItem(storage, String(e.currentTarget.scrollLeft))
      }
    >
      {lanes.map((l) => {
        const hidden = fold.includes(l.id);
        const blocked=dragging&&issue?.(dragging,l.id);
        if (!empty && !l.items.length) return null;
        return (
          <section
            key={l.id}
            className={"crm-lane " + (hidden ? "fold" : "")+(dragging&&issue?(blocked?" drop-blocked":" drop-ready"):"")}
            style={{ width: hidden ? 50 : l.width, borderTopColor: l.color }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              setDragging("");
              if (lanes.some((x) => x.items.some((i) => i.id === id)) && !issue?.(id,l.id))
                move(id, l.id);
            }}
          >
            <button
              className="lane-title"
              onClick={() =>
                setFold(
                  hidden ? fold.filter((x) => x !== l.id) : [...fold, l.id],
                )
              }
            >
              <span>{l.name}</span>
              <b>
                {l.items.length}
                {l.limit ? "/" + l.limit : ""}
              </b>
              <ChevronDown size={16} />
            </button>
            {!!blocked&&<div className="drop-note">{blocked}</div>}
            {!hidden && (
              <>
                {l.total && (
                  <div className="lane-total">
                    {l.total}
                    {add && (
                      <button
                        className="op-add"
                        title={"Создать · " + l.name}
                        onClick={() => add(l.id)}
                      >
                        ＋
                      </button>
                    )}
                  </div>
                )}
                <div
                  className="lane-body"
                  data-scroll={l.id}
                  onScroll={(e) =>
                    sessionStorage.setItem(
                      storage + l.id,
                      String(e.currentTarget.scrollTop),
                    )
                  }
                >
                  {l.items.map((i) => (
                    <article
                      key={i.id}
                      role="button"
                      tabIndex={0}
                      draggable
                      onDragStart={(e) => {setDragging(i.id);e.dataTransfer.setData("text/plain", i.id)}} onDragEnd={()=>setDragging("")}
                      onClick={i.open}
                      onContextMenu={(e) => {
                        const target =
                          e.currentTarget.querySelector<HTMLButtonElement>(
                            ".quick",
                          );
                        if (target) {
                          e.preventDefault();
                          target.click();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && e.key === "Enter")
                          i.open();
                      }}
                      className="crm-tile"
                    >
                      {i.content}
                    </article>
                  ))}
                  {!l.items.length && <p className="lane-empty">Нет заявок</p>}
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
export function ServiceBoard({
  tickets,
  open,
  core,
  c,
}: {
  tickets: Ticket[];
  open: (t: Ticket) => void;
  core: Core;
  c: Config;
}) {
  return (
    <Lanes
      storage="serviceBoard"
      move={(id, col) => {
        const ticket = tickets.find((t) => t.id === id)!,
          stage = c.service.find((x) => x.id === col)!.stage;
        void core.mutate({
          type: "updateTicket",
          id,
          status: stage,
          partner: ticket.partner,
          engineerId: ticket.engineerId || "",
          message: "",
        });
      }}
      lanes={c.service.map((col) => ({
        ...col,
        width: 275,
        items: tickets
          .filter((t) => t.status === col.stage)
          .map((t) => ({
            id: t.id,
            open: () => open(t),
            content: (
              <>
                <small>
                  {t.id} · {t.kind}
                </small>
                <strong>{t.subject}</strong>
                <span>{t.customer}</span>
                <Badge>{t.priority}</Badge>
                <small>{t.owner}</small>
              </>
            ),
          })),
      }))}
    />
  );
}
export function display(r: Row, k: string, c: Config) {
  const v = r.cells[k];
  if (!v) return null;
  if (k === "priority")
    return (
      <span
        className="crm-priority"
        style={{ color: r.priority.color, background: r.priority.color + "14" }}
      >
        {v}
      </span>
    );
  if (k === "payment") return <Badge>{v}</Badge>;
  if (k === "amount") return <b>{money(r.o.amount)}</b>;
  if (k === "customer") return <strong>{v}</strong>;
  if (["due", "created"].includes(k))
    return (
      <span className="row">
        <Clock3 size={14} />
        {new Date(v).toLocaleString("ru-RU", {
          timeZone: c.timezone,
          dateStyle: "short",
          timeStyle: "short",
        })}
      </span>
    );
  return (
    <span>
      {c.fields.find((x) => x.id === k)?.name}
      {c.fields.some((x) => x.id === k) ? " · " : ""}
      {v}
    </span>
  );
}
export function Tile({ row: r, c }: { row: Row; c: Config }) {
  return (
    <div
      style={{ fontSize: c.font }}
      className={"tile-lines " + (c.compact ? "dense" : "")}
    >
      <small className="row between">
        {r.o.id}
        {r.late && <b className="late">Просрочено</b>}
        <GripVertical size={14} />
      </small>
      {c.card.map((k) => (
        <div key={k}>{display(r, k, c)}</div>
      ))}
    </div>
  );
}
export function filters(c: Config) {
  return [
    ...Object.entries(builtins).map(([id, name]) => ({
      id,
      name,
      pin: !c.hidden.includes(id),
      color: "",
      icon: "",
      counter: true,
    })),
    ...c.filters.filter((f) =>
      ["", "Все", "Личный", c.people[0].department, c.people[0].role].includes(
        f.scope,
      ),
    ),
  ];
}
export function searchRow(r: Row, q: string, s: Snapshot) {
  return [
    r.o.id,
    ...Object.values(r.cells),
    r.r.details.inn,
    r.r.details.phone,
    r.r.details.serial,
    ...s.devices
      .filter((x) => x.customer === r.o.customer)
      .map((x) => x.serial),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
export function Board({
  core,
  rows,
  c,
  open,
  filter,
  setFilter,
  go,
  search,
  setSearch,
  view,
  setView,
}: {
  core: Core;
  rows: Row[];
  c: Config;
  open: (id: string) => void;
  filter: string;
  setFilter: (v: string) => void;
  go: (v: string) => void;
  search: string;
  setSearch: (v: string) => void;
  view: string;
  setView: (v: string) => void;
}) {
  const [sort, setSort] = useState("Новые сверху"),
    [selected, select] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [target, setTarget] = useState("");
  const [quick, edit] = useState(""),
    [last, undo] = useState("");
  const [outcomes,report]=useState<{id:string,message:string,ok:boolean}[]>([]);
  const issue=(id:string,column:string)=>{const order=rows.find(x=>x.o.id===id)?.o;return order?moveIssue(core.data!,order,column):"Заявка не найдена"};
  const a = ops(core.data!);
  const previous = rows.find((x) => x.o.id === last);
  const result = rows
    .filter((r) => r.belongs(filter) && searchRow(r, search, core.data!))
    .sort((a, b) =>
      sort === "По сумме"
        ? b.o.amount - a.o.amount
        : sort === "По приоритету"
          ? c.priorities.indexOf(b.priority) - c.priorities.indexOf(a.priority)
          : sort === "По сроку"
            ? (a.cells.due || "~").localeCompare(b.cells.due || "~")
            : b.o.created.localeCompare(a.o.created),
    );
  result.sort(
    (x, y) =>
      Number(a.pinned.includes(y.o.id)) - Number(a.pinned.includes(x.o.id)),
  );
  const move = async (id: string, column: string) => {
    const reason =
      c.columns.find((x) => x.id === column)?.stage === "Отменён"
        ? window.prompt("Причина отказа")
        : "";
    if (reason === null) return null;
    const saved = await core.mutate({ type: "moveCRM", id, column, reason });
    if (saved) undo(id);
    return saved;
  };
  const save = (r: Row, patch: { owner?: string; priority?: string }) =>
    core.mutate({
      type: "editCRM",
      id: r.o.id,
      revision: r.r.revision,
      details: { ...r.r.details, ...patch },
      reason: "Быстрая правка",
    });
  const active = result.filter((r) => selected.includes(r.o.id));
  const toggle = (id: string) =>
    select(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  const fields = c.card.filter((k) => k !== "customer");
  return (
    <>
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Номер, клиент, ИНН, телефон"
        />
        <select
          aria-label="Фильтр заявок"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {filters(c).map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Сортировка"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {["Новые сверху", "По сумме", "По приоритету", "По сроку"].map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
        <div className="grow" />
        <div className="segmented">
          {[
            ["board", <Kanban key="k" size={17} />, "Доска"],
            ["table", <LayoutList key="l" size={17} />, "Список"],
          ].map(([id, icon, label]) => (
            <button
              key={String(id)}
              className={view === id ? "active" : ""}
              onClick={() => setView(String(id))}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
        <button
          className="icon-btn"
          title="Настроить доску"
          onClick={() => go("board")}
        >
          <Settings2 size={19} />
        </button>
      </div>
      <div className="row between wrap crm-summary">
        <span>
          {result.length} заявок ·{" "}
          {money(result.reduce((a, r) => a + r.o.amount, 0))}
        </span>
        {previous?.r.undo && (
          <LinkButton
            onClick={async () => {
              if (
                previous.r.undo &&
                (await core.mutate({
                  type: "undoStage",
                  id: previous.o.id,
                  stamp: previous.r.undo.stamp,
                }))
              )
                undo("");
            }}
          >
            ↶ Отменить перемещение {last}
          </LinkButton>
        )}
        <LinkButton onClick={() => go("filters")}>
          <Plus size={14} /> Создать фильтр
        </LinkButton>
      </div>
      {(view === "table" || active.length > 0) && (
        <div className="row wrap">
          <label>
            <input
              type="checkbox"
              checked={!!result.length && active.length === result.length}
              onChange={(e) =>
                select(e.target.checked ? result.map((r) => r.o.id) : [])
              }
            />{" "}
            Выбрать все
          </label>
          {!!active.length && (
            <>
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="">Выберите этап</option>
                {c.columns.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
              <Button
                disabled={!target || busy}
                onClick={async () => {
                  const reason=c.columns.find(x=>x.id===target)?.stage==="Отменён"?window.prompt("Причина отказа для выбранных заявок"):"";
                  if(reason===null)return;
                  setBusy(true);report([]);
                  for (const r of active) {
                    let message=issue(r.o.id,target);
                    let ok=false;
                    if(!message){
                      const saved=await core.mutate({type:"moveCRM",id:r.o.id,column:target,reason},e=>{message=e});
                      ok=!!saved;
                      if(ok){undo(r.o.id);select(prev=>prev.filter(id=>id!==r.o.id))}
                    }
                    report(prev=>[...prev,{id:r.o.id,ok,message:ok?"Перенесена":message||"Не удалось перенести"}]);
                  }
                  setBusy(false);
                }}
              >
                Перенести ({active.length})
              </Button>
            </>
          )}
        </div>
      )}
      {outcomes.length>0&&<Card title="Результат переноса" extra={<LinkButton onClick={()=>report([])}>Закрыть</LinkButton>}><Table columns={["Заявка","Результат"]} rows={outcomes.map(x=>[x.id,<span key={x.id} className={x.ok?"":"late"}>{x.message}</span>])}/></Card>}
      {view === "table" ? (
        <>
          {" "}
          <Table
            columns={[
              "",
              "Заявка",
              "Этап",
              ...fields.map(
                (k) =>
                  cardLabels[k] || c.fields.find((f) => f.id === k)?.name || k,
              ),
            ]}
            rows={result.map((r) => [
              <input
                key="c"
                type="checkbox"
                aria-label={r.o.id}
                checked={selected.includes(r.o.id)}
                onChange={() => toggle(r.o.id)}
              />,
              <LinkButton key="o" onClick={() => open(r.o.id)}>
                {r.o.id} · {r.o.customer}
              </LinkButton>,
              r.col.name,
              ...fields.map((k) => display(r, k, c)),
            ])}
          />
        </>
      ) : (
        <div style={{ background: c.background, borderRadius: 14 }}>
          <Lanes
            issue={issue}
            storage={"orders" + filter}
            add={(column) => {
              const col = c.columns.find((x) => x.id === column);
              if (col && ["Новая заявка", "В работе"].includes(col.stage))
                go("deals/create/" + column);
              else if (
                confirm(
                  "Этот этап требует прохождения предыдущих шагов. Создать заявку в начале воронки?",
                )
              )
                go("deals/create");
            }}
            empty={c.empty || !result.length}
            move={move}
            lanes={c.columns.map((col) => {
              const list = result.filter((r) => r.col.id === col.id);
              return {
                ...col,
                total: money(list.reduce((a, x) => a + x.o.amount, 0)),
                items: list.map((r) => ({
                  id: r.o.id,
                  open: () => open(r.o.id),
                  content: (
                    <>
                      <div
                        className="op-quick"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={"Выбрать " + r.o.id}
                          checked={selected.includes(r.o.id)}
                          onChange={() => toggle(r.o.id)}
                        />
                        <small>{r.cells.age} ч на этапе</small>
                        <button
                          title="Закрепить"
                          onClick={() =>
                            void core.mutate({
                              type: "pin",
                              id: r.o.id,
                              pinned: !a.pinned.includes(r.o.id),
                            })
                          }
                        >
                          {a.pinned.includes(r.o.id) ? "★" : "☆"}
                        </button>
                        <button
                          className="quick"
                          title="Быстрая правка"
                          onClick={() => edit(quick === r.o.id ? "" : r.o.id)}
                        >
                          •••
                        </button>
                      </div>
                      <Tile row={r} c={c} />
                      {quick === r.o.id && (
                        <div
                          className="stack"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            disabled={core.busy}
                            aria-label="Менеджер"
                            value={r.r.details.owner}
                            onChange={(e) =>
                              void save(r, { owner: e.target.value })
                            }
                          >
                            <option value="">Не назначен</option>
                            {c.people
                              .filter((p) => p.active)
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                          </select>
                          <select
                            disabled={core.busy}
                            aria-label="Приоритет"
                            value={r.priority.id}
                            onChange={(e) =>
                              void save(r, { priority: e.target.value })
                            }
                          >
                            {c.priorities.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </>
                  ),
                })),
              };
            })}
          />
        </div>
      )}
    </>
  );
}
