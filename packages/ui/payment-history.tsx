import type { Snapshot } from "../contracts";
import { money } from "../contracts";
import { paymentDirection, paymentSource, sourceLabels, type PaymentEntry } from "../contracts/finance";
import { Table } from "./index";
import type { ReactNode } from "react";

export function PaymentHistory({
  data,
  entries,
  orderLink,
  formatDate,
}: {
  data: Snapshot;
  entries: PaymentEntry[];
  orderLink?: (id: string) => ReactNode;
  formatDate?: (at: string) => string;
}) {
  const date = formatDate ?? ((at) => new Date(at).toLocaleString("ru-RU"));
  return (
    <Table
      columns={["Дата", ...(orderLink ? ["Заявка"] : []), "Операция", "Сумма", "Источник", "Номер / период"]}
      rows={entries.map((p) => [
        date(p.at),
        ...(orderLink ? [orderLink(p.order)] : []),
        p.status,
        (paymentDirection(p) === "refund" ? "−" : "") + money(p.amount),
        sourceLabels[paymentSource(data, p)],
        p.reference ?? p.period ?? "—",
      ])}
    />
  );
}
