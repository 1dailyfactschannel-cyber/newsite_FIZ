import type { Config } from "../../../packages/contracts/crm";
import {
  actionLabels,
  actionSection,
  operatorRights,
  roleAccess,
  scopeLabels,
  type OperatorAccess,
  type OperatorAction,
  type OperatorRight,
} from "../../../packages/contracts/operator-access";
import { Field } from "../../../packages/ui";

export function RoleMatrix({
  role,
  onChange,
}: {
  role: Config["roles"][number];
  onChange: (access: OperatorAccess) => void;
}) {
  const access = roleAccess(role);
  const changeSection = (section: OperatorRight, on: boolean) => {
    const sections = on ? [...access.sections, section] : access.sections.filter((s) => s !== section);
    onChange({
      ...access,
      sections,
      actions: access.actions.filter(
        (a) => sections.includes(actionSection[a]) && (a !== "finalDocument" || sections.includes("Финансы")),
      ),
    });
  };
  const changeAction = (action: OperatorAction, on: boolean) =>
    onChange({ ...access, actions: on ? [...access.actions, action] : access.actions.filter((a) => a !== action) });
  return (
    <div className="stack" style={{ gridColumn: "1 / -1" }}>
      <Field label="Область доступа">
        <select
          value={access.scope}
          onChange={(e) => onChange({ ...access, scope: e.target.value as OperatorAccess["scope"] })}
        >
          {Object.entries(scopeLabels).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <div style={{ overflowX: "auto" }}>
        <table className="table">
          <thead>
            <tr>
              <th>Раздел</th>
              <th>Просмотр</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {operatorRights.map((section) => (
              <tr key={section}>
                <td>{section}</td>
                <td>
                  <input
                    aria-label={"Просмотр: " + section}
                    type="checkbox"
                    checked={access.sections.includes(section)}
                    onChange={(e) => changeSection(section, e.target.checked)}
                  />
                </td>
                <td>
                  <div className="stack">
                    {(Object.keys(actionLabels) as OperatorAction[])
                      .filter((a) => actionSection[a] === section)
                      .map((action) => (
                        <label key={action} className="check-row">
                          <input
                            type="checkbox"
                            checked={access.actions.includes(action)}
                            disabled={
                              !access.sections.includes(section) ||
                              (action === "finalDocument" && !access.sections.includes("Финансы"))
                            }
                            onChange={(e) => changeAction(action, e.target.checked)}
                          />
                          {actionLabels[action]}
                        </label>
                      ))}
                    {!Object.values(actionSection).includes(section) && <small>Только просмотр</small>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small>
        Выдача итогового документа требует доступа к документам и финансам. Подтверждение платежей, каталог, склад, сайт
        и настройки безопасности остаются у владельца.
      </small>
    </div>
  );
}
