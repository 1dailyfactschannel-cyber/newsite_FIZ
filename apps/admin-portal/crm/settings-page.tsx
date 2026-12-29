import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import { type Snapshot } from "../../../packages/contracts";
import { cardLabels, type CRM, type Config } from "../../../packages/contracts/crm";
import { activeOperatorLoads } from "../../../packages/contracts/operator-routing";
import { Button, Card } from "../../../packages/ui";
import { AutomationSettings } from "./automation-settings";
import { PeopleSettings } from "./people-settings";
import { PipelineSettings } from "./pipeline-settings";
import { RegistrySettings } from "./registry-settings";
import { fields } from "./settings-fields";
import { Preview } from "./settings-preview";
import { registers } from "./settings-registry";
export function Settings({ core, crm, page }: { core: Core; crm: CRM; page: string }) {
  const [c, set] = useState(crm.config),
    [version] = useState(crm.version),
    [preview, show] = useState(false);
  const patch = (p: Partial<Config>) => set({ ...c, ...p }),
    input = fields(c, patch);
  const labels = {
    ...cardLabels,
    ...Object.fromEntries(c.fields.map((f) => [f.id, f.name])),
  };
  const options = Object.entries(labels).map(([id, name]) => ({ id, name }));
  const roles = c.roles.map((x) => x.name),
    reg = registers[Number(page.slice(3))];
  const s = core.data as Snapshot;
  const loads = activeOperatorLoads(s, crm);
  return (
    <Card>
      <div className="stack">
        <PipelineSettings
          page={page}
          c={c}
          patch={patch}
          input={input}
          options={options}
          roles={roles}
          labels={labels}
        />

        <AutomationSettings page={page} c={c} patch={patch} options={options} roles={roles} core={core} crm={crm} />

        <PeopleSettings
          page={page}
          c={c}
          patch={patch}
          input={input}
          roles={roles}
          core={core}
          crm={crm}
          loads={loads}
        />

        {["personal", "prefs"].includes(page) && (
          <>
            {input("timezone", "Часовой пояс", Intl.supportedValuesOf("timeZone"))}
            {input("theme", "Тёмная тема")}
            <a href="#alerts" className="text-button">
              Настроить уведомления
            </a>
            <a href="#filters" className="text-button">
              Персональные фильтры
            </a>
            <a href="#board" className="text-button">
              Вид доски
            </a>
          </>
        )}
        <RegistrySettings page={page} c={c} patch={patch} reg={reg} />

        {preview && <Preview c={c} s={s} />}
        <div className="row wrap save-config">
          <Button
            disabled={core.busy || c === crm.config}
            onClick={() => void core.mutate({ type: "configureCRM", config: c, version })}
          >
            Сохранить настройки
          </Button>
          {["board", "layout", "priorities"].includes(page) && (
            <Button variant="secondary" onClick={() => show(!preview)}>
              {preview ? "Скрыть" : "Предпросмотр"}
            </Button>
          )}
          {crm.previous.length > 0 && (
            <Button variant="secondary" onClick={() => set(crm.previous[0])}>
              Загрузить предыдущую версию
            </Button>
          )}
          <span>Версия {version}</span>
        </div>
      </div>
    </Card>
  );
}
