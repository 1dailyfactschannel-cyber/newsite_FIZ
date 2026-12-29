"use client";
import type { Core } from "../../packages/api-client";
import { isPhysical } from "../../packages/contracts/inventory";
import {
  customerReminderDays,
  equipmentWarrantyDates,
  serviceEligible,
  subscriptionState,
  subscriptionLabels,
  licenseState,
  licenseLabels,
} from "../../packages/contracts/lifecycle";
import { ServiceDate } from "../../packages/ui/service-lifecycle";
import { money, type Order } from "../../packages/contracts";
import { financeAmounts, invoiceFor } from "../../packages/contracts/finance";
import { paymentStatusLabel } from "../../packages/contracts/payment";
import { ops } from "../../packages/contracts/operations";
import { PaymentHistory } from "../../packages/ui/payment-history";
import { Button, Card, Empty, Table } from "../../packages/ui";
export function Finance({
  orders,
  core,
  onReplacement,
  onSettings,
}: {
  orders: Order[];
  core: Core;
  onReplacement: (id: string) => void;
  onSettings?: () => void;
}) {
  const paid = orders.filter(serviceEligible),
    physical = paid.filter(isPhysical);
  const s = core.data!,
    today = s.serviceToday || "",
    threshold = customerReminderDays(s.profile);
  return (
    <>
      <Card title="Счета и расчёты">
        <Table
          columns={["Заказ", "Счёт", "Сумма", "Учтено", "К оплате", "Статус"]}
          rows={orders.map((o) => {
            const a = financeAmounts(s, o);
            return [
              <a key={o.id} href={"/lk?order=" + encodeURIComponent(o.id)}>
                {o.id}
              </a>,
              invoiceFor(s, o)?.id ?? "—",
              money(a.total),
              money(a.received),
              money(a.remaining),
              paymentStatusLabel(o, s),
            ];
          })}
        />
      </Card>
      <Card title="История оплаты">
        <PaymentHistory
          data={s}
          entries={ops(s).payments.filter((p) => orders.some((o) => o.id === p.order))}
          orderLink={(id) => id}
        />
      </Card>
      <Card title="Совершённые покупки">
        <Table
          columns={["Заказ", "Покупка", "Сумма", "Тариф"]}
          rows={paid.map((o) => [o.id, o.product, money(o.amount), o.plan])}
        />
        {!paid.length && <Empty text="Нет оплаченных покупок" />}
      </Card>
      <Card title="Подписки и лицензии">
        <Table
          columns={["Заказ", "Тариф", "Подписка / продление", "Лицензия / срок"]}
          rows={paid.map((o) => [
            o.id,
            o.plan,
            <div key="subscription">
              {subscriptionLabels[subscriptionState(o)]}
              <ServiceDate
                date={o.nextBillingOn}
                today={today}
                threshold={threshold}
                tracked={subscriptionState(o) === "active"}
              />
            </div>,
            <div key="license">
              {licenseLabels[licenseState(o)]}
              {o.licenseRef && <small> · {o.licenseRef}</small>}
              <ServiceDate
                date={o.licenseExpiresOn}
                today={today}
                threshold={threshold}
                tracked={licenseState(o) === "active"}
              />
            </div>,
          ])}
        />
        <p className="muted">Автоматическое списание и выдача ключей не подключены.</p>
      </Card>
      <Card
        title="ФН, ОФД и гарантия"
        extra={
          onSettings && (
            <Button variant="secondary" onClick={onSettings}>
              Настроить напоминания
            </Button>
          )
        }
      >
        {physical.length ? (
          physical.map((o) => (
            <div className="list-item stack" key={o.id}>
              <strong>
                {o.product} · {o.id}
              </strong>
              <div className="row wrap">
                <div>
                  ФН <ServiceDate date={o.fiscalExpiresOn} today={today} threshold={threshold} />
                </div>
                <div>
                  ОФД <ServiceDate date={o.ofdExpiresOn} today={today} threshold={threshold} />
                </div>
                <div>
                  Гарантия{" "}
                  {equipmentWarrantyDates(o, s.devices).length ? (
                    equipmentWarrantyDates(o, s.devices).map((date) => (
                      <ServiceDate key={date} date={date} today={today} threshold={threshold} />
                    ))
                  ) : (
                    <ServiceDate today={today} threshold={threshold} />
                  )}
                </div>
              </div>
              <Button variant="secondary" onClick={() => onReplacement(o.id)}>
                Заявка на замену ФН
              </Button>
            </div>
          ))
        ) : (
          <Empty text="Нет оплаченных заказов онлайн-касс" />
        )}
      </Card>
    </>
  );
}
