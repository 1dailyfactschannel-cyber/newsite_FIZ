import type { Core } from "../../../packages/api-client";
import { type Ticket } from "../../../packages/contracts";
import { type Config } from "../../../packages/contracts/crm";
import { Badge } from "../../../packages/ui";
import { Lanes } from "./lanes";
export function ServiceBoard({
  tickets,
  open,
  core,
  c,
}: {
  tickets: Ticket[];
  open: (t: Ticket) => void;
  core: Core;
  c: Config;
}) {
  return (
    <Lanes
      storage="serviceBoard"
      move={(id, col) => {
        const ticket = tickets.find((t) => t.id === id)!,
          stage = c.service.find((x) => x.id === col)!.stage;
        void core.mutate({
          type: "updateTicket",
          id,
          status: stage,
          partner: ticket.partner,
          engineerId: ticket.engineerId || "",
          message: "",
        });
      }}
      lanes={c.service.map((col) => ({
        ...col,
        width: 275,
        items: tickets
          .filter((t) => t.status === col.stage)
          .map((t) => ({
            id: t.id,
            open: () => open(t),
            content: (
              <>
                <small>
                  {t.id} · {t.kind}
                </small>
                <strong>{t.subject}</strong>
                <span>{t.customer}</span>
                <Badge>{t.priority}</Badge>
                <small>{t.owner}</small>
              </>
            ),
          })),
      }))}
    />
  );
}
