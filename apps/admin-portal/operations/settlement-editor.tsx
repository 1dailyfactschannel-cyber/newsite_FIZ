import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import { money, type Order } from "../../../packages/contracts";
import {
  financeAmounts,
  paymentKinds,
  settlementAvailability,
  type PaymentKind,
} from "../../../packages/contracts/finance";
import { Button, Card, Field } from "../../../packages/ui";

/** Admin-only editor; the API independently enforces permissions, amounts and unique references. */
export function SettlementEditor({ core, order, disabled = false }: { core: Core; order: Order; disabled?: boolean }) {
  const [kind, setKind] = useState<PaymentKind>("Приход"),
    [amount, setAmount] = useState(""),
    [reference, setReference] = useState("");
  const s = core.data!,
    value = Number(amount),
    availability = settlementAvailability(s, order, kind);
  const { received, remaining } = financeAmounts(s, order);
  const valid =
    Number.isFinite(value) &&
    value > 0 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 1e-6 &&
    value <= availability.max;
  return (
    <Card title="Операция оплаты">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || availability.issue || !reference.trim() || core.busy || disabled) return;
          if (
            await core.mutate({ type: "settleOrder", id: order.id, kind, amount: value, reference: reference.trim() })
          ) {
            setAmount("");
            setReference("");
          }
        }}
      >
        <div className="row wrap">
          <span>
            Учтено <b>{money(received)}</b>
          </span>
          <span>
            Остаток <b>{money(remaining)}</b>
          </span>
        </div>
        <div className="crm-grid">
          <Field label="Операция">
            <select
              value={kind}
              onChange={(e) => {
                const next = paymentKinds.find((k) => k === e.target.value);
                if (next) {
                  setKind(next);
                  setAmount("");
                }
              }}
            >
              {paymentKinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </Field>
          <Field label="Сумма, ₽">
            <input
              type="number"
              min="0.01"
              max={availability.max}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
            <button
              type="button"
              className="text-button"
              disabled={availability.max <= 0 || disabled}
              onClick={() => setAmount(String(availability.max))}
            >
              Вся доступная сумма
            </button>
          </Field>
          <Field label="Уникальный номер операции">
            <input
              maxLength={180}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              required
              placeholder="Номер платежа или возврата"
            />
          </Field>
        </div>
        <small>
          {order.paymentMethod === "demo_online"
            ? "Тестовая операция, реальные средства не переводятся."
            : "Ручная регистрация подтверждённой операции. Система не выполняет банковский перевод."}
        </small>
        {availability.issue && (
          <p className="muted" role="status">
            {availability.issue}
          </p>
        )}
        {disabled && <small>Сначала сохраните параметры заявки.</small>}
        <Button type="submit" disabled={disabled || core.busy || !valid || !!availability.issue || !reference.trim()}>
          Записать {kind === "Приход" ? "поступление" : "возврат"}
        </Button>
      </form>
    </Card>
  );
}
