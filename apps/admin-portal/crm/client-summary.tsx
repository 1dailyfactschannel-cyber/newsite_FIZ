import type { Order, Snapshot } from "../../../packages/contracts";
import type { Details } from "../../../packages/contracts/crm";
import { paymentMethodLabel, paymentStatusLabel } from "../../../packages/contracts/payment";
import { ops } from "../../../packages/contracts/operations";

export function ClientSummary({ data, order, details }: { data: Snapshot; order: Order; details: Details }) {
  // A contact email can differ from the account's primary email. Prefer the
  // explicit customer ID; use email only for old orders without an ID.
  const customer = order.customerId
    ? data.customers.find((c) => c.id === order.customerId)
    : data.customers.find((c) => c.email.toLowerCase() === order.email.toLowerCase());
  const profile = customer ? ops(data).contacts[customer.id] : undefined;
  const rows = [
    [
      "Контактное лицо",
      order.contactName && order.contactName !== (customer?.name ?? order.customer) ? order.contactName : "",
    ],
    ["Телефон", details.phone || profile?.phone || ""],
    ["Email", order.email || customer?.email || ""],
    ["ИНН", details.inn || profile?.inn || ""],
    ["Город", order.city || customer?.city || ""],
    ["Оплата", paymentStatusLabel(order, data)],
    ["Способ", paymentMethodLabel(order)],
    ["Контакты", profile?.contacts || ""],
    ["Торговые точки", profile?.places || ""],
    ["Заметки", profile?.notes || ""],
  ].filter(([, value]) => !!value);
  return (
    <section className="crm-client-summary" aria-label="Карточка клиента">
      <div className="crm-client-summary-head">
        <span className="crm-client-avatar" aria-hidden="true">
          {(customer?.name || order.customer || "?").trim().slice(0, 2).toUpperCase()}
        </span>
        <div>
          <small>Клиент</small>
          <strong>{customer?.name || order.customer}</strong>
        </div>
        {customer && (
          <a className="crm-client-open" href={"#clients/" + customer.id} aria-label="Открыть полную карточку клиента">
            Открыть
          </a>
        )}
      </div>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!!profile?.people?.length && (
        <details>
          <summary>Контактные лица · {profile.people.length}</summary>
          {profile.people.map((p) => (
            <div className="crm-client-person" key={p.id}>
              <strong>{p.name}</strong>
              <small>{[p.position, p.phone, p.email].filter(Boolean).join(" · ")}</small>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
