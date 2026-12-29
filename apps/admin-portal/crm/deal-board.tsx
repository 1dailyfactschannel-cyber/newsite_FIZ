import { Kanban, LayoutList, Plus, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { Core } from "../../../packages/api-client";
import { money } from "../../../packages/contracts";
import { cardLabels, type Config } from "../../../packages/contracts/crm";
import { moveIssue, type Row } from "../../../packages/contracts/crm-view";
import { ops } from "../../../packages/contracts/operations";
import { Button, Card, LinkButton, SearchBox, Table } from "../../../packages/ui";
import { CompactSelect } from "../../../packages/ui/compact-select";
import { CreateAction } from "../../../packages/ui/create-action";
import { Tile, display, filters, searchRow } from "./board-view";
import { Lanes } from "./lanes";
export function Board({
  core,
  rows,
  c,
  open,
  filter,
  setFilter,
  operators,
  setOperators,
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
  operators: string[];
  setOperators: (v: string[]) => void;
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
  const [outcomes, report] = useState<{ id: string; message: string; ok: boolean }[]>([]);
  useEffect(() => {
    if (!last) return;
    const timeout = setTimeout(() => undo(""), 10000);
    return () => clearTimeout(timeout);
  }, [last]);
  const issue = (id: string, column: string) => {
    const order = rows.find((x) => x.o.id === id)?.o;
    return order ? moveIssue(core.data!, order, column) : "Заявка не найдена";
  };
  const a = ops(core.data!);
  const previous = rows.find((x) => x.o.id === last);
  const result = rows
    .filter(
      (r) =>
        r.belongs(filter) &&
        searchRow(r, search, core.data!) &&
        (!operators.length || operators.includes(r.r.details.owner)),
    )
    .sort((a, b) =>
      sort === "По сумме"
        ? b.o.amount - a.o.amount
        : sort === "По приоритету"
          ? c.priorities.indexOf(b.priority) - c.priorities.indexOf(a.priority)
          : sort === "По сроку"
            ? (a.cells.due || "~").localeCompare(b.cells.due || "~")
            : b.o.created.localeCompare(a.o.created),
    );
  result.sort((x, y) => Number(a.pinned.includes(y.o.id)) - Number(a.pinned.includes(x.o.id)));
  const move = async (id: string, column: string) => {
    const reason = c.columns.find((x) => x.id === column)?.stage === "Отменён" ? window.prompt("Причина отказа") : "";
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
  const toggle = (id: string) => select(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const fields = c.card.filter((k) => k !== "customer");
  return (
    <>
      <div className="toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Номер, клиент, ИНН, телефон" />
        <CompactSelect
          label="Фильтр заявок"
          options={filters(c).map((f) => ({ id: f.id, name: f.name }))}
          value={filter}
          onChange={setFilter}
          allowEmpty={false}
        />
        <CompactSelect
          label="Операторы"
          placeholder="Все операторы"
          options={c.people}
          multiple
          value={operators}
          onChange={setOperators}
        />
        <CompactSelect
          label="Сортировка"
          options={["Новые сверху", "По сумме", "По приоритету", "По сроку"]}
          value={sort}
          onChange={setSort}
          allowEmpty={false}
        />
        <CreateAction label="Новая заявка" onClick={() => go("deals/create")} />
        <div className="grow" />
        <div className="segmented">
          {[
            ["board", <Kanban key="k" size={17} />, "Доска"],
            ["table", <LayoutList key="l" size={17} />, "Список"],
          ].map(([id, icon, label]) => (
            <button key={String(id)} className={view === id ? "active" : ""} onClick={() => setView(String(id))}>
              {icon}
              {label}
            </button>
          ))}
        </div>
        <button className="icon-btn" title="Настроить доску" onClick={() => go("board")}>
          <Settings2 size={19} />
        </button>
      </div>
      <div className="row between wrap crm-summary">
        <span>
          {result.length} заявок · {money(result.reduce((a, r) => a + r.o.amount, 0))}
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
              onChange={(e) => select(e.target.checked ? result.map((r) => r.o.id) : [])}
            />{" "}
            Выбрать все
          </label>
          {!!active.length && (
            <>
              <CompactSelect
                label="Этап"
                placeholder="Выберите этап"
                options={c.columns}
                value={target}
                onChange={setTarget}
              />
              <Button
                disabled={!target || busy}
                onClick={async () => {
                  const reason =
                    c.columns.find((x) => x.id === target)?.stage === "Отменён"
                      ? window.prompt("Причина отказа для выбранных заявок")
                      : "";
                  if (reason === null) return;
                  setBusy(true);
                  report([]);
                  for (const r of active) {
                    let message = issue(r.o.id, target);
                    let ok = false;
                    if (!message) {
                      const saved = await core.mutate({ type: "moveCRM", id: r.o.id, column: target, reason }, (e) => {
                        message = e;
                      });
                      ok = !!saved;
                      if (ok) {
                        undo(r.o.id);
                        select((prev) => prev.filter((id) => id !== r.o.id));
                      }
                    }
                    report((prev) => [
                      ...prev,
                      { id: r.o.id, ok, message: ok ? "Перенесена" : message || "Не удалось перенести" },
                    ]);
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
      {outcomes.length > 0 && (
        <Card title="Результат переноса" extra={<LinkButton onClick={() => report([])}>Закрыть</LinkButton>}>
          <Table
            columns={["Заявка", "Результат"]}
            rows={outcomes.map((x) => [
              x.id,
              <span key={x.id} className={x.ok ? "" : "late"}>
                {x.message}
              </span>,
            ])}
          />
        </Card>
      )}
      {view === "table" ? (
        <>
          {" "}
          <Table
            columns={[
              "",
              "Заявка",
              "Этап",
              ...fields.map((k) => cardLabels[k] || c.fields.find((f) => f.id === k)?.name || k),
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
              if (col && ["Новая заявка", "В работе"].includes(col.stage)) go("deals/create/" + column);
              else if (confirm("Этот этап требует прохождения предыдущих шагов. Создать заявку в начале воронки?"))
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
                      <div className="op-quick" onClick={(e) => e.stopPropagation()}>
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
                        <div className="stack" onClick={(e) => e.stopPropagation()}>
                          <CompactSelect
                            disabled={core.busy}
                            label="Менеджер"
                            options={c.people.filter((p) => p.active)}
                            placeholder="Не назначен"
                            value={r.r.details.owner}
                            onChange={(owner) => void save(r, { owner })}
                          />
                          <CompactSelect
                            disabled={core.busy}
                            label="Приоритет"
                            options={c.priorities}
                            value={r.priority.id}
                            onChange={(priority) => void save(r, { priority })}
                            allowEmpty={false}
                          />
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
