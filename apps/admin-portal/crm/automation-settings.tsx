import { Trash2 } from "lucide-react";
import type { Core } from "../../../packages/api-client";
import { events, type CRM, type Config } from "../../../packages/contracts/crm";
import { builtins } from "../../../packages/contracts/crm-view";
import { Button } from "../../../packages/ui";
import { RoutingEditor } from "./operator-line";
import { Check, Editor, Input, choose, fields, id } from "./settings-fields";
import { RulePreview } from "./settings-preview";
export function AutomationSettings({
  page,
  c,
  patch,
  options,
  roles,
  core,
  crm,
}: {
  page: string;
  c: Config;
  patch: (p: Partial<Config>) => void;
  options: { id: string; name: string }[];
  roles: string[];
  core: Core;
  crm: CRM;
}) {
  return (
    <>
      {page === "filters" && (
        <>
          <h3>Показывать в меню заявок</h3>
          <div className="crm-grid">
            {Object.entries(builtins).map(([k, name]) => (
              <Check
                key={k}
                v={!c.hidden.includes(k)}
                name={name}
                set={(v) => patch({ hidden: choose(c.hidden, k, !v) })}
              />
            ))}
          </div>
          <h3>Сохранённые фильтры</h3>
          <Editor<Config["filters"][number]>
            rows={c.filters}
            update={(filters) => patch({ filters })}
            create={() => ({
              id: id(),
              name: "Новый фильтр",
              color: "#109980",
              icon: "",
              scope: "Личный",
              pin: true,
              counter: true,
              all: true,
              conditions: [{ field: "manager", op: "=", value: "@me" }],
            })}
            render={(x, set) => {
              const f = fields(x, set);
              return (
                <>
                  {f("name", "Название")}
                  {f("color", "Цвет", undefined, "color")}
                  {f("icon", "Значок")}
                  {f("scope", "Для кого", ["Все", "Личный", ...roles, ...c.departments])}
                  {f("pin", "Закрепить")}
                  {f("counter", "Счётчик")}
                  {f("all", "Все условия (И), иначе любое (ИЛИ)")}
                  <div className="wide stack">
                    {x.conditions.map((cond, i) => {
                      const g = fields(cond, (p) =>
                        set({
                          conditions: x.conditions.map((t) => (t === cond ? { ...t, ...p } : t)),
                        }),
                      );
                      return (
                        <div className="row wrap" key={i}>
                          {g("field", "Поле", options)}
                          {g("op", "Оператор", [
                            "=",
                            "≠",
                            "содержит",
                            ">",
                            "<",
                            "пусто",
                            "сегодня",
                            "вчера",
                            "за 7 дней",
                          ])}
                          {g("value", "Значение · @me для себя")}
                          <button
                            className="icon-btn"
                            title="Удалить условие"
                            onClick={() =>
                              set({
                                conditions: x.conditions.filter((t) => t !== cond),
                              })
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      );
                    })}
                    <Button
                      variant="secondary"
                      onClick={() =>
                        set({
                          conditions: [...x.conditions, { field: "stage", op: "=", value: "" }],
                        })
                      }
                    >
                      Добавить условие
                    </Button>
                  </div>
                </>
              );
            }}
          />
        </>
      )}
      {page === "rules" && (
        <>
          <p>
            События по времени проверяются при открытой админке. Продление срабатывает за семь дней. Укажите точное имя
            сотрудника, отдела, приоритета или текст поручения.
          </p>
          <RulePreview core={core} c={c} crm={crm} />
          <Editor<Config["rules"][number]>
            rows={c.rules}
            update={(rules) => patch({ rules })}
            create={() => ({
              id: id(),
              name: "Новое правило",
              event: "Новая заявка",
              field: "source",
              value: "",
              action: "Распределить по нагрузке",
              target: "Продажи",
              enabled: true,
            })}
            render={(x, set) => {
              const f = fields(x, set);
              return (
                <>
                  {f("name", "Название")}
                  {f("event", "Событие", events)}
                  {f("field", "Поле", options)}
                  {!x.conditions?.length && f("value", "Равно (пусто — любое)")}
                  {!!x.conditions?.length && (
                    <Check
                      name="Все условия (снято: любое)"
                      v={x.matchAll !== false}
                      set={(matchAll) => set({ matchAll })}
                    />
                  )}
                  {(x.conditions || []).map((cond, i) => (
                    <div key={i} className="crm-grid list-item">
                      <Input
                        name="Поле условия"
                        v={cond.field}
                        list={options}
                        set={(field) =>
                          set({ conditions: x.conditions?.map((t, j) => (i === j ? { ...t, field } : t)) })
                        }
                      />
                      <Input
                        name="Оператор"
                        v={cond.op}
                        list={["=", "≠", "содержит", "пусто"]}
                        set={(op) =>
                          set({
                            conditions: x.conditions?.map((t, j) => (i === j ? { ...t, op: op as typeof cond.op } : t)),
                          })
                        }
                      />
                      <Input
                        name="Значение"
                        v={cond.value}
                        set={(value) =>
                          set({ conditions: x.conditions?.map((t, j) => (i === j ? { ...t, value } : t)) })
                        }
                      />
                      <Button
                        variant="secondary"
                        onClick={() => set({ conditions: x.conditions?.filter((_, j) => i !== j) })}
                      >
                        Убрать условие
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="secondary"
                    onClick={() =>
                      set({
                        conditions: [...(x.conditions || []), { field: x.field, op: "=", value: x.value }],
                        matchAll: x.matchAll !== false,
                      })
                    }
                  >
                    + Условие
                  </Button>
                  {f("action", "Действие", [
                    "Назначить",
                    "Добавить задачу",
                    "Уведомить",
                    "Установить приоритет",
                    "Распределить по нагрузке",
                  ])}
                  {f(
                    "target",
                    "Получатель или текст",
                    x.action === "Назначить"
                      ? c.people.map((x) => x.name)
                      : x.action === "Распределить по нагрузке"
                        ? c.departments
                        : x.action === "Установить приоритет"
                          ? c.priorities.map((x) => x.name)
                          : undefined,
                  )}
                  {f("enabled", "Активно")}
                </>
              );
            }}
          />
        </>
      )}
      {page === "queue" && <RoutingEditor core={core} crm={crm} config={c} patch={patch} />}
    </>
  );
}
