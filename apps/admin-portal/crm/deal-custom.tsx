import { type Core } from "../../../packages/api-client";
import { type Config, type Extra } from "../../../packages/contracts/crm";
import { split, type Row } from "../../../packages/contracts/crm-view";
import { Attachment } from "./attachment";
import { Check, Input } from "./settings";
export function Custom({
  field: f,
  v,
  set,
  c,
  row,
  core,
}: {
  field: Extra;
  v: string;
  set: (v: string) => void;
  c: Config;
  row: Row;
  core: Core;
}) {
  const t = f.type,
    name = f.name + (f.required ? " *" : "");
  const types: Record<string, string> = {
    Дата: "date",
    "Дата и время": "datetime-local",
    Телефон: "tel",
    Email: "email",
    Ссылка: "url",
    Число: "number",
    Сумма: "number",
    Процент: "number",
    Текст: "textarea",
  };
  if (t === "Вычисление" || f.readonly)
    return (
      <div>
        {name} · {row.cells[f.id] || "—"}
      </div>
    );
  if (t === "Файл") return <Attachment {...{ name, v, set }} />;
  if (["Переключатель", "Флажок"].includes(t))
    return <Check name={name} v={v === "Да"} set={(on) => set(on ? "Да" : "Нет")} />;
  const list = t.startsWith("Сотрудник")
    ? c.people.filter((p) => p.active)
    : t === "Отдел"
      ? c.departments
      : t === "Связь"
        ? [
            ...core.data!.orders.map((o) => o.id),
            ...core.data!.devices.map((d) => d.serial),
            ...core.data!.customers.map((x) => x.name),
          ]
        : ["Список", "Множественный выбор", "Справочник"].includes(t)
          ? split(f.options)
          : undefined;
  return (
    <Input
      {...{ name, v, set, list }}
      hint={f.hint}
      multi={["Множественный выбор", "Сотрудники"].includes(t)}
      type={types[t]}
    />
  );
}
