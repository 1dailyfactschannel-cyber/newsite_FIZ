"use client";
import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import type { Order, Snapshot } from "../../../packages/contracts";
import { daysUntil, equipmentWarrantyDates, serviceRevision } from "../../../packages/contracts/lifecycle";
import { isPhysical } from "../../../packages/contracts/product-kind";
import { Button } from "../../../packages/ui";

function Term({ label, date, today }: { label: string; date?: string; today: string }) {
  const remaining = date ? daysUntil(date, today) : NaN;
  const state = !Number.isFinite(remaining) ? "unset" : remaining < 0 ? "expired" : remaining <= 30 ? "due" : "normal";
  const detail =
    state === "expired" ? "Истёк" : state === "due" ? (remaining === 0 ? "Сегодня" : remaining + " дн.") : "";
  return (
    <div className="crm-equipment-term" data-state={state}>
      <span>{label}</span>
      <strong>{date ? date.slice(8, 10) + "." + date.slice(5, 7) + "." + date.slice(0, 4) : "Не задано"}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
export function DealEquipmentDates({ data, order, core }: { data: Snapshot; order: Order; core?: Core }) {
  const [editing, setEditing] = useState(false),
    [fiscal, setFiscal] = useState(order.fiscalExpiresOn || ""),
    [warranty, setWarranty] = useState(order.warrantyExpiresOn || "");
  const [revision, setRevision] = useState(serviceRevision(order));
  if (!isPhysical(order)) return null;
  const warrantyDates = equipmentWarrantyDates(order, data.devices),
    today = data.serviceToday || "",
    stale = revision !== serviceRevision(order);
  return (
    <section className="crm-equipment-terms" aria-label="Сроки ФН и гарантии">
      <div className="crm-equipment-heading">
        <strong>ФН и гарантия</strong>
        {core && order.stage !== "Отменён" && (
          <button
            type="button"
            aria-expanded={editing}
            onClick={() => {
              setFiscal(order.fiscalExpiresOn || "");
              setWarranty(order.warrantyExpiresOn || "");
              setRevision(serviceRevision(order));
              setEditing(!editing);
            }}
          >
            {editing ? "Закрыть" : "Изменить"}
          </button>
        )}
      </div>
      <Term label="ФН" date={order.fiscalExpiresOn} today={today} />
      <Term label="Гарантия" date={warrantyDates[0]} today={today} />
      {warrantyDates.length > 1 && (
        <details className="crm-equipment-more">
          <summary>Все сроки гарантии ({warrantyDates.length})</summary>
          {warrantyDates.slice(1).map((date) => (
            <Term key={date} label="Гарантия" date={date} today={today} />
          ))}
        </details>
      )}
      {editing && core && (
        <form
          className="crm-equipment-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !stale &&
              (await core.mutate({
                type: "setEquipmentDates",
                id: order.id,
                revision,
                fiscalExpiresOn: fiscal,
                warrantyExpiresOn: warranty,
              }))
            )
              setEditing(false);
          }}
        >
          <label>
            ФН до
            <input type="date" value={fiscal} onChange={(e) => setFiscal(e.target.value)} />
          </label>
          <label>
            Гарантия по заказу до
            <input type="date" value={warranty} onChange={(e) => setWarranty(e.target.value)} />
          </label>
          <small>Индивидуальные сроки из паспортов имеют приоритет.</small>
          {stale && <small role="alert">Сроки изменились. Закройте и откройте редактор.</small>}
          <Button type="submit" disabled={core.busy || stale}>
            Сохранить
          </Button>
        </form>
      )}
    </section>
  );
}
