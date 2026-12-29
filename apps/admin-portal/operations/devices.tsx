import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import { z } from "zod";
import { devicePassport } from "../../../packages/contracts/operations";
import { Button, Card, SearchBox, Table } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { CreateAction } from "../../../packages/ui/create-action";
import { when } from "./tasks";
type Passport = z.infer<typeof devicePassport>;
const statuses = ["Назначено", "В эксплуатации", "В ремонте", "Списано", "В сети", "Нет связи"] as const;
export function Devices({ core, id }: { core: Core; id?: string }) {
  const s = core.data!,
    d = s.devices.find((x) => x.id === id);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [draft, setDraft] = useState<Passport>(() => ({
    customerId: d?.customerId || s.customers.find((x) => x.name === d?.customer)?.id || "",
    model: d?.model || "",
    serial: d?.serial || "",
    location: d?.location || "",
    status: statuses.find((x) => x === d?.status) || "Назначено",
    version: d?.version || "",
    warranty: d?.warranty || "",
  }));
  function field<K extends keyof Passport>(
    key: K,
    label: string,
    list?: readonly (string | { id: string; name: string })[],
    type = "text",
  ) {
    return (
      <Input name={label} v={draft[key]} list={list} type={type} set={(v) => setDraft((p) => ({ ...p, [key]: v }))} />
    );
  }
  if (!id)
    return (
      <div className="stack">
        <div className="toolbar">
          <SearchBox value={q} onChange={setQ} placeholder="Модель, серийный номер, клиент" />
          <Input
            name="Состояние"
            v={statusFilter}
            set={setStatusFilter}
            list={[{ id: "", name: "Все состояния" }, ...statuses, "Возвращено"]}
          />
          <CreateAction
            label="Новое устройство"
            onClick={() => {
              location.hash = "devices/new";
            }}
          />
        </div>
        <Card>
          <Table
            columns={["Устройство", "Серийный номер", "Клиент", "Точка", "Состояние", "Заявка"]}
            rows={s.devices
              .filter(
                (x) =>
                  (!statusFilter || x.status === statusFilter) &&
                  [x.model, x.serial, x.customer, x.location, x.orderId ?? ""]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.toLowerCase()),
              )
              .map((x) => [
                <a key={x.id} href={"#devices/" + x.id}>
                  {x.model}
                </a>,
                x.serial,
                x.customer,
                x.location,
                x.status,
                x.orderId ? (
                  <a key={x.id + "order"} href={"#deals/" + x.orderId}>
                    {x.orderId}
                  </a>
                ) : (
                  "—"
                ),
              ])}
          />
          <small>Телеметрия не подключена. Паспорт ведётся вручную.</small>
        </Card>
      </div>
    );
  if (!d && id !== "new") return <Card>Устройство не найдено</Card>;
  return (
    <div className="record-workspace">
      <section className="record-content">
        <Card title={d ? d.model + " · " + d.serial : "Регистрация оборудования"}>
          <p>
            {d?.customer} · {d?.location}
          </p>
          {d && (
            <p>
              Гарантия до {d.warranty || "—"} · {d.status}
            </p>
          )}
          {d?.customerId && <a href={"#clients/" + d.customerId}>Карточка клиента</a>}
          {d?.orderId && (
            <p>
              <a href={"#deals/" + d.orderId}>Исходная заявка · {d.orderId}</a>
            </p>
          )}
        </Card>
        <Card title="История паспорта">
          {d?.history?.length
            ? d.history.map((h, i) => (
                <p key={i}>
                  {when(h.at)} · {h.text}
                </p>
              ))
            : "Истории пока нет"}
        </Card>
        <Card title="Связанные задачи">
          {d && <a href={"#tasks"}>Открыть задачи</a>}
          <p>Состояние оборудования указывается оператором.</p>
        </Card>
      </section>
      <aside className="record-settings">
        <h2>Паспорт</h2>
        {d?.returnedAt ? (
          <div className="notice">
            Возвращено {when(d.returnedAt)}. Исторический паспорт доступен только для чтения.
          </div>
        ) : (
          <>
            {d?.shipmentId ? (
              <>
                <p>Клиент: {d.customer}</p>
                <p>Модель: {d.model}</p>
                <small>Зафиксировано при отгрузке.</small>
              </>
            ) : (
              <>
                {field(
                  "customerId",
                  "Клиент",
                  s.customers.map((x) => ({ id: x.id, name: x.name })),
                )}
                {field("model", "Модель")}
              </>
            )}
            {d ? <p>Серийный номер: {d.serial}</p> : field("serial", "Серийный номер")}
            {field("location", "Торговая точка")}
            {field("version", "Версия ПО")}
            {field("warranty", "Гарантия до", undefined, "date")}
            {field("status", "Состояние", statuses)}
            <Button
              disabled={core.busy || !devicePassport.safeParse(draft).success}
              onClick={async () => {
                if (await core.mutate({ type: "saveDevice", id: d?.id || "", data: draft })) location.hash = "devices";
              }}
            >
              Сохранить паспорт
            </Button>
          </>
        )}
      </aside>
    </div>
  );
}
