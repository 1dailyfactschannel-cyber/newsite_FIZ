import {compareDetails,mergeDetails} from "./draft";
import { ops } from "../../../packages/contracts/operations";
import { useEffect, useRef, useCallback } from "react";
import { Attachment } from "./attachment";
import { useState, type ReactNode } from "react";
import { money, shortDate, type Ticket } from "../../../packages/contracts";
import {
  type Config,
  type Extra,
  type Details,
  type Item,
} from "../../../packages/contracts/crm";
import {
  type Row,
  split,
  visible,
  moveIssue,
  formsReviewed,
  closed,
} from "../../../packages/contracts/crm-view";
import { bankFormActivity } from "../../../packages/contracts/banking";
import { type Core } from "../../../packages/api-client";
import {
  Button,
  Badge,
  Card,
  Feedback,
  Timeline,
  LinkButton,
} from "../../../packages/ui";
import { RecordWorkspace } from "../../../packages/ui/record-workspace";
import { OrderFinanceEditor } from "../../../packages/ui/order-finance";
import {
  SendDocument,
  DocumentDetail,
  TicketCreate,
} from "../../../packages/ui/order-tools";
import { Input, Check } from "./settings";
const asLocal = (iso: string) => {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(+date - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
const utc = (v: string) => (v ? new Date(v).toISOString() : "");
function Custom({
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
    return (
      <Check name={name} v={v === "Да"} set={(on) => set(on ? "Да" : "Нет")} />
    );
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
function Activity({
  core,
  row,
  c,
  kind,
}: {
  core: Core;
  row: Row;
  c: Config;
  kind: Item["kind"];
}) {
  const [body, text] = useState(""),
    [who, assign] = useState(row.r.details.owner || "me"),
    [due, date] = useState(""),
    [repeat, setRepeat] = useState<Item["repeat"]>("Нет");
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await core.mutate({
            type: "addCRM",
            id: row.o.id,
            item: { kind, body, who, due: utc(due), repeat },
          })
        ) {
          text("");
          date("");
        }
      }}
    >
      <textarea
        placeholder={
          kind === "Комментарий"
            ? "Только для сотрудников · @Имя"
            : "Что нужно сделать?"
        }
        required
        value={body}
        onChange={(e) => text(e.target.value)}
      />
      {kind !== "Комментарий" ? (
        <>
          <div className="crm-grid">
            <Input
              name="Исполнитель"
              v={who}
              set={assign}
              list={c.people.filter((x) => x.active)}
            />
            <Input
              name="Срок по местному времени"
              type="datetime-local"
              v={due}
              set={date}
            />
          </div>
          <div className="row wrap">
            {[15, 60, 1440, 10080].map((n, i) => (
              <LinkButton
                key={n}
                onClick={() =>
                  date(asLocal(new Date(Date.now() + n * 60000).toISOString()))
                }
              >
                {
                  ["Через 15 минут", "Через час", "Через день", "Через неделю"][
                    i
                  ]
                }
              </LinkButton>
            ))}
          </div>
          <Input
            name="Повтор после выполнения"
            list={["Нет", "Ежедневно", "Еженедельно", "Ежемесячно"]}
            v={repeat}
            set={(v) => setRepeat((v as Item["repeat"]) || "Нет")}
          />
        </>
      ) : (
        <div className="row wrap">
          {c.people
            .filter((p) => p.active)
            .map((p) => (
              <LinkButton
                key={p.id}
                onClick={() => text(body + "@" + p.name + " ")}
              >
                @{p.name}
              </LinkButton>
            ))}
        </div>
      )}
      <Button
        type="submit"
        disabled={core.busy || !body.trim() || (kind === "Напоминание" && !due)}
      >
        {kind === "Комментарий"
          ? "Добавить комментарий"
          : kind === "Задача"
            ? "Создать задачу"
            : "Поставить напоминание"}
      </Button>
    </form>
  );
}
function Chat({ ticket, core }: { ticket: Ticket; core: Core }) {
  const [body, set] = useState("");
  return (
    <Card title={ticket.subject}>
      <p>{ticket.message}</p>
      {ticket.messages?.map((m) => (
        <p className="list-item" key={m.id}>
          <b>{m.author}</b> · {m.text}{" "}
          {m.attachment && <a href={m.attachment}>Вложение</a>}
        </p>
      ))}
      {ticket.status !== "Закрыта" && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await core.mutate({ type: "replyCRM", id: ticket.id, body }))
              set("");
          }}
        >
          <textarea
            maxLength={100}
            required
            placeholder="Ответ клиенту"
            value={body}
            onChange={(e) => set(e.target.value)}
          />
          <Button type="submit" disabled={core.busy}>
            Отправить клиенту
          </Button>
        </form>
      )}
    </Card>
  );
}
export function Deal({ row, c, core,active=true,onDirty }: { row: Row; c: Config; core: Core;active?:boolean;onDirty?:(id:string,dirty:boolean)=>void }) {
  const { o, r, docs, col } = row,
    s = core.data!,
    digital = /android|softpos/i.test(o.product);
  const [tab, go] = useState("Обзор"),
    [kind, change] = useState<Item["kind"]>("Комментарий"),
    [doc, select] = useState(""),
    [create, toggle] = useState(false);
  const [draft,set]=useState<{data:Details;base:Details;revision:number}|null>(null);
  const [reason,explain]=useState(""),[status,setStatus]=useState(""),[saving,setSaving]=useState(false),[choices,choose]=useState<string[]>([]),[review,showReview]=useState(false);
  const d=draft?.data||r.details;
  const patch=(p:Partial<Details>)=>{
    setStatus("");showReview(false);choose([]);
    set({data:{...d,...p},base:draft?.base??r.details,revision:draft?.revision??r.revision});
  };
  const auto=ops(s).desk.autosave;
  const conflict=!!draft&&draft.revision!==r.revision;
  const attempted=useRef<typeof draft>(null);
  const saveDraft=useCallback(async(manual:boolean)=>{
    if(!draft||conflict||core.busy||saving)return;
    attempted.current=draft;setSaving(true);setStatus("");
    let failure="";
    const result=await core.mutate({type:"editCRM",id:o.id,details:draft.data,revision:draft.revision,reason:manual?reason:"Автосохранение"},e=>{failure=e});
    if(result){set(null);explain("");setStatus("Сохранено");}
    else {setStatus(failure||"Не удалось сохранить");if(failure.includes("изменилась"))await core.refresh();}
    setSaving(false);
  },[draft,conflict,core,saving,o.id,reason]);
  useEffect(()=>{
    if(!active||!draft||!auto||core.busy||saving||conflict||draft===attempted.current||draft.data.owner!==r.details.owner)return;
    const timer=setTimeout(()=>void saveDraft(false),1300);
    return ()=>clearTimeout(timer);
  },[active,draft,auto,core.busy,saving,conflict,r.details.owner,saveDraft]);
  useEffect(()=>{onDirty?.(o.id,!!draft||saving);return ()=>onDirty?.(o.id,false)},[onDirty,o.id,draft,saving]);
  useEffect(()=>{
    if(!draft&&!saving)return;
    const guard=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=""};
    window.addEventListener("beforeunload",guard);
    return ()=>window.removeEventListener("beforeunload",guard);
  },[draft,saving]);
  const changes=draft&&conflict?compareDetails(draft.base,draft.data,r.details):[];
  const label=(key:string)=>c.fields.find(f=>"values."+f.id===key)?.name||({owner:"Ответственный",priority:"Приоритет",due:"Срок",bankStatus:"Банк",phone:"Телефон",inn:"ИНН",tags:"Теги",watchers:"Наблюдатели",delivery:"Доставка",tracking:"Трек",serial:"Серийный номер",archived:"Архив"} as Record<string,string>)[key]||key;
  const displayValue=(v:string|boolean|undefined)=>c.people.find(p=>p.id===v)?.name||c.priorities.find(p=>p.id===v)?.name||String(v??"—");
  const people = c.people.filter((x) => x.active),
    tickets = s.tickets.filter((t) => t.orderId === o.id),
    current = docs.find((x) => x.id === doc);
  const field = (
    k: Exclude<keyof Details, "archived" | "values">,
    name: string,
    list?: string[],
  ) => (
    <Input name={name} list={list} v={d[k]} set={(v) => patch({ [k]: v })} />
  );
  const action = (v: Item["kind"]) => {
    go(v === "Комментарий" ? "Обзор" : "Задачи");
    change(v);
  };
  const settings = (
    <>
      {c.blocks.map((b) => (
        <details open className="crm-block" key={b.id}>
          <summary>{b.name}</summary>
          <fieldset disabled={saving} className="stack op-fields">
            {b.id === "main" && (
              <>
                <Input
                  name="Ответственный"
                  list={people}
                  v={d.owner}
                  set={(owner) => patch({ owner })}
                />
                {d.owner !== r.details.owner && (
                  <Input name="Причина передачи" v={reason} set={explain} />
                )}
                <Input
                  name="Приоритет"
                  list={c.priorities}
                  v={d.priority}
                  set={(priority) => patch({ priority })}
                />
                <Input
                  type="datetime-local"
                  name="Срок выполнения"
                  v={asLocal(d.due)}
                  set={(v) => patch({ due: utc(v) })}
                />
                <Input
                  name="Наблюдатели"
                  multi
                  list={people}
                  v={d.watchers}
                  set={(watchers) => patch({ watchers })}
                />
                {field("tags", "Теги")}
              </>
            )}
            {b.id === "finance" && (
              <>
                <span>
                  {o.bank?.name || "Банк не выбран"} · {money(o.amount)}
                </span>
                {draft ? (
                  <small>Перед изменением оплаты сохраните параметры.</small>
                ) : (
                  <Input
                    name="Подтверждение оплаты"
                    v={o.payment}
                    list={["Не оплачено", "Оплачено", "Возврат"]}
                    set={(payment) => {
                      if (payment && !core.busy)
                        void core.mutate({
                          type: "updatePayment",
                          id: o.id,
                          payment,
                        });
                    }}
                  />
                )}
                {field("bankStatus", "Статус подключения", [
                  "Ожидание",
                  "На проверке",
                  "Одобрено",
                  "Отклонено",
                  "Подключено",
                ])}
              </>
            )}
            {b.id === "extras" && (
              <>
                {field("phone", "Телефон")}
                {field("inn", "ИНН")}
                {!digital && (
                  <>
                    {field("delivery", "Доставка", [
                      "Не требуется",
                      "Не отправлено",
                      "Отправлено",
                      "Доставлено",
                    ])}
                    {field("tracking", "Трек-номер")}
                    {field("serial", "Серийный номер")}
                  </>
                )}
                {closed(o) && (
                  <Check
                    name="В архиве"
                    v={d.archived}
                    set={(archived) => patch({ archived })}
                  />
                )}
              </>
            )}
            {c.fields
              .filter((f) => f.block === b.id && visible(f, d.values, c))
              .map((f) => (
                <Custom
                  key={f.id}
                  field={f}
                  c={c}
                  core={core}
                  row={row}
                  v={d.values[f.id] ?? f.initial}
                  set={(v) => patch({ values: { ...d.values, [f.id]: v } })}
                />
              ))}
          </fieldset>
        </details>
      ))}
      <div className="stack save-config">
        <div role="status" className={conflict||status&&status!=="Сохранено"?"late":""}>{saving?"Сохраняется…":conflict?"Данные изменились на сервере":draft?(status||"Есть несохранённые изменения"):(status||"Все изменения сохранены")}</div>
        {auto&&<small>Автосохранение · передача вручную</small>}
        {conflict&&draft&&<>
          <Button variant="secondary" onClick={()=>showReview(!review)}>Сравнить изменения</Button>
          {review&&<div className="stack">{changes.map(x=><div key={x.key} className="list-item"><b>{label(x.key)}</b><div>Мои: {displayValue(x.local)}</div><div>Сервер: {displayValue(x.remote)}</div>{x.conflict?<label><input type="checkbox" checked={choices.includes(x.key)} onChange={e=>choose(prev=>e.target.checked?[...prev,x.key]:prev.filter(k=>k!==x.key))}/> Использовать серверное значение</label>:<small>На сервере поле не менялось</small>}</div>)}<Button onClick={()=>{set({base:r.details,data:mergeDetails(draft.base,draft.data,r.details,choices),revision:r.revision});showReview(false);choose([]);setStatus("")}}>Применить выбранные значения</Button></div>}
        </>}
        <Button disabled={!draft||core.busy||saving||conflict} onClick={()=>void saveDraft(true)}>{d.owner!==r.details.owner?"Передать заявку":"Сохранить параметры"}</Button>
        {draft&&<LinkButton onClick={()=>{if(!saving&&confirm("Отменить несохранённые изменения?")){set(null);explain("");setStatus("");showReview(false);choose([])}}}>Отменить правки</LinkButton>}
        {core.error && <Feedback core={core} />}
      </div>
    </>
  );
  const meta = (pairs: string[][]) => (
    <div className="meta-grid">
      {pairs.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v || "—"}</strong>
        </div>
      ))}
    </div>
  );
  const history = (
    <Card title="История заявки">
      <Timeline
        history={JSON.stringify(
          [...JSON.parse(o.history), ...r.log].sort((a, b) =>
            a.at.localeCompare(b.at),
          ),
        )}
      />
    </Card>
  );
  const tasks = r.items.filter((i) => i.kind !== "Комментарий");
  const activity = (
    <Card title="Внутренняя работа">
      <div className="stack">
        <div className="segmented">
          {(["Комментарий", "Задача", "Напоминание"] as const).map((x) => (
            <button
              key={x}
              className={x === kind ? "active" : ""}
              onClick={() => change(x)}
            >
              {x}
            </button>
          ))}
        </div>
        <Activity key={kind} {...{ row, c, core, kind }} />
      </div>
    </Card>
  );
  const list = (
    <Card title="Задачи и напоминания">
      {!tasks.length && <p className="muted">Нет поручений</p>}
      {tasks.map((i) => (
        <div className="list-item" key={i.id}>
          {i.kind === "Задача" ? (
            <a href={"#tasks/" + i.id}>{i.body}</a>
          ) : (
            <b>{i.body}</b>
          )}
          <p>
            {i.kind} · {c.people.find((x) => x.id === i.who)?.name}{" "}
            {i.due && new Date(i.due).toLocaleString("ru-RU")}
          </p>
          {i.done ? (
            "Выполнено"
          ) : (
            <LinkButton
              onClick={() =>
                void core.mutate({ type: "finishCRM", id: o.id, itemId: i.id })
              }
            >
              Выполнить
            </LinkButton>
          )}
        </div>
      ))}
    </Card>
  );
  const tabs: Record<string, ReactNode> = {
    Обзор: (
      <>
        <Card title={o.customer} extra={<strong>{money(o.amount)}</strong>}>
          {meta([
            ["Решение", row.cells.product],
            ["Источник", r.source],
            ["Создана", shortDate(o.created)],
            ["Контакт", d.phone || o.email],
          ])}
          <div className="row wrap list-item">
            <Badge>{o.payment}</Badge>
            <LinkButton onClick={() => action("Задача")}>+ Задача</LinkButton>
            <LinkButton onClick={() => action("Напоминание")}>
              Напомнить
            </LinkButton>
            <LinkButton
              onClick={() =>
                patch({
                  watchers: split(d.watchers).includes("me")
                    ? split(d.watchers)
                        .filter((x) => x !== "me")
                        .join(",")
                    : [...split(d.watchers), "me"].join(","),
                })
              }
            >
              {split(d.watchers).includes("me") ? "Не наблюдать" : "Наблюдать"}
            </LinkButton>
          </div>
        </Card>
        {row.next && (
          <Card title="Ближайшее действие">
            <strong>{row.next.body}</strong> ·{" "}
            {new Date(row.next.due).toLocaleString("ru-RU")}
          </Card>
        )}
        {activity}
        {history}
      </>
    ),
    Клиент: (
      <Card title={o.customer}>
        {meta([
          ["Имя", o.contactName || o.customer],
          ["ИНН", d.inn],
          ["Телефон", d.phone],
          ["Email", o.email],
          ["Город", o.city],
        ])}
        {s.orders
          .filter((x) => x.email === o.email && x.id !== o.id)
          .map((x) => (
            <p key={x.id}>
              <a href={"#deals/" + x.id}>
                {x.id} · {x.stage}
              </a>
            </p>
          ))}
      </Card>
    ),
    Заказ: (
      <Card title="Состав заказа">
        {meta([
          ["Продукт", o.product],
          ["Количество", String(o.quantity)],
          ["Тариф", o.plan],
          ["Услуги", o.services],
          ["Сумма", money(o.amount)],
        ])}
      </Card>
    ),
    Документы: (
      <>
        <Card title="Документы заявки">
          {!docs.length && (
            <p>
              Пока нет документов. Анкеты и банковский комплект выдаются после полной оплаты.
            </p>
          )}
          {docs.some(x => x.form) && <p className="small muted">Принято {docs.filter(x => x.form && x.status === "Принят").length} из {docs.filter(x => x.form).length} документов.</p>}
          {docs.map((x) => (
            <div key={x.id} className="list-item">
              <LinkButton onClick={() => select(x.id)}>{x.title}</LinkButton>{" "}
              <Badge>{x.status}</Badge>
              {x.form && (
                <p>
                  {bankFormActivity(x.form)} ·{" "}
                  {new Date(x.updated).toLocaleString("ru-RU")}
                </p>
              )}
              {x.finalFile && <a href={x.finalFile.url}>Скачать файл</a>}
            </div>
          ))}
        </Card>
        <Card>
          <SendDocument current={o} core={core} />
        </Card>
      </>
    ),
    Банк: (
      <Card title={o.bank?.name || "Банк не выбран"}>
        <p>{o.bank?.terms}</p>
        <p>
          {o.bank?.rate} {o.bank?.settlement}
        </p>
        <Badge>{d.bankStatus || "Ожидание"}</Badge>
        <p className="small muted">Передайте принятые документы в банк вручную. После отправки отметьте статус; после ответа банка выдайте итоговые файлы клиенту в разделе оплаты.</p>
        <Button disabled={core.busy || !!draft || o.payment !== "Оплачено" || !formsReviewed(s,o.id) || !["","Ожидание","Отклонено"].includes(r.details.bankStatus)} onClick={() => void core.mutate({type:"editCRM", id:o.id, revision:r.revision, details:{...r.details,bankStatus:"На проверке"},reason:"Оператор подтвердил ручную отправку комплекта в банк"})}>Отметить отправку в банк</Button>
      </Card>
    ),
    Оплата: (
      <>
        <Card title={money(o.amount)}>
          <Badge>{o.payment}</Badge>
        </Card>
        <OrderFinanceEditor order={o} core={core} />
      </>
    ),
    ...(!digital
      ? {
          Доставка: (
            <Card title="Доставка">
              {meta([
                ["Город", o.city],
                ["Статус", d.delivery],
                ["Трек-номер", d.tracking],
              ])}
            </Card>
          ),
          Устройства: (
            <Card title="Устройства клиента">
              <p>{d.serial}</p>
              {s.devices
                .filter((x) => x.customer === o.customer)
                .map((x) => (
                  <p key={x.id}>
                    {x.model} · {x.serial} · {x.status}
                  </p>
                ))}
            </Card>
          ),
        }
      : {}),
    Задачи: (
      <>
        {activity}
        {list}
      </>
    ),
    Чат: (
      <>
        <Button onClick={() => toggle(true)}>Новое обращение</Button>
        {tickets.map((t) => (
          <Chat key={t.id} ticket={t} core={core} />
        ))}
      </>
    ),
    История: history,
  };
  return (
    <>
      <div className="crm-path">
        {c.columns
          .filter(
            (x) => !digital || !["Доставка", "Комплектация"].includes(x.stage),
          )
          .map((x) => (
            <button
              key={x.id}
              disabled={core.busy || !!draft || !!moveIssue(s,o,x.id) || x.id===col.id}
              title={draft?"Сохраните параметры":moveIssue(s,o,x.id)||"Перейти на этап"}
              style={{
                borderBottomColor: x.color,
                ...(x.id === col.id
                  ? { background: x.color + "20", fontWeight: 700 }
                  : {}),
              }}
              aria-current={x.id === col.id ? "step" : undefined}
              onClick={() => {
                const reason =
                  x.stage === "Отменён" ? prompt("Причина отказа") : "";
                if (reason !== null)
                  void core.mutate({
                    type: "moveCRM",
                    id: o.id,
                    column: x.id,
                    reason,
                  });
              }}
            >
              {x.name}
            </button>
          ))}
      </div>
      <RecordWorkspace settings={settings}>
        <nav className="crm-tabs">
          {Object.keys(tabs).map((x) => (
            <button
              key={x}
              className={tab === x ? "active" : ""}
              onClick={() => go(x)}
            >
              {x}
              {x === "Документы" ? " · " + docs.length : ""}
            </button>
          ))}
        </nav>
        {tabs[tab]}
      </RecordWorkspace>
      {current && (
        <DocumentDetail
          admin
          doc={current}
          core={core}
          onClose={() => select("")}
        />
      )}
      {create && (
        <TicketCreate
          core={core}
          customers={[o.customer]}
          selectedCustomer={o.customer}
          initialOrder={o.id}
          onClose={() => toggle(false)}
        />
      )}
    </>
  );
}
