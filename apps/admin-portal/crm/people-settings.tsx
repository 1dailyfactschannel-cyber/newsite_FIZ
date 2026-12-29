import type { Core } from "../../../packages/api-client";
import { type CRM, type Config } from "../../../packages/contracts/crm";
import { activeOperatorLoads, scheduleLabel } from "../../../packages/contracts/operator-routing";
import { Card } from "../../../packages/ui";
import { Attachment } from "./attachment";
import { OperatorAccounts } from "./operator-accounts";
import { LineHistory, LineSelect, StaffLineProfiles, WorkScheduleEditor } from "./operator-line";
import { RoleMatrix } from "./role-matrix";
import { Editor, Input, fields, id } from "./settings-fields";
import { StaffTransfer } from "./settings-preview";
export function PeopleSettings({
  page,
  c,
  patch,
  input,
  roles,
  core,
  crm,
  loads,
}: {
  page: string;
  c: Config;
  patch: (p: Partial<Config>) => void;
  input: ReturnType<typeof fields<Config>>;
  roles: string[];
  core: Core;
  crm: CRM;
  loads: ReturnType<typeof activeOperatorLoads>;
}) {
  return (
    <>
      {page === "staff" && (
        <>
          <StaffTransfer core={core} crm={crm} />
          <StaffLineProfiles core={core} crm={crm} />
          <OperatorAccounts people={crm.config.people} />
          <Card title="Нагрузка сотрудников">
            {c.people.map((p) => (
              <div className="list-item row wrap" key={p.id}>
                <strong>{p.name}</strong>
                <span>
                  {p.department} · {p.role}
                </span>
                <small>
                  {p.active ? "Активен" : "Отключён"} · {loads.get(p.id) ?? 0} активных заявок
                </small>
              </div>
            ))}
          </Card>
          <Input
            name="Отделы через запятую"
            v={c.departments.join(",")}
            set={(v) => patch({ departments: v.split(",") })}
          />
          <Editor<Config["people"][number]>
            rows={c.people}
            protect={1}
            update={(people) => patch({ people })}
            create={() => ({
              id: id(),
              name: "Новый сотрудник",
              department: c.departments[0],
              role: "Менеджер",
              schedule: "Пн–Пт 09:00–18:00",
              active: true,
            })}
            render={(x, set) => {
              const f = fields(x, set);
              return (
                <>
                  {x.id === "me" ? (
                    <p>Имя владельца меняется в профиле</p>
                  ) : (
                    <>
                      {f("name", "Имя")}
                      {f("role", "Роль", roles)}
                      {f("active", "Активен")}
                    </>
                  )}
                  {f("department", "Отдел", c.departments)}
                  <WorkScheduleEditor
                    person={x}
                    onChange={(workSchedule) => set({ workSchedule, schedule: scheduleLabel(workSchedule) })}
                  />
                </>
              );
            }}
          />
        </>
      )}
      {page === "roles" && (
        <>
          <p className="banner-note">
            Доступ проверяется сервером. Выберите область видимости, разделы и разрешённые действия для каждой роли.
            Владелец сохраняет полный доступ; эти настройки применяются к персональным аккаунтам сотрудников.
          </p>
          <Editor
            rows={c.roles}
            protect={1}
            update={(roles) => patch({ roles })}
            create={() => ({
              id: id(),
              name: "Новая роль",
              rights: [],
              access: { scope: "own" as const, sections: [], actions: [] },
            })}
            render={(x, set) => (
              <>
                {x.id !== "admin" && fields(x, set)("name", "Название")}
                <RoleMatrix role={x} onChange={(access) => set({ access })} />
              </>
            )}
          />
        </>
      )}
      {page === "profile" && (
        <>
          <div className="crm-grid">
            {input("name", "Имя")}
            {input("phone", "Телефон")}
            {input("email", "Email")}
            <Attachment name="Фото профиля" v={c.photo} set={(photo) => patch({ photo })} />
          </div>
          <Card title="Статус на линии">
            <LineSelect core={core} crm={crm} employeeId="me" />
          </Card>
          <LineHistory crm={crm} employeeId="me" />
        </>
      )}
    </>
  );
}
