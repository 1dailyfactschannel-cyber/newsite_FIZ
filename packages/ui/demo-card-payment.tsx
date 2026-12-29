"use client";
import { useState } from "react";
import type { Core } from "../api-client";
import { money, type Order } from "../contracts";
import { Button, Field, Modal } from "./index";

const testNumber = "4242 4242 4242 4242";
const testExpiry = "12/30";
const testCode = "123";

export function DemoCardPayment({ order, core, onClose }: { order: Order; core: Core; onClose: () => void }) {
  const [number, setNumber] = useState(""),
    [expiry, setExpiry] = useState(""),
    [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false),
    [error, setError] = useState("");
  const valid =
    number.replace(/\s/g, "") === testNumber.replace(/\s/g, "") && expiry === testExpiry && code === testCode;
  const close = () => {
    if (!submitting) onClose();
  };
  return (
    <Modal title="Онлайн-оплата · тест" onClose={close}>
      <div className="stack">
        <div className="notice">
          Тестовый платёж. Деньги не списываются. Не вводите данные реальной карты — используются только тестовые
          реквизиты ниже.
        </div>
        <div className="row between">
          <span>Заказ {order.id}</span>
          <strong style={{ fontSize: 24 }}>{money(order.amount)}</strong>
        </div>
        <form
          className="stack"
          autoComplete="off"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!valid || submitting || core.busy) return;
            setSubmitting(true);
            setError("");
            // Deliberately send only the order ID. Test values never leave this component.
            const result = await core.mutate({ type: "demoOnlinePayment", id: order.id }, setError);
            setNumber("");
            setExpiry("");
            setCode("");
            setSubmitting(false);
            if (result) onClose();
          }}
        >
          <Field label="Номер тестовой карты">
            <input
              autoComplete="off"
              inputMode="numeric"
              value={number}
              maxLength={19}
              placeholder={testNumber}
              onChange={(e) => setNumber(e.target.value.replace(/[^\d ]/g, ""))}
            />
          </Field>
          <div className="two-col">
            <Field label="Срок действия">
              <input
                autoComplete="off"
                inputMode="numeric"
                value={expiry}
                placeholder={testExpiry}
                maxLength={5}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setExpiry(digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits);
                }}
              />
            </Field>
            <Field label="CVV (тест)">
              <input
                autoComplete="off"
                inputMode="numeric"
                value={code}
                placeholder={testCode}
                maxLength={3}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </Field>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={() => {
              setNumber(testNumber);
              setExpiry(testExpiry);
              setCode(testCode);
            }}
          >
            Заполнить тестовыми данными
          </Button>
          {error && (
            <p role="alert" className="notice error">
              {error}
            </p>
          )}
          <Button type="submit" disabled={!valid || submitting || core.busy}>
            {submitting ? "Обработка…" : "Оплатить (тест) " + money(order.amount)}
          </Button>
        </form>
      </div>
    </Modal>
  );
}
