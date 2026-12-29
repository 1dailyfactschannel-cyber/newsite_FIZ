import { GripVertical } from "lucide-react";
import { stages } from "../../../packages/contracts";
import { cardLabels, fieldTypes, type Config } from "../../../packages/contracts/crm";
import { Check, Editor, choose, fields, id } from "./settings-fields";
export function PipelineSettings({
  page,
  c,
  patch,
  input,
  options,
  roles,
  labels,
}: {
  page: string;
  c: Config;
  patch: (p: Partial<Config>) => void;
  input: ReturnType<typeof fields<Config>>;
  options: { id: string; name: string }[];
  roles: string[];
  labels: Record<string, string>;
}) {
  return (
    <>
      {page === "board" && (
        <>
          <h3>Вид доски</h3>
          <div className="crm-grid">
            {input("background", "Фон", undefined, "color")}
            {input("font", "Шрифт карточки, 14–20 px")}
            {input("empty", "Показывать пустые столбцы")}
            {input("compact", "Компактные карточки")}
          </div>
          <h3>Поля карточки и таблицы</h3>
          <div className="row wrap">
            {options.map((x) => (
              <Check
                key={x.id}
                name={x.name}
                v={c.card.includes(x.id)}
                set={(on) => patch({ card: choose(c.card, x.id, on) })}
              />
            ))}
          </div>
          <div className="row wrap">
            {c.card.map((k, i) => (
              <button
                className="btn secondary"
                key={k}
                title="Переместить в начало"
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", k)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const key = e.dataTransfer.getData("text/plain");
                  if (c.card.includes(key)) {
                    const list = c.card.filter((x) => x !== key);
                    list.splice(i, 0, key);
                    patch({ card: list });
                  }
                }}
                onClick={() => patch({ card: [k, ...c.card.filter((x) => x !== k)] })}
              >
                <GripVertical size={14} />
                {labels[k]}
              </button>
            ))}
          </div>
          <h3>Столбцы</h3>
          <p className="muted">
            Дополнительные столбцы относятся к системному этапу. Лимит 0 снимает ограничение. Переходы также проверяет
            сервер.
          </p>
          <Editor
            rows={c.columns}
            update={(columns) => patch({ columns })}
            create={() => ({
              ...c.columns[0],
              id: id(),
              name: "Новый столбец",
              limit: 0,
              allowed: "",
              required: "",
            })}
            render={(x, set) => {
              const f = fields(x, set);
              return (
                <>
                  {f("name", "Название")}
                  {f("stage", "Системный этап", stages)}
                  {f("color", "Цвет", undefined, "color")}
                  {f("width", "Ширина, 230–520 px")}
                  {f("limit", "Лимит заявок")}
                  {f("hours", "Лимит часов")}
                  {f("paidOnly", "Только после оплаты")}
                  {f("allowed", "Разрешённые переходы", c.columns, undefined, "Пусто — по правилам этапа", true)}
                  {f("required", "Обязательные поля", c.fields, undefined, "", true)}
                  {f("role", "Роль для входа", roles)}
                </>
              );
            }}
          />
        </>
      )}
      {page === "serviceBoard" && (
        <Editor
          rows={c.service}
          locked
          update={(service) => patch({ service })}
          render={(x, set) => (
            <>
              {fields(x, set)("name", "Название")}
              {fields(x, set)("color", "Цвет", undefined, "color")}
            </>
          )}
        />
      )}
      {page === "layout" && (
        <>
          <h3>Блоки правой панели</h3>
          <Editor
            rows={c.blocks}
            protect={0}
            update={(blocks) => {
              if (["main", "finance", "extras"].every((k) => blocks.some((b) => b.id === k))) patch({ blocks });
            }}
            create={() => ({ id: id(), name: "Новый блок" })}
            render={(x, set) => fields(x, set)("name", "Название блока")}
          />
          <h3>Пользовательские поля</h3>
          <Editor<Config["fields"][number]>
            rows={c.fields}
            update={(fields) =>
              patch({
                fields,
                card: c.card.filter((k) => cardLabels[k] || fields.some((f) => f.id === k)),
              })
            }
            create={() => ({
              id: id(),
              name: "Новое поле",
              type: "Строка",
              options: "",
              initial: "",
              hint: "",
              required: false,
              readonly: false,
              visible: true,
              block: "extras",
              stage: "",
              role: "",
              condition: "",
            })}
            render={(x, set) => {
              const f = fields(x, set);
              return (
                <>
                  {f("name", "Название")}
                  {f("block", "Блок", c.blocks)}
                  {f("type", "Тип", fieldTypes)}
                  {f("hint", "Подсказка")}
                  {f("initial", "По умолчанию")}
                  {f(
                    "options",
                    x.type === "Вычисление" ? "Два ключа через запятую для умножения" : "Варианты через запятую",
                  )}
                  {f("stage", "Обязательно на этапе", c.columns)}
                  {f("role", "Видно роли", roles)}
                  {f("condition", "Условие видимости", undefined, "text", "ключ=значение · ключ этого поля " + x.id)}
                  {f("required", "Обязательное")}
                  {f("visible", "Отображать")}
                  {f("readonly", "Только чтение")}
                </>
              );
            }}
          />
        </>
      )}
      {page === "priorities" && (
        <>
          {input("defaultPriority", "Основной приоритет", c.priorities)}
          <Editor
            rows={c.priorities}
            update={(priorities) => patch({ priorities })}
            create={() => ({
              id: id(),
              name: "Новый приоритет",
              color: "#2877cb",
              hours: 24,
              response: 60,
              escalate: false,
            })}
            render={(x, set) => {
              const f = fields(x, set);
              return (
                <>
                  {f("name", "Название")}
                  {f("color", "Цвет", undefined, "color")}
                  {f("response", "Первая реакция, минут")}
                  {f("hours", "Выполнение, часов")}
                  {f("escalate", "Выделять просрочку для руководителя")}
                </>
              );
            }}
          />
        </>
      )}
    </>
  );
}
