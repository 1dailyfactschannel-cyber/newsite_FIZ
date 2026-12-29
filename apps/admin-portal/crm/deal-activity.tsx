import { useState } from "react";
import { type Core } from "../../../packages/api-client";
import { type Ticket } from "../../../packages/contracts";
import { type Config, type Item } from "../../../packages/contracts/crm";
import { type Row } from "../../../packages/contracts/crm-view";
import { Button, Card, LinkButton } from "../../../packages/ui";
import { Input } from "./settings";
export const asLocal = (iso: string) => {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const utc = (v: string) => (v ? new Date(v).toISOString() : "");

export function Activity({ core, row, c, kind }: { core: Core; row: Row; c: Config; kind: Item["kind"] }) {
  const [body, text] = useState(""),
    [who, assign] = useState(row.r.details.owner || "me"),
    [due, date] = useState(""),
    [repeat, setRepeat] = useState<Item["repeat"]>("Нет");
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await core.mutate({
            type: "addCRM",
            id: row.o.id,
            item: { kind, body, who, due: utc(due), repeat },
          })
        ) {
          text("");
          date("");
        }
      }}
    >
      <textarea
        placeholder={kind === "Комментарий" ? "Только для сотрудников · @Имя" : "Что нужно сделать?"}
        required
        value={body}
        onChange={(e) => text(e.target.value)}
      />
      {kind !== "Комментарий" ? (
        <>
          <div className="crm-grid">
            <Input name="Исполнитель" v={who} set={assign} list={c.people.filter((x) => x.active)} />
            <Input name="Срок по местному времени" type="datetime-local" v={due} set={date} />
          </div>
          <div className="row wrap">
            {[15, 60, 1440, 10080].map((n, i) => (
              <LinkButton key={n} onClick={() => date(asLocal(new Date(Date.now() + n * 60000).toISOString()))}>
                {["Через 15 минут", "Через час", "Через день", "Через неделю"][i]}
              </LinkButton>
            ))}
          </div>
          <Input
            name="Повтор после выполнения"
            list={["Нет", "Ежедневно", "Еженедельно", "Ежемесячно"]}
            v={repeat}
            set={(v) => setRepeat((v as Item["repeat"]) || "Нет")}
          />
        </>
      ) : (
        <div className="row wrap">
          {c.people
            .filter((p) => p.active)
            .map((p) => (
              <LinkButton key={p.id} onClick={() => text(body + "@" + p.name + " ")}>
                @{p.name}
              </LinkButton>
            ))}
        </div>
      )}
      <Button type="submit" disabled={core.busy || !body.trim() || (kind === "Напоминание" && !due)}>
        {kind === "Комментарий"
          ? "Добавить комментарий"
          : kind === "Задача"
            ? "Создать задачу"
            : "Поставить напоминание"}
      </Button>
    </form>
  );
}

export function Chat({ ticket, core }: { ticket: Ticket; core: Core }) {
  const [body, set] = useState("");
  return (
    <Card title={ticket.subject}>
      <p>{ticket.message}</p>
      {ticket.messages?.map((m) => (
        <p className="list-item" key={m.id}>
          <b>{m.author}</b> · {m.text} {m.attachment && <a href={m.attachment + "?role=admin"}>Вложение</a>}
        </p>
      ))}
      {ticket.status !== "Закрыта" && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await core.mutate({ type: "replyCRM", id: ticket.id, body })) set("");
          }}
        >
          <textarea
            maxLength={100}
            required
            placeholder="Ответ клиенту"
            value={body}
            onChange={(e) => set(e.target.value)}
          />
          <Button type="submit" disabled={core.busy}>
            Отправить клиенту
          </Button>
        </form>
      )}
    </Card>
  );
}
