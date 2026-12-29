import { events, type Config } from "../../../packages/contracts/crm";
import { Check, Editor, choose, fields, id } from "./settings-fields";
export function RegistrySettings({
  page,
  c,
  patch,
  reg,
}: {
  page: string;
  c: Config;
  patch: (p: Partial<Config>) => void;
  reg: string | undefined;
}) {
  return (
    <>
      {page === "alerts" && (
        <>
          <h3>Уведомления в CRM</h3>
          {events.map((k) => (
            <Check key={k} name={k} v={!c.muted.includes(k)} set={(v) => patch({ muted: choose(c.muted, k, !v) })} />
          ))}
          <small>Внешние каналы не подключены.</small>
        </>
      )}
      {reg && (
        <>
          <p>Внутренний справочник.</p>
          <Editor
            rows={c.registry.filter((x) => x.group === reg)}
            update={(list) =>
              patch({
                registry: [...c.registry.filter((x) => x.group !== reg), ...list],
              })
            }
            create={() => ({
              name: "Новая запись",
              id: id(),
              group: reg,
              notes: "",
            })}
            render={(x, set) => (
              <>
                {fields(x, set)("name", "Название")}
                {fields(x, set)("notes", "Описание", undefined, "textarea")}
              </>
            )}
          />
        </>
      )}
    </>
  );
}
