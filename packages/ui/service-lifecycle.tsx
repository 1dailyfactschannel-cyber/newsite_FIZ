"use client";
import { useState } from "react";
import type { Core } from "../api-client";
import { money, type Order } from "../contracts";
import { isPhysical } from "../contracts/inventory";
import { monthlyPrice } from "../contracts/operations";
import {
  dateStatus,
  licenseLabels,
  licenseState,
  licenseStates,
  serviceEligible,
  serviceRevision,
  subscriptionLabels,
  subscriptionState,
  subscriptionStates,
  type LicenseState,
  type SubscriptionState,
} from "../contracts/lifecycle";
import { Button, Card, Field } from "./index";

export function ServiceDate({
  date,
  today,
  threshold = 30,
  tracked = true,
}: {
  date?: string;
  today: string;
  threshold?: number;
  tracked?: boolean;
}) {
  return (
    <div>
      <span>{date || "—"}</span>
      <small className="muted" style={{ display: "block" }}>
        {tracked ? dateStatus(date, today, threshold) : "Не отслеживается"}
      </small>
    </div>
  );
}
export function LifecycleEditor({
  core,
  order: o,
  showFiscal = true,
}: {
  core: Core;
  order: Order;
  showFiscal?: boolean;
}) {
  const [subscription, setSubscription] = useState(subscriptionState(o)),
    [billing, setBilling] = useState(o.nextBillingOn?.slice(0, 10) || "");
  const [license, setLicense] = useState(licenseState(o)),
    [expiry, setExpiry] = useState(o.licenseExpiresOn || "");
  const [fiscal, setFiscal] = useState(o.fiscalExpiresOn || ""),
    [ofd, setOfd] = useState(o.ofdExpiresOn || "");
  const [revision] = useState(serviceRevision(o));
  const physical = isPhysical(o),
    amount = core.data ? monthlyPrice(core.data, o) : undefined;
  const stale = revision !== serviceRevision(o);
  if (!serviceEligible(o))
    return (
      <Card title="Сроки обслуживания">
        <p className="muted">Настройка доступна после оплаты заказа.</p>
      </Card>
    );
  return (
    <Card title="Сроки обслуживания">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void core.mutate({
            type: "configureService",
            id: o.id,
            revision,
            subscriptionState: subscription,
            nextBillingOn: billing,
            licenseState: license,
            licenseExpiresOn: expiry,
            fiscalExpiresOn: physical ? fiscal : "",
            ofdExpiresOn: physical ? ofd : "",
          });
        }}
      >
        <div className="row wrap">
          <Field label="Подписка">
            <select value={subscription} onChange={(e) => setSubscription(e.target.value as SubscriptionState)}>
              {subscriptionStates.map((v) => (
                <option key={v} value={v}>
                  {subscriptionLabels[v]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Следующее продление">
            <input
              type="date"
              value={billing}
              required={subscription === "active"}
              onChange={(e) => setBilling(e.target.value)}
            />
          </Field>
          <Field label="Ежемесячный тариф">
            <strong>{amount === undefined ? "Не задан" : money(amount)}</strong>
          </Field>
        </div>
        <div className="row wrap">
          <Field label="Лицензия (локальный учёт)">
            <select value={license} onChange={(e) => setLicense(e.target.value as LicenseState)}>
              {licenseStates.map((v) => (
                <option key={v} value={v}>
                  {licenseLabels[v]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Действует до">
            <input
              type="date"
              value={expiry}
              required={license === "active"}
              onChange={(e) => setExpiry(e.target.value)}
            />
          </Field>
          <Field label="Идентификатор">
            <strong>{o.licenseRef || "Не назначен"}</strong>
          </Field>
        </div>
        {physical && (
          <div className="row wrap">
            {showFiscal && (
              <Field label="Окончание ФН">
                <input type="date" value={fiscal} onChange={(e) => setFiscal(e.target.value)} />
              </Field>
            )}
            <Field label="Окончание ОФД">
              <input type="date" value={ofd} onChange={(e) => setOfd(e.target.value)} />
            </Field>
          </div>
        )}
        <div className="row wrap">
          <Button type="submit" disabled={core.busy || stale}>
            Сохранить
          </Button>
          {subscriptionState(o) === "active" && o.nextBillingOn && !!amount && amount > 0 && (
            <Button
              variant="secondary"
              disabled={core.busy || stale}
              onClick={() => {
                if (confirm("Учесть продление за " + o.nextBillingOn + "? Реальное списание не выполняется."))
                  void core.mutate({ type: "renew", id: o.id, date: o.nextBillingOn! });
              }}
            >
              Учесть продление
            </Button>
          )}
        </div>
        <small className="muted">
          Учёт ведётся по заказу. Лицензия не является ключом активации; платежи и продления не выполняются
          автоматически.
        </small>
      </form>
    </Card>
  );
}
