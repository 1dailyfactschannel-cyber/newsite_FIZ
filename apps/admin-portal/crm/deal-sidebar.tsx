import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { DealEquipmentDates } from "./deal-equipment-dates";
import type { Core } from "../../../packages/api-client";
import type { Snapshot } from "../../../packages/contracts";
import type { Row } from "../../../packages/contracts/crm-view";
import { ClientSummary } from "./client-summary";
import { DealHistory } from "./deal-history";

export function DealSidebar({
  data,
  row,
  onDocuments,
  core,
}: {
  data: Snapshot;
  row: Row;
  onDocuments: () => void;
  core?: Core;
}) {
  const { o, r, docs } = row;
  const [expanded, setExpanded] = useState(false);
  const related = data.orders.filter(
    (x) => x.id !== o.id && (o.customerId ? x.customerId === o.customerId : !x.customerId && x.email === o.email),
  );
  return (
    <aside
      className="crm-deal-sidebar"
      aria-label="Сведения о клиенте, документы, сроки и история"
      data-expanded={expanded}
    >
      <button
        type="button"
        className="crm-deal-mobile-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
      >
        <span>Клиент, документы и сроки</span>
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      <div className="crm-deal-sidebar-body">
        <ClientSummary data={data} order={o} details={r.details} />
        {related.length > 0 && (
          <details className="crm-deal-related">
            <summary>Другие заявки · {related.length}</summary>
            {related.map((x) => (
              <a key={x.id} href={"#deals/" + x.id}>
                <strong>{x.id}</strong>
                <small>{x.stage}</small>
              </a>
            ))}
          </details>
        )}
        <section className="crm-deal-documents" aria-label="Документы заявки">
          <button type="button" className="crm-deal-documents-heading" onClick={onDocuments}>
            <strong>Документы</strong>
            <span>{docs.length}</span>
          </button>
          {docs.length ? (
            <ul>
              {docs.map((doc) => (
                <li key={doc.id}>
                  <strong>{doc.title}</strong>
                  <small>{doc.status}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p>Пока нет документов</p>
          )}
        </section>
        <DealEquipmentDates key={o.id} data={data} order={o} core={core} />
        <DealHistory key={o.id} history={o.history} log={r.log} />
      </div>
    </aside>
  );
}
