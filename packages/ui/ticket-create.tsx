"use client";
import { useState } from "react";
import type { Core } from "../api-client";
import { ticketKinds } from "../contracts";
import { Button, Feedback, Field, Modal } from "./index";
export function TicketCreate({
  core,
  customers,
  onClose,
  selectedCustomer,
  initialOrder = "",
  repair = false,
  subject = "",
}: {
  core: Core;
  customers: string[];
  onClose: () => void;
  selectedCustomer?: string;
  initialOrder?: string;
  repair?: boolean;
  subject?: string;
}) {
  const [customer, setCustomer] = useState(selectedCustomer || customers[0] || ""),
    [orderId, setOrder] = useState(initialOrder),
    [partner, setPartner] = useState(""),
    [kind, setKind] = useState<(typeof ticketKinds)[number]>(repair ? "Ремонт" : "Техническая поддержка"),
    [message, setMessage] = useState("");
  return (
    <Modal title="Новое обращение" onClose={onClose}>
      <Feedback core={core} />
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await core.mutate({
              type: "createTicket",
              partner: kind === "Ремонт" ? partner : "",
              customer,
              orderId,
              subject: subject || kind,
              kind,
              message,
            })
          )
            onClose();
        }}
      >
        <Field label="Клиент">
          <select
            value={customer}
            disabled={!!selectedCustomer}
            onChange={(e) => {
              setCustomer(e.target.value);
              setOrder("");
            }}
          >
            {customers.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Заказ">
          <select value={orderId} onChange={(e) => setOrder(e.target.value)}>
            <option value="">Не связан с заказом</option>
            {core.data?.orders
              .filter((o) => o.customer === customer)
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} — {o.product}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Категория">
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            {ticketKinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        {kind === "Ремонт" && (
          <Field label="Сервисный центр">
            <select value={partner} onChange={(e) => setPartner(e.target.value)}>
              <option value="">Выберем при обработке</option>
              {core.data?.partners
                .filter((p) => p.status === "Аккредитован")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.city}
                  </option>
                ))}
            </select>
          </Field>
        )}
        <Field label="Описание">
          <textarea
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Подробности обращения"
          />
        </Field>
        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" disabled={core.busy || !customer}>
            Отправить обращение
          </Button>
        </div>
      </form>
    </Modal>
  );
}
