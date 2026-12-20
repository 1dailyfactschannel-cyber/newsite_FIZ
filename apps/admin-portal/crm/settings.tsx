import { Attachment } from "./attachment";
import { useState, type ReactNode } from "react";
import { ChevronUp, ChevronDown, Trash2, GripVertical } from "lucide-react";
import { stages, type Snapshot } from "../../../packages/contracts";
import {
  events,
  cardLabels,
  fieldTypes,
  type Config,
  type CRM,
} from "../../../packages/contracts/crm";
import { builtins, rowFor, split, ruleIssue } from "../../../packages/contracts/crm-view";
import type { Core } from "../../../packages/api-client";
import { Button, Card, Field, Feedback } from "../../../packages/ui";
import { Tile } from "./board";
type Option = string | { id: string; name: string };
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
  return (
    <Field label={name}>
      {list ? (
        <select
          multiple={multi}
          value={multi ? split(v) : v}
          onChange={(e) =>
            set(
              multi
                ? Array.from(e.target.selectedOptions, (x) => x.value).join(",")
                : e.target.value,
            )
          }
        >
          {!multi && <option value="">Не выбрано</option>}
          {list.map((x, i) => (
            <option key={i} value={typeof x === "string" ? x : x.id}>
              {typeof x === "string" ? x : x.name}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea value={v} onChange={(e) => set(e.target.value)} />
      ) : (
        <input type={type} value={v} onChange={(e) => set(e.target.value)} />
      )}
      {hint && <small>{hint}</small>}
    </Field>
  );
}
export function Check({
  name,
  v,
  set,
}: {
  name: string;
  v: boolean;
  set: (b: boolean) => void;
}) {
  return (
    <label className="check-row">
      <input
        type="checkbox"
        checked={v}
        onChange={(e) => set(e.target.checked)}
      />
      {name}
    </label>
  );
}
function choose(list: string[], key: string, on: boolean) {
  return on ? [...list, key] : list.filter((x) => x !== key);
}
const id = () => crypto.randomUUID();
function Editor<T extends { id: string; name: string }>({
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
    if (i < protect || j < protect || j >= rows.length || i >= rows.length)
      return;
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
              rows.findIndex(
                (x) => x.id === e.dataTransfer.getData("text/plain"),
              ),
              i,
            );
          }}
        >
          <div className="row">
            <span
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", x.id)}
            >
              <GripVertical size={18} />
            </span>
            <b className="grow">{x.name || "Без названия"}</b>
            {i >= protect && (
              <>
                <button
                  title="Выше"
                  className="icon-btn"
                  disabled={i === protect}
                  onClick={() => move(i, i - 1)}
                >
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
            <div className="crm-grid">
              {render(x, (p) =>
                update(rows.map((y) => (y === x ? { ...x, ...p } : y))),
              )}
            </div>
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
function fields<T extends object>(x: T, set: (p: Partial<T>) => void) {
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
export const sections: Record<string, string> = {
  board: "Канбан-доска",
  layout: "Заявки и поля",
  priorities: "Приоритеты",
  filters: "Фильтры",
  rules: "Автоматизация",
  staff: "Сотрудники и отделы",
  roles: "Роли и права",
  prefs: "Настройки админки",
  profile: "Мой профиль",
  personal: "Личные настройки",
  alerts: "Настройка уведомлений",
  serviceBoard: "Этапы сервиса",
};
export const registers = [
  "Лицензии",
  "Склады и остатки",
  "Комплектации",
  "Аккредитация",
  "Запасные части",
  "Гарантийные случаи",
  "Взаиморасчёты",
  "База знаний",
  "Страницы сайта",
  "SEO и контакты",
];
function StaffTransfer({core,crm}:{core:Core;crm:CRM}) {
  const [from,setFrom]=useState(""),[to,setTo]=useState("");
  const people=crm.config.people;
  return <Card title="Передача нагрузки"><div className="crm-grid"><Input name="Передать от" v={from} set={setFrom} list={people.map(p=>({id:p.id,name:p.name}))}/><Input name="Передать кому" v={to} set={setTo} list={people.filter(p=>p.active).map(p=>({id:p.id,name:p.name}))}/></div><Button disabled={core.busy||!from||!to||from===to} onClick={()=>{if(confirm("Передать заявки и незавершённые задачи выбранному сотруднику?"))void core.mutate({type:"transferStaff",source:from,target:to});}}>Передать</Button><small>Доступно для сотрудников сохранённого справочника.</small></Card>;
}
function RulePreview({core,c,crm}:{core:Core,c:Config,crm:CRM}){
  const [id,select]=useState(""),[event,setEvent]=useState<typeof events[number]>("Новая заявка"),[time]=useState(()=>Date.now());
  const s=core.data!,o=s.orders.find(x=>x.id===id);
  const row=o?rowFor(s,o,crm,time):null;
  return <Card title="Проверка правил без выполнения"><p className="muted">Условия черновика проверяются по сохранённым данным заявки.</p><div className="crm-grid"><Input name="Заявка" v={id} set={select} list={s.orders.map(x=>({id:x.id,name:x.id+" · "+x.customer}))}/><Input name="Событие" v={event} set={v=>setEvent((events.find(e=>e===v)||events[0]))} list={events}/></div>
  {row&&c.rules.map(rule=>{const issue=ruleIssue(rule,event,row.cells);return <div className="list-item" key={rule.id}><b>{rule.name}</b><p>{rule.event} → {rule.conditions?.length?rule.conditions.map(t=>t.field+" "+t.op+" "+t.value).join(rule.matchAll===false?" ИЛИ ":" И "):rule.value?rule.field+" = "+rule.value:"Любая заявка"} → {rule.action} · {rule.target}</p><small>{issue||"Условие выполнено · действие не запускалось"}</small></div>})}
  <h3>Последние запуски</h3>{Object.entries(crm.records).flatMap(([order,r])=>r.log.filter(x=>x.text.startsWith("Автоматизация ·")).map(x=>({...x,order}))).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,20).map((x,i)=><div className="list-item" key={i}><a href={"#deals/"+x.order}>{x.order}</a> · {x.text}<small>{new Date(x.at).toLocaleString("ru-RU")}</small></div>)}</Card>;
}
export function Settings({
  core,
  crm,
  page,
}: {
  core: Core;
  crm: CRM;
  page: string;
}) {
  const [c, set] = useState(crm.config),
    [version] = useState(crm.version),
    [preview, show] = useState(false);
  const patch = (p: Partial<Config>) => set({ ...c, ...p }),
    input = fields(c, patch);
  const labels = {
    ...cardLabels,
    ...Object.fromEntries(c.fields.map((f) => [f.id, f.name])),
  };
  const options = Object.entries(labels).map(([id, name]) => ({ id, name }));
  const roles = c.roles.map((x) => x.name),
    reg = registers[Number(page.slice(3))];
  const s = core.data as Snapshot;
  return (
    <Card>
      <div className="stack">
        {page === "board" && (
          <>
            <h3>Вид доски</h3>
            <div className="crm-grid">
              {input("background", "Фон", undefined, "color")}
              {input("font", "Шрифт карточки, 14–20 px")}
              {input("empty", "Показывать пустые столбцы")}
              {input("compact", "Компактные карточки")}
            </div>
            <h3>Поля карточки и таблицы</h3>
            <div className="row wrap">
              {options.map((x) => (
                <Check
                  key={x.id}
                  name={x.name}
                  v={c.card.includes(x.id)}
                  set={(on) => patch({ card: choose(c.card, x.id, on) })}
                />
              ))}
            </div>
            <div className="row wrap">
              {c.card.map((k, i) => (
                <button
                  className="btn secondary"
                  key={k}
                  title="Переместить в начало"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", k)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const key = e.dataTransfer.getData("text/plain");
                    if (c.card.includes(key)) {
                      const list = c.card.filter((x) => x !== key);
                      list.splice(i, 0, key);
                      patch({ card: list });
                    }
                  }}
                  onClick={() =>
                    patch({ card: [k, ...c.card.filter((x) => x !== k)] })
                  }
                >
                  <GripVertical size={14} />
                  {labels[k]}
                </button>
              ))}
            </div>
            <h3>Столбцы</h3>
            <p className="muted">
              Дополнительные столбцы относятся к системному этапу. Лимит 0
              снимает ограничение. Переходы также проверяет сервер.
            </p>
            <Editor
              rows={c.columns}
              update={(columns) => patch({ columns })}
              create={() => ({
                ...c.columns[0],
                id: id(),
                name: "Новый столбец",
                limit: 0,
                allowed: "",
                required: "",
              })}
              render={(x, set) => {
                const f = fields(x, set);
                return (
                  <>
                    {f("name", "Название")}
                    {f("stage", "Системный этап", stages)}
                    {f("color", "Цвет", undefined, "color")}
                    {f("width", "Ширина, 230–520 px")}
                    {f("limit", "Лимит заявок")}
                    {f("hours", "Лимит часов")}
                    {f("paidOnly", "Только после оплаты")}
                    {f(
                      "allowed",
                      "Разрешённые переходы",
                      c.columns,
                      undefined,
                      "Пусто — по правилам этапа",
                      true,
                    )}
                    {f(
                      "required",
                      "Обязательные поля",
                      c.fields,
                      undefined,
                      "",
                      true,
                    )}
                    {f("role", "Роль для входа", roles)}
                  </>
                );
              }}
            />
          </>
        )}
        {page === "serviceBoard" && (
          <Editor
            rows={c.service}
            locked
            update={(service) => patch({ service })}
            render={(x, set) => (
              <>
                {fields(x, set)("name", "Название")}
                {fields(x, set)("color", "Цвет", undefined, "color")}
              </>
            )}
          />
        )}
        {page === "layout" && (
          <>
            <h3>Блоки правой панели</h3>
            <Editor
              rows={c.blocks}
              protect={0}
              update={(blocks) => {
                if (
                  ["main", "finance", "extras"].every((k) =>
                    blocks.some((b) => b.id === k),
                  )
                )
                  patch({ blocks });
              }}
              create={() => ({ id: id(), name: "Новый блок" })}
              render={(x, set) => fields(x, set)("name", "Название блока")}
            />
            <h3>Пользовательские поля</h3>
            <Editor<Config["fields"][number]>
              rows={c.fields}
              update={(fields) =>
                patch({
                  fields,
                  card: c.card.filter(
                    (k) => cardLabels[k] || fields.some((f) => f.id === k),
                  ),
                })
              }
              create={() => ({
                id: id(),
                name: "Новое поле",
                type: "Строка",
                options: "",
                initial: "",
                hint: "",
                required: false,
                readonly: false,
                visible: true,
                block: "extras",
                stage: "",
                role: "",
                condition: "",
              })}
              render={(x, set) => {
                const f = fields(x, set);
                return (
                  <>
                    {f("name", "Название")}
                    {f("block", "Блок", c.blocks)}
                    {f("type", "Тип", fieldTypes)}
                    {f("hint", "Подсказка")}
                    {f("initial", "По умолчанию")}
                    {f(
                      "options",
                      x.type === "Вычисление"
                        ? "Два ключа через запятую для умножения"
                        : "Варианты через запятую",
                    )}
                    {f("stage", "Обязательно на этапе", c.columns)}
                    {f("role", "Видно роли", roles)}
                    {f(
                      "condition",
                      "Условие видимости",
                      undefined,
                      "text",
                      "ключ=значение · ключ этого поля " + x.id,
                    )}
                    {f("required", "Обязательное")}
                    {f("visible", "Отображать")}
                    {f("readonly", "Только чтение")}
                  </>
                );
              }}
            />
          </>
        )}
        {page === "priorities" && (
          <>
            {input("defaultPriority", "Основной приоритет", c.priorities)}
            <Editor
              rows={c.priorities}
              update={(priorities) => patch({ priorities })}
              create={() => ({
                id: id(),
                name: "Новый приоритет",
                color: "#2877cb",
                hours: 24,
                response: 60,
                escalate: false,
              })}
              render={(x, set) => {
                const f = fields(x, set);
                return (
                  <>
                    {f("name", "Название")}
                    {f("color", "Цвет", undefined, "color")}
                    {f("response", "Первая реакция, минут")}
                    {f("hours", "Выполнение, часов")}
                    {f("escalate", "Выделять просрочку для руководителя")}
                  </>
                );
              }}
            />
          </>
        )}
        {page === "filters" && (
          <>
            <h3>Показывать в меню заявок</h3>
            <div className="crm-grid">
              {Object.entries(builtins).map(([k, name]) => (
                <Check
                  key={k}
                  v={!c.hidden.includes(k)}
                  name={name}
                  set={(v) => patch({ hidden: choose(c.hidden, k, !v) })}
                />
              ))}
            </div>
            <h3>Сохранённые фильтры</h3>
            <Editor<Config["filters"][number]>
              rows={c.filters}
              update={(filters) => patch({ filters })}
              create={() => ({
                id: id(),
                name: "Новый фильтр",
                color: "#109980",
                icon: "",
                scope: "Личный",
                pin: true,
                counter: true,
                all: true,
                conditions: [{ field: "manager", op: "=", value: "@me" }],
              })}
              render={(x, set) => {
                const f = fields(x, set);
                return (
                  <>
                    {f("name", "Название")}
                    {f("color", "Цвет", undefined, "color")}
                    {f("icon", "Значок")}
                    {f("scope", "Для кого", [
                      "Все",
                      "Личный",
                      ...roles,
                      ...c.departments,
                    ])}
                    {f("pin", "Закрепить")}
                    {f("counter", "Счётчик")}
                    {f("all", "Все условия (И), иначе любое (ИЛИ)")}
                    <div className="wide stack">
                      {x.conditions.map((cond, i) => {
                        const g = fields(cond, (p) =>
                          set({
                            conditions: x.conditions.map((t) =>
                              t === cond ? { ...t, ...p } : t,
                            ),
                          }),
                        );
                        return (
                          <div className="row wrap" key={i}>
                            {g("field", "Поле", options)}
                            {g("op", "Оператор", [
                              "=",
                              "≠",
                              "содержит",
                              ">",
                              "<",
                              "пусто",
                              "сегодня",
                              "вчера",
                              "за 7 дней",
                            ])}
                            {g("value", "Значение · @me для себя")}
                            <button
                              className="icon-btn"
                              title="Удалить условие"
                              onClick={() =>
                                set({
                                  conditions: x.conditions.filter(
                                    (t) => t !== cond,
                                  ),
                                })
                              }
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        );
                      })}
                      <Button
                        variant="secondary"
                        onClick={() =>
                          set({
                            conditions: [
                              ...x.conditions,
                              { field: "stage", op: "=", value: "" },
                            ],
                          })
                        }
                      >
                        Добавить условие
                      </Button>
                    </div>
                  </>
                );
              }}
            />
          </>
        )}
        {page === "rules" && (
          <>
            <p>
              События по времени проверяются при открытой админке. Продление
              срабатывает за семь дней. Укажите точное имя сотрудника, отдела,
              приоритета или текст поручения.
            </p>
            <RulePreview core={core} c={c} crm={crm}/>
            <Editor<Config["rules"][number]>
              rows={c.rules}
              update={(rules) => patch({ rules })}
              create={() => ({
                id: id(),
                name: "Новое правило",
                event: "Новая заявка",
                field: "source",
                value: "",
                action: "Распределить по нагрузке",
                target: "Продажи",
                enabled: true,
              })}
              render={(x, set) => {
                const f = fields(x, set);
                return (
                  <>
                    {f("name", "Название")}
                    {f("event", "Событие", events)}
                    {f("field", "Поле", options)}
                    {!x.conditions?.length&&f("value", "Равно (пусто — любое)")}
                    {!!x.conditions?.length&&<Check name="Все условия (снято: любое)" v={x.matchAll!==false} set={matchAll=>set({matchAll})}/>}
                    {(x.conditions||[]).map((cond,i)=><div key={i} className="crm-grid list-item">
                      <Input name="Поле условия" v={cond.field} list={options} set={field=>set({conditions:x.conditions?.map((t,j)=>i===j?{...t,field}:t)})}/>
                      <Input name="Оператор" v={cond.op} list={["=","≠","содержит","пусто"]} set={op=>set({conditions:x.conditions?.map((t,j)=>i===j?{...t,op:op as typeof cond.op}:t)})}/>
                      <Input name="Значение" v={cond.value} set={value=>set({conditions:x.conditions?.map((t,j)=>i===j?{...t,value}:t)})}/>
                      <Button variant="secondary" onClick={()=>set({conditions:x.conditions?.filter((_,j)=>i!==j)})}>Убрать условие</Button>
                    </div>)}
                    <Button variant="secondary" onClick={()=>set({conditions:[...(x.conditions||[]),{field:x.field,op:"=",value:x.value}],matchAll:x.matchAll!==false})}>+ Условие</Button>
                    {f("action", "Действие", [
                      "Назначить",
                      "Добавить задачу",
                      "Уведомить",
                      "Установить приоритет",
                      "Распределить по нагрузке",
                    ])}
                    {f(
                      "target",
                      "Получатель или текст",
                      x.action === "Назначить"
                        ? c.people.map((x) => x.name)
                        : x.action === "Распределить по нагрузке"
                          ? c.departments
                          : x.action === "Установить приоритет"
                            ? c.priorities.map((x) => x.name)
                            : undefined,
                    )}
                    {f("enabled", "Активно")}
                  </>
                );
              }}
            />
          </>
        )}
        {page === "staff" && (
          <>
            <StaffTransfer core={core} crm={crm}/>
            <Card title="Нагрузка сотрудников">{c.people.map(p=><div className="list-item row wrap" key={p.id}><strong>{p.name}</strong><span>{p.department} · {p.role}</span><small>{p.active?"Активен":"Отключён"} · {core.data!.orders.filter(o=>!["Завершён","Отменён"].includes(o.stage)&&(crm.records[o.id]?.details.owner===p.id||(!crm.records[o.id]&&o.manager===p.name))).length} активных заявок</small></div>)}</Card>
            <Input
              name="Отделы через запятую"
              v={c.departments.join(",")}
              set={(v) => patch({ departments: v.split(",") })}
            />
            <Editor
              rows={c.people}
              protect={1}
              update={(people) => patch({ people })}
              create={() => ({
                id: id(),
                name: "Новый сотрудник",
                department: c.departments[0],
                role: "Менеджер",
                schedule: "Пн–Пт 09:00–18:00",
                active: true,
              })}
              render={(x, set) => {
                const f = fields(x, set);
                return (
                  <>
                    {x.id === "me" ? (
                      <p>Имя владельца меняется в профиле</p>
                    ) : (
                      <>
                        {f("name", "Имя")}
                        {f("role", "Роль", roles)}
                        {f("active", "Активен")}
                      </>
                    )}
                    {f("department", "Отдел", c.departments)}
                    {f("schedule", "График")}
                  </>
                );
              }}
            />
          </>
        )}
        {page === "roles" && (
          <>
            <p className="banner-note">
              Демо-матрица для планирования доступа. Сотрудники не получают
              отдельные учётные записи.
            </p>
            <Editor
              rows={c.roles}
              protect={1}
              update={(roles) => patch({ roles })}
              create={() => ({ id: id(), name: "Новая роль", rights: [] })}
              render={(x, set) => (
                <>
                  {x.id !== "admin" && fields(x, set)("name", "Название")}
                  {[
                    "Заявки",
                    "Финансы",
                    "Сервис",
                    "Настройки",
                    "Сайт",
                    "Документы",
                    "Клиенты", "Склад", "Устройства", "Отчёты", "Задачи",
                  ].map((k) => (
                    <Check
                      key={k}
                      name={k}
                      v={x.rights.includes(k)}
                      set={(v) => set({ rights: choose(x.rights, k, v) })}
                    />
                  ))}
                </>
              )}
            />
          </>
        )}
        {page === "profile" && (
          <div className="crm-grid">
            {input("name", "Имя")}
            {input("phone", "Телефон")}
            {input("email", "Email")}
            <Attachment
              name="Фото профиля"
              v={c.photo}
              set={(photo) => patch({ photo })}
            />
          </div>
        )}
        {["personal", "prefs"].includes(page) && (
          <>
            {input(
              "timezone",
              "Часовой пояс",
              Intl.supportedValuesOf("timeZone"),
            )}
            {input("theme", "Тёмная тема")}
            <a href="#alerts" className="text-button">
              Настроить уведомления
            </a>
            <a href="#filters" className="text-button">
              Персональные фильтры
            </a>
            <a href="#board" className="text-button">
              Вид доски
            </a>
          </>
        )}
        {page === "alerts" && (
          <>
            <h3>Уведомления в CRM</h3>
            {events.map((k) => (
              <Check
                key={k}
                name={k}
                v={!c.muted.includes(k)}
                set={(v) => patch({ muted: choose(c.muted, k, !v) })}
              />
            ))}
            <small>Внешние каналы не подключены.</small>
          </>
        )}
        {reg && (
          <>
            <p>
              Внутренний справочник. Записи доступны в этом демо-пространстве.
            </p>
            <Editor
              rows={c.registry.filter((x) => x.group === reg)}
              update={(list) =>
                patch({
                  registry: [
                    ...c.registry.filter((x) => x.group !== reg),
                    ...list,
                  ],
                })
              }
              create={() => ({
                name: "Новая запись",
                id: id(),
                group: reg,
                notes: "",
              })}
              render={(x, set) => (
                <>
                  {fields(x, set)("name", "Название")}
                  {fields(x, set)("notes", "Описание", undefined, "textarea")}
                </>
              )}
            />
          </>
        )}
        {preview && <Preview c={c} s={s} />}
        <div className="row wrap save-config">
          <Button
            disabled={core.busy || c === crm.config}
            onClick={() =>
              void core.mutate({ type: "configureCRM", config: c, version })
            }
          >
            Сохранить настройки
          </Button>
          {["board", "layout", "priorities"].includes(page) && (
            <Button variant="secondary" onClick={() => show(!preview)}>
              {preview ? "Скрыть" : "Предпросмотр"}
            </Button>
          )}
          {crm.previous.length > 0 && (
            <Button variant="secondary" onClick={() => set(crm.previous[0])}>
              Загрузить предыдущую версию
            </Button>
          )}
          <span>Версия {version}</span>
          <Feedback core={core} />
        </div>
      </div>
    </Card>
  );
}
function Preview({ c, s }: { c: Config; s: Snapshot }) {
  const [time] = useState(() => Date.now());
  if (!s.orders.length || !c.columns.length || !c.priorities.length)
    return <p>Нет данных для просмотра</p>;
  const row = rowFor(
    s,
    s.orders[0],
    { config: c, records: {}, alerts: [], version: 0, previous: [] },
    time,
  );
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
