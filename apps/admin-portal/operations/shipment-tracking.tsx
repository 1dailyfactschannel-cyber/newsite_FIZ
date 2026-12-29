"use client";
import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import type { Order } from "../../../packages/contracts";
import { ops, type Movement } from "../../../packages/contracts/operations";
import { deliveryStatuses, type DeliveryStatus } from "../../../packages/contracts/logistics";
import { Button, Card, Field, Table } from "../../../packages/ui";
function Editor({
  core,
  order,
  movement,
  onClose,
}: {
  core: Core;
  order: Order;
  movement: Movement;
  onClose: () => void;
}) {
  const entry = order.shipmentTracking?.find((t) => t.movementId === movement.id);
  const [revision] = useState(entry?.revision ?? 0),
    [carrier, setCarrier] = useState(entry?.carrier || ""),
    [trackingNumber, setTrack] = useState(entry?.trackingNumber || ""),
    [status, setStatus] = useState<DeliveryStatus>(entry?.status || "Подготовка"),
    [expectedOn, setExpected] = useState(entry?.expectedOn || "");
  return (
    <Card title={"Отправление · " + order.id}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await core.mutate({
              type: "saveShipmentTracking",
              orderId: order.id,
              movementId: movement.id,
              revision,
              carrier,
              trackingNumber,
              status,
              expectedOn,
            })
          )
            onClose();
        }}
      >
        <div className="row wrap">
          <Field label="Перевозчик">
            <input value={carrier} onChange={(e) => setCarrier(e.target.value)} required={status !== "Подготовка"} />
          </Field>
          <Field label="Трек-номер">
            <input
              value={trackingNumber}
              onChange={(e) => setTrack(e.target.value)}
              required={status !== "Подготовка"}
            />
          </Field>
          <Field label="Статус">
            <select
              value={status}
              onChange={(e) => setStatus(deliveryStatuses.find((v) => v === e.target.value) ?? "Подготовка")}
            >
              {deliveryStatuses.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Ожидаемая дата">
            <input type="date" value={expectedOn} onChange={(e) => setExpected(e.target.value)} />
          </Field>
        </div>
        <div className="row">
          <Button type="submit" disabled={core.busy || revision !== (entry?.revision ?? 0)}>
            Сохранить
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
        </div>
      </form>
    </Card>
  );
}
export function ShipmentTracking({ core, initialOrder = "" }: { core: Core; initialOrder?: string }) {
  const s = core.data!,
    moves = ops(s).movements.filter((m) => m.kind === "Отгрузка" && (!initialOrder || m.order === initialOrder)),
    [selected, select] = useState("");
  const m = moves.find((m) => m.id === selected),
    order = s.orders.find((o) => o.id === m?.order);
  return (
    <>
      <Card title="Доставка и отправления">
        <Table
          columns={["Заявка", "Отгрузка", "Перевозчик / трек", "Статус", "Ожидается", ""]}
          rows={moves.flatMap((m) => {
            const o = s.orders.find((o) => o.id === m.order);
            if (!o) return [];
            const t = o.shipmentTracking?.find((t) => t.movementId === m.id);
            return [
              [
                <a key="o" href={"#deals/" + o.id}>
                  {o.id}
                </a>,
                m.sku + " × " + m.qty,
                [t?.carrier, t?.trackingNumber].filter(Boolean).join(" · ") || "—",
                t?.status || "Не оформлено",
                t?.expectedOn || "—",
                <Button key="e" variant="secondary" onClick={() => select(m.id)} disabled={o.stage === "Отменён"}>
                  Изменить
                </Button>,
              ],
            ];
          })}
        />
        <small className="muted">Статус обновляется вручную. API перевозчиков не подключены.</small>
      </Card>
      {m && order && <Editor key={m.id} movement={m} order={order} core={core} onClose={() => select("")} />}
    </>
  );
}
