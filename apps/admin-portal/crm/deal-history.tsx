import { useId, useState } from "react";
import type { RecordData } from "../../../packages/contracts/crm";
import { Timeline } from "../../../packages/ui";

type Event = RecordData["log"][number];

export function mergeDealHistory(history: string, log: Event[]): Event[] {
  let orderEvents: Event[] = [];
  try {
    const parsed: unknown = JSON.parse(history);
    if (Array.isArray(parsed)) {
      orderEvents = parsed.filter(
        (event): event is Event =>
          event !== null && typeof event === "object" && typeof event.at === "string" && typeof event.text === "string",
      );
    }
  } catch {
    // An unreadable legacy order history must not hide valid CRM events.
  }
  return [...orderEvents, ...log].sort((a, b) => a.at.localeCompare(b.at));
}

export function DealHistory({ history, log }: { history: string; log: Event[] }) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const events = mergeDealHistory(history, log);
  const hasOlder = events.length > 1;
  return (
    <section className="crm-deal-history" aria-label="История заявки">
      {hasOlder ? (
        <button
          type="button"
          className="crm-deal-history-heading"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded((value) => !value)}
        >
          История заявки <span className="crm-history-chevron" aria-hidden="true" />
        </button>
      ) : (
        <strong className="crm-deal-history-heading">История заявки</strong>
      )}
      <div id={contentId} className="crm-deal-history-content">
        {events.length ? (
          <Timeline history={JSON.stringify(expanded ? events : events.slice(-1))} />
        ) : (
          <p>Пока нет действий</p>
        )}
      </div>
    </section>
  );
}
