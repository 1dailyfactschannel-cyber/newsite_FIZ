"use client";
import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import { isPhysical } from "../../../packages/contracts/inventory";
import {
  equipmentWarrantyDates,
  lifecycleAlerts,
  licenseLabels,
  licenseState,
  serviceEligible,
  serviceRevision,
  subscriptionLabels,
  subscriptionState,
} from "../../../packages/contracts/lifecycle";
import { Card, Field, Stat, Table } from "../../../packages/ui";
import { LifecycleEditor, ServiceDate } from "../../../packages/ui/service-lifecycle";
export function Lifecycle({ core, id }: { core: Core; id?: string }) {
  const s = core.data!,
    today = s.serviceToday || "",
    orders = s.orders.filter(serviceEligible);
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all");
  const alerts = lifecycleAlerts(orders, today, false, { devices: s.devices }),
    expired = new Set(alerts.filter((a) => a.daysLeft < 0).map((a) => a.orderId)),
    due = new Set(alerts.filter((a) => a.daysLeft >= 0).map((a) => a.orderId));
  const missing = (o: (typeof orders)[number]) =>
    !o.nextBillingOn ||
    !o.licenseExpiresOn ||
    (isPhysical(o) && (!o.fiscalExpiresOn || !o.ofdExpiresOn || !equipmentWarrantyDates(o, s.devices).length));
  const selected = orders.find((o) => o.id === id);
  if (selected)
    return (
      <div className="stack">
        <div className="row wrap between">
          <a href="#reg0">← Реестр обслуживания</a>
          <a href={"#deals/" + selected.id}>Открыть заявку {selected.id}</a>
        </div>
        <Card title={selected.customer}>
          <p>
            {selected.product} · {selected.plan} · {selected.id}
          </p>
        </Card>
        <LifecycleEditor key={selected.id + ":" + serviceRevision(selected)} core={core} order={selected} />
      </div>
    );
  const rows = orders
    .filter((o) =>
      [o.id, o.customer, o.product, o.licenseRef || ""].some((v) =>
        v.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    )
    .filter(
      (o) =>
        filter === "all" ||
        (filter === "expired" && expired.has(o.id)) ||
        (filter === "due" && due.has(o.id)) ||
        (filter === "missing" && missing(o)),
    );
  return (
    <div className="stack">
      <div className="stat-grid">
        <Stat label="Оплаченные заказы" value={orders.length} detail="Обслуживание" icon="Package" />
        <Stat label="Скоро продление" value={due.size} detail="До 7/30 дней" icon="Activity" />
        <Stat label="Просрочено" value={expired.size} detail="Требуется проверка" icon="Activity" />
        <Stat
          label="Не все сроки заданы"
          value={orders.filter(missing).length}
          detail="Контроль данных"
          icon="ClipboardList"
        />
      </div>
      <div className="toolbar wrap">
        <Field label="Поиск">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Клиент, заказ, лицензия" />
        </Field>
        <Field label="Сроки">
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">Все</option>
            <option value="due">Скоро истекают</option>
            <option value="expired">Просрочено</option>
            <option value="missing">Не заданы</option>
          </select>
        </Field>
        <a href="#finance">Финансы</a>
      </div>
      <Card title="Лицензии и сроки обслуживания">
        <Table
          columns={["Клиент / заказ", "Подписка", "Лицензия", "ФН", "Гарантия", "ОФД", ""]}
          rows={rows.map((o) => [
            <a key={o.id} href={"#reg0/" + o.id}>
              {o.customer} · {o.id}
            </a>,
            <div key="billing">
              {subscriptionLabels[subscriptionState(o)]}
              <ServiceDate
                date={o.nextBillingOn}
                today={today}
                threshold={7}
                tracked={subscriptionState(o) === "active"}
              />
            </div>,
            <div key="license">
              {licenseLabels[licenseState(o)]}
              <ServiceDate date={o.licenseExpiresOn} today={today} tracked={licenseState(o) === "active"} />
            </div>,
            isPhysical(o) ? <ServiceDate key="fn" date={o.fiscalExpiresOn} today={today} /> : "—",
            isPhysical(o) ? (
              <ServiceDate key="warranty" date={equipmentWarrantyDates(o, s.devices)[0]} today={today} />
            ) : (
              "—"
            ),
            isPhysical(o) ? <ServiceDate key="ofd" date={o.ofdExpiresOn} today={today} /> : "—",
            <a key="edit" href={"#reg0/" + o.id}>
              Настроить
            </a>,
          ])}
        />
        {!rows.length && <p className="muted">Нет подходящих заказов.</p>}
      </Card>
    </div>
  );
}
