import { ChevronDown, ChevronUp, GripVertical, Trash2 } from "lucide-react";
import { type ReactNode } from "react";
import { split } from "../../../packages/contracts/crm-view";
import { Button, Field } from "../../../packages/ui";
import { CompactSelect, type SelectOption as Option } from "../../../packages/ui/compact-select";
export function Input({
  name,
  v,
  set,
  list,
  type = "text",
  hint = "",
  multi = false,
}: {
  name: string;
  v: string;
  set: (v: string) => void;
  list?: readonly Option[];
  type?: string;
  hint?: string;
  multi?: boolean;
}) {
  if (list)
    return (
      <div className="field">
        <span>{name}</span>
        {multi ? (
          <CompactSelect
            label={name}
            options={list}
            multiple
            value={split(v)}
            onChange={(values) => set(values.join(","))}
          />
        ) : (
          <CompactSelect label={name} options={list} value={v} onChange={set} />
        )}{" "}
        {hint && <small>{hint}</small>}
      </div>
    );
  return (
    <Field label={name}>
      {type === "textarea" ? (
        <textarea value={v} onChange={(e) => set(e.target.value)} />
      ) : (
        <input type={type} value={v} onChange={(e) => set(e.target.value)} />
      )}
      {hint && <small>{hint}</small>}
    </Field>
  );
}

export function Check({ name, v, set }: { name: string; v: boolean; set: (b: boolean) => void }) {
  return (
    <label className="check-row">
      <input type="checkbox" checked={v} onChange={(e) => set(e.target.checked)} />
      {name}
    </label>
  );
}

export function choose(list: string[], key: string, on: boolean) {
  return on ? [...list, key] : list.filter((x) => x !== key);
}

export const id = () => crypto.randomUUID();

export function Editor<T extends { id: string; name: string }>({
  rows,
  update,
  create,
  render,
  protect = 0,
  locked = false,
}: {
  rows: T[];
  update: (rows: T[]) => void;
  create?: () => T;
  render: (item: T, set: (patch: Partial<T>) => void) => ReactNode;
  protect?: number;
  locked?: boolean;
}) {
  function move(i: number, j: number) {
    if (i < protect || j < protect || j >= rows.length || i >= rows.length) return;
    const next = [...rows];
    next.splice(j, 0, ...next.splice(i, 1));
    update(next);
  }
  return (
    <div className="stack">
      {rows.map((x, i) => (
        <div
          className="edit-line"
          key={x.id}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.stopPropagation();
            move(
              rows.findIndex((x) => x.id === e.dataTransfer.getData("text/plain")),
              i,
            );
          }}
        >
          <div className="row">
            <span draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", x.id)}>
              <GripVertical size={18} />
            </span>
            <b className="grow">{x.name || "Без названия"}</b>
            {i >= protect && (
              <>
                <button title="Выше" className="icon-btn" disabled={i === protect} onClick={() => move(i, i - 1)}>
                  <ChevronUp size={16} />
                </button>
                <button
                  title="Ниже"
                  className="icon-btn"
                  disabled={i === rows.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ChevronDown size={16} />
                </button>
                {!locked && (
                  <button
                    title="Удалить из проекта настроек"
                    className="icon-btn"
                    onClick={() => update(rows.filter((y) => y !== x))}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </>
            )}
          </div>
          <details>
            <summary>Настроить</summary>
            <div className="crm-grid">{render(x, (p) => update(rows.map((y) => (y === x ? { ...x, ...p } : y))))}</div>
          </details>
        </div>
      ))}
      {create && (
        <Button variant="secondary" onClick={() => update([...rows, create()])}>
          + Добавить
        </Button>
      )}
    </div>
  );
}

export function fields<T extends object>(x: T, set: (p: Partial<T>) => void) {
  return function renderField(
    k: keyof T,
    name: string,
    list?: readonly Option[],
    type?: string,
    hint?: string,
    multi = false,
  ) {
    const v = x[k],
      change = (value: unknown) => set({ [k]: value } as Partial<T>);
    return typeof v === "boolean" ? (
      <Check key={String(k)} name={name} v={v} set={change} />
    ) : (
      <Input
        key={String(k)}
        name={name}
        list={list}
        v={String(v)}
        type={typeof v === "number" ? "number" : type}
        set={(v) => change(typeof x[k] === "number" ? Number(v) : v)}
        hint={hint}
        multi={multi}
      />
    );
  };
}
