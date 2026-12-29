import { ShipmentTracking } from "./shipment-tracking";
import { useState, useRef } from "react";
import type { Core } from "../../../packages/api-client";
import { allProducts } from "../../../packages/contracts/catalog-items";
import { money, extras } from "../../../packages/contracts";
import { ops, stockData, type Operation } from "../../../packages/contracts/operations";
import {
  activeStockOrder,
  remainingToShip,
  reservedFor,
  reserveLimit,
  stockRows,
  stockPosition,
  shipLimit,
  serialKey,
  serialAvailable,
  serializedQuantityIssue,
  trackedAt,
  returnWarehouse,
  kitAvailability,
  reservations,
  shippedFor,
} from "../../../packages/contracts/inventory";
import { Button, Card, Field, SearchBox, Stat, Table } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { StockCount, StockReturn } from "./stock-adjustments";
import { when } from "./tasks";

type Mode = Extract<Operation, { type: "stockMove" }>["data"]["kind"] | "Резерв";
export function Stock({ core, initialOrder = "" }: { core: Core; initialOrder?: string }) {
  const s = core.data!,
    a = ops(s),
    stock = stockRows(s);
  const [adjust, setAdjust] = useState<"count" | "return" | null>(null);
  const [kind, pick] = useState<Mode>(initialOrder ? "Резерв" : "Приход"),
    [warehouse, setWarehouse] = useState("Основной"),
    [destination, setDestination] = useState(""),
    [qty, setQty] = useState("1"),
    [cost, setCost] = useState(""),
    [orderId, setOrder] = useState(initialOrder),
    [sku, setSku] = useState(""),
    [serialInput, setSerials] = useState(""),
    [search, setSearch] = useState(""),
    [warehouseFilter, filterWarehouse] = useState(""),
    [journal, setJournal] = useState<"moves" | "reserves">("moves");
  const pendingRequest = useRef<{ fingerprint: string; id: string } | null>(null);
  const linked = kind === "Резерв" || kind === "Отгрузка";
  const order = s.orders.find((o) => o.id === orderId);
  const product = linked ? (order?.product ?? "") : sku.trim();
  const warehouses = [...new Set(["Основной", returnWarehouse, ...stock.map((b) => b.warehouse)])].sort();
  const names = [
    ...new Set([
      ...allProducts(s)
        .filter((p) => p.kind === "physical")
        .map((p) => p.name),
      ...extras.filter((e) => e.id === "fn" || e.id === "fn36").map((e) => e.name),
      ...stock.map((b) => b.sku),
      ...s.orders.filter((o) => activeStockOrder(s, o)).map((o) => o.product),
    ]),
  ];
  const orders = s.orders.filter(
    (o) => activeStockOrder(s, o) && remainingToShip(s, o) > 0 && (kind !== "Отгрузка" || o.payment === "Оплачено"),
  );
  const position = stockPosition(s, product, warehouse.trim());
  const current = order ? reservedFor(s, order.id, warehouse.trim()) : 0;
  const cap = order
    ? kind === "Резерв"
      ? reserveLimit(s, order, warehouse.trim())
      : shipLimit(s, order, warehouse.trim())
    : 0;
  const serials = serialInput
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const legacyUnlinked = !!order && !order.requiresInvoice && !order.customerId;
  const serialIssue =
    kind === "Отгрузка" || kind === "Перемещение"
      ? serializedQuantityIssue(s, product, warehouse.trim(), Number(qty), serials, kind === "Перемещение")
      : "";
  const serialOk =
    kind !== "Отгрузка" ||
    legacyUnlinked ||
    (serials.length === Number(qty) &&
      new Set(serials.map(serialKey)).size === serials.length &&
      serials.every((sn) => serialAvailable(s, sn, product, warehouse.trim())));
  const kit = linked && order ? kitAvailability(s, order, warehouse.trim()) : [];
  const tracked = trackedAt(s, product, warehouse.trim());
  const movement =
    kind !== "Резерв"
      ? {
          kind,
          sku: product,
          warehouse: warehouse.trim(),
          to: kind === "Перемещение" ? destination.trim() : "",
          qty: Number(qty),
          cost: kind === "Приход" ? Number(cost) : 0,
          order: kind === "Отгрузка" ? orderId : "",
          ...((kind === "Отгрузка" && !legacyUnlinked) ||
          ((kind === "Перемещение" || kind === "Приход") && serials.length)
            ? { serials }
            : {}),
        }
      : null;
  const valid =
    !!warehouse.trim() &&
    !!product &&
    Number.isInteger(Number(qty)) &&
    qty.trim() !== "" &&
    (kind === "Резерв"
      ? !!order &&
        orders.some((o) => o.id === order.id) &&
        Number(qty) >= 0 &&
        Number(qty) <= cap &&
        (Number(qty) !== current || kit.some((b) => b.reserved !== Number(qty)))
      : !!movement &&
        stockData.safeParse(movement).success &&
        (kind === "Приход"
          ? cost.trim() !== "" &&
            (!serials.length ||
              (serials.length === Number(qty) && new Set(serials.map(serialKey)).size === serials.length))
          : kind === "Перемещение"
            ? !!destination.trim() &&
              destination.trim() !== warehouse.trim() &&
              Number(qty) <= position.qty - position.reserved &&
              !serialIssue
            : !!order &&
              (!!order.customerId || legacyUnlinked) &&
              orders.some((o) => o.id === order.id) &&
              Number(qty) <= cap &&
              serialOk &&
              !serialIssue));
  const matches = (...parts: string[]) => parts.join(" ").toLowerCase().includes(search.trim().toLowerCase());
  const filtered = stock.filter(
    (b) => (!warehouseFilter || b.warehouse === warehouseFilter) && matches(b.sku, b.warehouse),
  );
  async function submit() {
    if (!valid) return;
    if (kind === "Резерв") {
      if (
        await core.mutate({
          type: "stockReserve",
          orderId,
          warehouse: warehouse.trim(),
          qty: Number(qty),
          expectedQty: current,
        })
      )
        setQty("1");
    } else if (movement) {
      const fingerprint = JSON.stringify(movement);
      if (pendingRequest.current?.fingerprint !== fingerprint)
        pendingRequest.current = { fingerprint, id: crypto.randomUUID() };
      if (await core.mutate({ type: "stockMove", data: { ...movement, requestId: pendingRequest.current.id } })) {
        pendingRequest.current = null;
        setQty("1");
        setSerials("");
        setCost("");
      }
    }
  }
  return (
    <div className="stack">
      <div className="stat-grid">
        <Stat icon="Package" label="На складах" value={stock.reduce((n, b) => n + b.qty, 0)} detail="Единиц товара" />
        <Stat
          icon="ClipboardList"
          label="Зарезервировано"
          value={stock.reduce((n, b) => n + b.reserved, 0)}
          detail="Под активные заявки"
        />
        <Stat
          icon="Store"
          label="Свободно"
          value={stock.reduce((n, b) => n + b.available, 0)}
          detail="Доступно к отгрузке"
        />
        <Stat
          icon="Wallet"
          label="Стоимость остатков"
          value={money(stock.reduce((n, b) => n + b.value, 0))}
          detail="По складским проводкам"
        />
      </div>
      <div className="row wrap">
        <Button
          variant={adjust === "count" ? "primary" : "secondary"}
          onClick={() => setAdjust(adjust === "count" ? null : "count")}
        >
          Инвентаризация
        </Button>
        <Button
          variant={adjust === "return" ? "primary" : "secondary"}
          onClick={() => setAdjust(adjust === "return" ? null : "return")}
        >
          Возврат оборудования
        </Button>
      </div>
      {adjust === "count" && (
        <StockCount core={core} warehouses={warehouses} names={names} onClose={() => setAdjust(null)} />
      )}
      {adjust === "return" && <StockReturn core={core} initialOrder={initialOrder} onClose={() => setAdjust(null)} />}
      <Card title="Складская операция">
        <div className="row wrap">
          {(["Приход", "Перемещение", "Резерв", "Отгрузка"] as const).map((x) => (
            <Button
              key={x}
              variant={x === kind ? "primary" : "secondary"}
              onClick={() => {
                pick(x);
                setQty("1");
                setSerials("");
              }}
            >
              {x}
            </Button>
          ))}
        </div>
        <div className="crm-grid">
          {kind === "Приход" ? (
            <Input name="Склад (существующий или новый)" v={warehouse} set={setWarehouse} />
          ) : (
            <Input name="Склад" v={warehouse} list={warehouses} set={setWarehouse} />
          )}
          {kind === "Перемещение" && <Input name="Склад назначения" v={destination} set={setDestination} />}
          {linked ? (
            <Input
              name={kind === "Отгрузка" ? "Оплаченная заявка" : "Заявка на оборудование"}
              v={orderId}
              set={(id) => {
                setOrder(id);
                setQty("1");
                setSerials("");
              }}
              list={orders.map((o) => ({ id: o.id, name: o.id + " · " + o.customer + " · " + o.product }))}
            />
          ) : kind === "Приход" ? (
            <Field label="Товар">
              <input list="stock-sku-options" value={sku} onChange={(e) => setSku(e.target.value)} />
              <datalist id="stock-sku-options">
                {names.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </Field>
          ) : (
            <Input name="Товар" v={sku} set={setSku} list={names} />
          )}
          <Input
            name={kind === "Резерв" ? "Итоговый резерв, шт." : "Количество, шт."}
            v={qty}
            set={setQty}
            type="number"
          />
          {kind === "Приход" && <Input name="Цена за единицу, ₽" v={cost} set={setCost} type="number" />}
        </div>
        {product && kind !== "Приход" && (
          <div className="banner-note">
            В наличии: {position.qty} · в резерве: {position.reserved} · свободно: {position.available}
            {linked && order && (
              <>
                {" "}
                · резерв этой заявки: {current} · отгружено: {shippedFor(s, order.id)} из {order.quantity} · доступно
                для операции: {cap}
              </>
            )}
          </div>
        )}
        {kit.length > 1 && (
          <Table
            columns={["Комплект на одну кассу", "В наличии", "Свободно", "Резерв заявки"]}
            rows={kit.map((b) => [b.sku, b.qty, b.available, b.reserved])}
          />
        )}
        {kind === "Перемещение" && warehouse === returnWarehouse && (
          <div className="notice">
            Перемещайте оборудование из карантина только после проверки пригодности. Укажите серийные номера
            возвращённых устройств.
          </div>
        )}
        {kind === "Приход" && (
          <Field label="Серийные номера при поступлении (необязательно, по одному на строку)">
            <textarea value={serialInput} onChange={(e) => setSerials(e.target.value)} />
            <small>Если указаны номера, их должно быть столько же, сколько единиц товара.</small>
          </Field>
        )}
        {kind === "Перемещение" && tracked.length > 0 && (
          <Field label="Серийные номера в перемещении (один на строку)">
            <textarea value={serialInput} onChange={(e) => setSerials(e.target.value)} />
            <small>На складе: {tracked.map((t) => t.serial).join(", ")}</small>
          </Field>
        )}
        {serialIssue && product && <small>{serialIssue}</small>}
        {kind === "Резерв" && (
          <small>
            Укажите итоговое количество резерва на этом складе, 0 — снять резерв. Резерв можно создать до оплаты.
          </small>
        )}
        {kind === "Отгрузка" && legacyUnlinked && (
          <div className="notice">
            Старая заявка без связанного клиента. Отгрузка будет зарегистрирована без автоматического создания
            паспортов.
          </div>
        )}
        {kind === "Отгрузка" && !legacyUnlinked && (
          <>
            <Field label="Серийные номера (один на строку)">
              <textarea
                value={serialInput}
                onChange={(e) => setSerials(e.target.value)}
                placeholder="Серийный номер каждого устройства"
                rows={Math.min(5, Math.max(2, Number(qty) || 2))}
              />
              <small>
                {serials.length} из {qty}. Паспорта создаются в разделе «Устройства».
                {tracked.length > 0 && <> Серийные номера на складе: {tracked.map((t) => t.serial).join(", ")}.</>}
              </small>
            </Field>
            {!serialOk && serials.length > 0 && (
              <small>Проверьте количество, повторы и уже зарегистрированные номера.</small>
            )}
            {order && !order.customerId && (
              <div className="notice">Для создания паспортов заявка должна быть привязана к карточке клиента.</div>
            )}
          </>
        )}
        <Button disabled={core.busy || !valid} onClick={() => void submit()}>
          {kind === "Резерв" ? "Сохранить резерв" : "Провести операцию"}
        </Button>
      </Card>
      <div className="toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Товар, склад, заявка, серийный номер" />
        <Input
          name="Склад"
          v={warehouseFilter}
          list={[{ id: "", name: "Все склады" }, ...warehouses]}
          set={filterWarehouse}
        />
      </div>
      <Card title="Остатки">
        <Table
          columns={["Склад", "Товар", "Физический остаток", "Резерв", "Свободно", "Карантин", "Стоимость"]}
          rows={filtered.map((b) => [b.warehouse, b.sku, b.qty, b.reserved, b.available, b.quarantine, money(b.value)])}
        />
      </Card>
      <ShipmentTracking core={core} initialOrder={initialOrder} />
      <Card title="Резервы по заявкам">
        <Table
          columns={["Заявка", "Склад", "Товар", "Зарезервировано", ""]}
          rows={reservations(s)
            .filter(
              (r) => (!warehouseFilter || r.warehouse === warehouseFilter) && matches(r.sku, r.warehouse, r.orderId),
            )
            .map((r) => [
              <a key={r.orderId} href={"#deals/" + r.orderId}>
                {r.orderId}
              </a>,
              r.warehouse,
              r.sku,
              r.qty,
              <Button
                key={r.orderId + r.warehouse + r.sku}
                variant="secondary"
                disabled={core.busy}
                onClick={() => {
                  pick("Резерв");
                  setOrder(r.orderId);
                  setWarehouse(r.warehouse);
                  setQty(String(r.qty));
                }}
              >
                Изменить
              </Button>,
            ])}
        />
      </Card>
      <Card>
        <div className="row wrap">
          <Button variant={journal === "moves" ? "primary" : "secondary"} onClick={() => setJournal("moves")}>
            Журнал движений
          </Button>
          <Button variant={journal === "reserves" ? "primary" : "secondary"} onClick={() => setJournal("reserves")}>
            Журнал резервов
          </Button>
        </div>
        {journal === "moves" ? (
          <Table
            columns={[
              "Дата",
              "Операция",
              "Маршрут",
              "Заявка",
              "Товар",
              "Шт.",
              "Стоимость",
              "Серийные номера / основание",
            ]}
            rows={a.movements
              .filter(
                (m) =>
                  (!warehouseFilter || m.warehouse === warehouseFilter || m.to === warehouseFilter) &&
                  matches(m.sku, m.warehouse, m.to, m.order, ...(m.serials ?? [])),
              )
              .map((m) => [
                when(m.at),
                m.kind,
                m.warehouse + (m.to ? " → " + m.to : ""),
                m.order ? (
                  <a key={m.id} href={"#deals/" + m.order}>
                    {m.order}
                  </a>
                ) : (
                  "—"
                ),
                m.sku,
                m.qty,
                money(m.value),
                [
                  m.serials?.join(", "),
                  m.reason,
                  m.countedQty !== undefined ? String(m.expectedQty) + " → " + String(m.countedQty) : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || "—",
              ])}
          />
        ) : (
          <Table
            columns={["Дата", "Заявка", "Склад", "Товар", "Изменение", "Остаток резерва", "Причина"]}
            rows={(a.reservationEvents ?? [])
              .filter(
                (r) => (!warehouseFilter || r.warehouse === warehouseFilter) && matches(r.sku, r.warehouse, r.orderId),
              )
              .map((r) => [
                when(r.at),
                r.orderId,
                r.warehouse,
                r.sku,
                (r.delta > 0 ? "+" : "") + r.delta,
                r.qty,
                r.reason,
              ])}
          />
        )}
      </Card>
    </div>
  );
}
