import { type Core } from "../../../packages/api-client";
import { money } from "../../../packages/contracts";
import { type Config, type Details } from "../../../packages/contracts/crm";
import { closed, visible, type Row } from "../../../packages/contracts/crm-view";
import { isPhysical } from "../../../packages/contracts/inventory";
import { paymentStatusLabel } from "../../../packages/contracts/payment";
import { Badge, Button, LinkButton } from "../../../packages/ui";
import { asLocal, utc } from "./deal-activity";
import { Custom } from "./deal-custom";
import { compareDetails, mergeDetails } from "./draft";
import { Check, Input } from "./settings";
type Draft = { data: Details; base: Details; revision: number } | null;
type DealSettingsProps = {
  row: Row;
  c: Config;
  core: Core;
  go: (tab: string) => void;
  d: Details;
  patch: (p: Partial<Details>) => void;
  draft: Draft;
  set: (value: Draft) => void;
  reason: string;
  explain: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  saving: boolean;
  auto: boolean;
  conflict: boolean;
  review: boolean;
  showReview: (value: boolean) => void;
  choices: string[];
  choose: React.Dispatch<React.SetStateAction<string[]>>;
  saveDraft: (manual: boolean) => Promise<void>;
};
export function DealSettings({
  row,
  c,
  core,
  go,
  d,
  patch,
  draft,
  set,
  reason,
  explain,
  status,
  setStatus,
  saving,
  auto,
  conflict,
  review,
  showReview,
  choices,
  choose,
  saveDraft,
}: DealSettingsProps) {
  const { o, r } = row,
    s = core.data!,
    digital = !isPhysical(o);
  const changes = draft && conflict ? compareDetails(draft.base, draft.data, r.details) : [];
  const label = (key: string) =>
    c.fields.find((f) => "values." + f.id === key)?.name ||
    (
      {
        owner: "Ответственный",
        priority: "Приоритет",
        due: "Срок",
        bankStatus: "Банк",
        phone: "Телефон",
        inn: "ИНН",
        tags: "Теги",
        watchers: "Наблюдатели",
        delivery: "Доставка",
        tracking: "Трек",
        serial: "Серийный номер",
        archived: "Архив",
      } as Record<string, string>
    )[key] ||
    key;
  const displayValue = (v: string | boolean | undefined) =>
    c.people.find((p) => p.id === v)?.name || c.priorities.find((p) => p.id === v)?.name || String(v ?? "—");
  const people = c.people.filter((x) => x.active);
  const field = (k: Exclude<keyof Details, "archived" | "values">, name: string, list?: string[]) => (
    <Input name={name} list={list} v={d[k]} set={(v) => patch({ [k]: v })} />
  );
  return (
    <>
      {c.blocks.map((b) => (
        <details open className="crm-block" key={b.id}>
          <summary>{b.name}</summary>
          <fieldset disabled={saving} className="stack op-fields">
            {b.id === "main" && (
              <>
                <Input name="Ответственный" list={people} v={d.owner} set={(owner) => patch({ owner })} />
                {d.owner !== r.details.owner && <Input name="Причина передачи" v={reason} set={explain} />}
                <Input name="Приоритет" list={c.priorities} v={d.priority} set={(priority) => patch({ priority })} />
                <Input
                  type="datetime-local"
                  name="Срок выполнения"
                  v={asLocal(d.due)}
                  set={(v) => patch({ due: utc(v) })}
                />
                <Input name="Наблюдатели" multi list={people} v={d.watchers} set={(watchers) => patch({ watchers })} />
                {field("tags", "Теги")}
              </>
            )}
            {b.id === "finance" && (
              <>
                <span>
                  {o.bank?.name || "Банк не выбран"} · {money(o.amount)}
                </span>
                <div className="row wrap">
                  <Badge>{paymentStatusLabel(o, s)}</Badge>
                  <LinkButton onClick={() => go("Оплата")}>Расчёты и счёт</LinkButton>
                </div>
                {field("bankStatus", "Статус подключения", [
                  "Ожидание",
                  "На проверке",
                  "Одобрено",
                  "Отклонено",
                  "Подключено",
                ])}
              </>
            )}
            {b.id === "extras" && (
              <>
                {field("phone", "Телефон")}
                {field("inn", "ИНН")}
                {!digital && (
                  <>
                    {field("delivery", "Доставка", ["Не требуется", "Не отправлено", "Отправлено", "Доставлено"])}
                    {field("tracking", "Трек-номер")}
                    {field("serial", "Серийный номер")}
                  </>
                )}
                {closed(o) && <Check name="В архиве" v={d.archived} set={(archived) => patch({ archived })} />}
              </>
            )}
            {c.fields
              .filter((f) => f.block === b.id && visible(f, d.values, c))
              .map((f) => (
                <Custom
                  key={f.id}
                  field={f}
                  c={c}
                  core={core}
                  row={row}
                  v={d.values[f.id] ?? f.initial}
                  set={(v) => patch({ values: { ...d.values, [f.id]: v } })}
                />
              ))}
          </fieldset>
        </details>
      ))}
      <div className="stack save-config">
        <div role="status" className={conflict || (status && status !== "Сохранено") ? "late" : ""}>
          {saving
            ? "Сохраняется…"
            : conflict
              ? "Данные изменились на сервере"
              : draft
                ? status || "Есть несохранённые изменения"
                : status || "Все изменения сохранены"}
        </div>
        {auto && <small>Автосохранение · передача вручную</small>}
        {conflict && draft && (
          <>
            <Button variant="secondary" onClick={() => showReview(!review)}>
              Сравнить изменения
            </Button>
            {review && (
              <div className="stack">
                {changes.map((x) => (
                  <div key={x.key} className="list-item">
                    <b>{label(x.key)}</b>
                    <div>Мои: {displayValue(x.local)}</div>
                    <div>Сервер: {displayValue(x.remote)}</div>
                    {x.conflict ? (
                      <label>
                        <input
                          type="checkbox"
                          checked={choices.includes(x.key)}
                          onChange={(e) =>
                            choose((prev) => (e.target.checked ? [...prev, x.key] : prev.filter((k) => k !== x.key)))
                          }
                        />{" "}
                        Использовать серверное значение
                      </label>
                    ) : (
                      <small>На сервере поле не менялось</small>
                    )}
                  </div>
                ))}
                <Button
                  onClick={() => {
                    set({
                      base: r.details,
                      data: mergeDetails(draft.base, draft.data, r.details, choices),
                      revision: r.revision,
                    });
                    showReview(false);
                    choose([]);
                    setStatus("");
                  }}
                >
                  Применить выбранные значения
                </Button>
              </div>
            )}
          </>
        )}
        <Button disabled={!draft || core.busy || saving || conflict} onClick={() => void saveDraft(true)}>
          {d.owner !== r.details.owner ? "Передать заявку" : "Сохранить параметры"}
        </Button>
        {draft && (
          <LinkButton
            onClick={() => {
              if (!saving && confirm("Отменить несохранённые изменения?")) {
                set(null);
                explain("");
                setStatus("");
                showReview(false);
                choose([]);
              }
            }}
          >
            Отменить правки
          </LinkButton>
        )}
      </div>
    </>
  );
}
