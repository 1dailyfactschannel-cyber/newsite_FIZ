import { Clock3, GripVertical } from "lucide-react";
import { money, type Snapshot } from "../../../packages/contracts";
import { type Config } from "../../../packages/contracts/crm";
import { builtins, type Row } from "../../../packages/contracts/crm-view";
import { paymentMethodLabel } from "../../../packages/contracts/payment";
import { Badge } from "../../../packages/ui";
export function display(r: Row, k: string, c: Config) {
  const v = r.cells[k];
  if (!v) return null;
  if (k === "priority")
    return (
      <span className="crm-priority" style={{ color: r.priority.color, background: r.priority.color + "14" }}>
        {v}
      </span>
    );
  if (k === "payment")
    return (
      <>
        <Badge>{r.paymentDisplay}</Badge>
        {r.o.paymentMethod && <small>{paymentMethodLabel(r.o)}</small>}
      </>
    );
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
    <div style={{ fontSize: c.font }} className={"tile-lines " + (c.compact ? "dense" : "")}>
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
    ...c.filters.filter((f) => ["", "Все", "Личный", c.people[0].department, c.people[0].role].includes(f.scope)),
  ];
}

export function searchRow(r: Row, q: string, s: Snapshot) {
  return [
    r.o.id,
    ...Object.values(r.cells),
    r.r.details.inn,
    r.r.details.phone,
    r.r.details.serial,
    ...s.devices.filter((x) => x.customer === r.o.customer).map((x) => x.serial),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
