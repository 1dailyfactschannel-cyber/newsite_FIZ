import { useRef, useState } from "react";
import type { Core } from "../../../packages/api-client";
import {
  stockPosition,
  returnWarehouse,
  returnableQty,
  returnableSerials,
  trackedAt,
} from "../../../packages/contracts/inventory";
import { ops } from "../../../packages/contracts/operations";
import { Button, Card, Field } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { when } from "./tasks";

// Requests are retained across failures; a changed payload receives a new key.
function useRequestId() {
  const ref = useRef<{ fingerprint: string; id: string } | null>(null);
  return {
    get: (data: object) => {
      const fingerprint = JSON.stringify(data);
      if (ref.current?.fingerprint !== fingerprint) ref.current = { fingerprint, id: crypto.randomUUID() };
      return ref.current.id;
    },
    clear: () => {
      ref.current = null;
    },
  };
}
export function StockCount({
  core,
  warehouses,
  names,
  onClose,
}: {
  core: Core;
  warehouses: string[];
  names: string[];
  onClose: () => void;
}) {
  const s = core.data!,
    [warehouse, setWarehouse] = useState(warehouses[0] ?? "Основной"),
    [sku, setSku] = useState(""),
    [qty, setQty] = useState(""),
    [expected, setExpected] = useState<number | null>(null),
    [cost, setCost] = useState(""),
    [reason, setReason] = useState("");
  const request = useRequestId(),
    b = stockPosition(s, sku, warehouse),
    actual = Number(qty),
    delta = expected === null ? 0 : actual - expected;
  const valid =
    !!sku &&
    !!warehouse &&
    expected !== null &&
    expected === b.qty &&
    qty !== "" &&
    Number.isInteger(actual) &&
    actual >= Math.max(b.reserved, trackedAt(s, sku, warehouse).length) &&
    actual <= 100000 &&
    !!reason.trim() &&
    (delta <= 0 || (cost !== "" && Number.isFinite(Number(cost)) && Number(cost) >= 0 && Number(cost) <= 100000000));
  return (
    <Card title="Инвентаризация">
      <div className="crm-grid">
        <Input
          name="Склад"
          v={warehouse}
          set={(v) => {
            setWarehouse(v);
            setExpected(null);
            setQty("");
          }}
          list={warehouses}
        />
        <Input
          name="Товар"
          v={sku}
          set={(v) => {
            setSku(v);
            setExpected(null);
            setQty("");
          }}
          list={names}
        />
        <Input
          name="Фактически пересчитано, шт."
          type="number"
          v={qty}
          set={(v) => {
            if (expected === null) setExpected(b.qty);
            setQty(v);
          }}
        />
        {delta > 0 && <Input name="Стоимость единицы излишка, ₽" type="number" v={cost} set={setCost} />}
        <Input name="Причина / акт" v={reason} set={setReason} />
      </div>
      {sku && (
        <div className="banner-note">
          По учёту: {b.qty} · резерв: {b.reserved} · серийные возвраты: {trackedAt(s, sku, warehouse).length}
          {qty !== "" && (
            <>
              {" "}
              · разница: {delta > 0 ? "+" : ""}
              {delta}
            </>
          )}
        </div>
      )}
      {expected !== null && expected !== b.qty && (
        <div className="notice">
          Остаток изменился после начала пересчёта.{" "}
          <Button
            variant="secondary"
            onClick={() => {
              setExpected(b.qty);
              setQty("");
            }}
          >
            Начать пересчёт заново
          </Button>
        </div>
      )}
      <small>
        Недостача не может списать товар из резерва или удалить серийный возврат. Коррекция фиксируется отдельной
        проводкой, в том числе при совпадении остатков.
      </small>
      <div className="row wrap">
        <Button
          disabled={core.busy || !valid}
          onClick={async () => {
            if (!valid || expected === null) return;
            const data = {
              type: "stockCount" as const,
              sku,
              warehouse,
              expectedQty: expected,
              countedQty: actual,
              unitCost: delta > 0 ? Number(cost) : 0,
              reason: reason.trim(),
            };
            if (await core.mutate({ ...data, requestId: request.get(data) })) {
              request.clear();
              setExpected(null);
              setQty("");
              setCost("");
              setReason("");
            }
          }}
        >
          Зафиксировать пересчёт
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Закрыть
        </Button>
      </div>
    </Card>
  );
}
export function StockReturn({
  core,
  initialOrder,
  onClose,
}: {
  core: Core;
  initialOrder: string;
  onClose: () => void;
}) {
  const s = core.data!,
    [shipmentId, setShipment] = useState(""),
    [qty, setQty] = useState("1"),
    [selected, setSelected] = useState<string[]>([]),
    [reason, setReason] = useState("");
  const request = useRequestId(),
    shipments = ops(s).movements.filter(
      (m) => m.kind === "Отгрузка" && returnableQty(s, m) > 0 && (!initialOrder || m.order === initialOrder),
    );
  const shipment = shipments.find((m) => m.id === shipmentId),
    serials = shipment ? returnableSerials(s, shipment) : [];
  const serialized = !!shipment?.serials?.length,
    number = serialized ? selected.length : Number(qty);
  const valid =
    !!shipment &&
    Number.isInteger(number) &&
    number > 0 &&
    number <= returnableQty(s, shipment) &&
    !!reason.trim() &&
    (!serialized || selected.every((sn) => serials.includes(sn)));
  return (
    <Card title="Возврат оборудования">
      <Input
        name="Исходная отгрузка"
        v={shipmentId}
        set={(v) => {
          setShipment(v);
          setSelected([]);
          setQty("1");
        }}
        list={shipments.map((m) => ({
          id: m.id,
          name: m.order + " · " + m.sku + " · " + when(m.at) + " · осталось " + returnableQty(s, m),
        }))}
      />
      {shipment && (
        <>
          <p>
            Доступно к возврату: {returnableQty(s, shipment)} шт. · склад назначения: {returnWarehouse}
          </p>
          {serialized ? (
            <Field label="Возвращаемые устройства">
              <div className="stack">
                {serials.map((sn) => (
                  <label key={sn} className="row">
                    <input
                      type="checkbox"
                      checked={selected.includes(sn)}
                      onChange={(e) =>
                        setSelected(e.target.checked ? [...selected, sn] : selected.filter((v) => v !== sn))
                      }
                    />
                    {sn}
                  </label>
                ))}
              </div>
            </Field>
          ) : (
            <Input name="Количество, шт." type="number" v={qty} set={setQty} />
          )}
        </>
      )}
      <Input name="Причина возврата / акт" v={reason} set={setReason} />
      <small>
        Возврат восстанавливает исходную складскую стоимость кассы. ФН автоматически не возвращается. Денежный возврат
        оформляется отдельно в финансах.
      </small>
      <div className="row wrap">
        <Button
          disabled={!valid || core.busy}
          onClick={async () => {
            if (!valid || !shipment) return;
            const data = {
              type: "stockReturn" as const,
              shipmentId: shipment.id,
              qty: number,
              reason: reason.trim(),
              ...(serialized ? { serials: selected } : {}),
            };
            if (await core.mutate({ ...data, requestId: request.get(data) })) {
              request.clear();
              setShipment("");
              setSelected([]);
              setReason("");
              setQty("1");
            }
          }}
        >
          Принять возврат
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Закрыть
        </Button>
      </div>
    </Card>
  );
}
