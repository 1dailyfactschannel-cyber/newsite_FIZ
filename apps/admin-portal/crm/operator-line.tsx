import { useState, useEffect } from "react";
import type { Core } from "../../../packages/api-client";
import type { Config, CRM } from "../../../packages/contracts/crm";
import {
  activeOperatorLoads,
  operatorLimit,
  configuredSchedule,
  defaultRouting,
  queueReadiness,
  nextOperator,
  queueMembers,
  routingModes,
  routingLabels,
  lineDay,
  waitMinutes,
  lineDate,
  lineEvent,
  lineLabels,
  lineStatus,
  lineStatuses,
  operatorState,
  pendingOrders,
  scheduleLabel,
  weekdays,
  type WorkSchedule,
} from "../../../packages/contracts/operator-routing";
import { ChevronUp, ChevronDown } from "lucide-react";
import { Button, Card, Table } from "../../../packages/ui";

export function LineSelect({
  core,
  crm,
  employeeId,
  canOnline = true,
}: {
  core: Core;
  crm: CRM;
  employeeId: string;
  canOnline?: boolean;
}) {
  const status = lineStatus(crm, employeeId);
  const employee = crm.config.people.find((p) => p.id === employeeId);
  return (
    <label className="operator-line-select">
      <span className={"line-dot " + status} />
      <select
        aria-label="Статус на линии"
        value={status}
        disabled={core.busy || !employee?.active}
        onChange={(e) => {
          const value = lineStatuses.find((s) => s === e.target.value);
          if (value) void core.mutate({ type: "setLineStatus", employeeId, status: value });
        }}
      >
        {lineStatuses.map((v) => (
          <option key={v} value={v} disabled={v === "online" && !canOnline}>
            {lineLabels[v]}
          </option>
        ))}
      </select>
    </label>
  );
}
export function WorkScheduleEditor({
  person,
  onChange,
}: {
  person: Config["people"][number];
  onChange: (schedule: WorkSchedule) => void;
}) {
  const value = configuredSchedule(person) ?? { days: [], start: "09:00", end: "18:00" };
  const update = (patch: Partial<WorkSchedule>) => onChange({ ...value, ...patch });
  return (
    <div className="stack operator-schedule">
      <strong>Рабочий график</strong>
      <div className="row wrap">
        {weekdays.map((day, i) => (
          <label className="operator-day" key={day}>
            <input
              type="checkbox"
              checked={value.days.includes(i + 1)}
              onChange={(e) =>
                update({ days: e.target.checked ? [...value.days, i + 1] : value.days.filter((d) => d !== i + 1) })
              }
            />
            {day}
          </label>
        ))}
      </div>
      <div className="row wrap">
        <label>
          Начало{" "}
          <input
            type="time"
            value={value.start}
            onChange={(e) => {
              if (e.target.value) update({ start: e.target.value });
            }}
          />
        </label>
        <label>
          Конец{" "}
          <input
            type="time"
            value={value.end}
            onChange={(e) => {
              if (e.target.value) update({ end: e.target.value });
            }}
          />
        </label>
      </div>
      <small className="muted">
        {scheduleLabel(value)}. Одинаковое время начала и конца — круглосуточная смена в выбранные дни.
      </small>
    </div>
  );
}
export function LineHistory({ crm, employeeId }: { crm: CRM; employeeId: string }) {
  const events = operatorState(crm).history.filter((e) => e.employeeId === employeeId);
  const last = lineEvent(crm, employeeId);
  return (
    <Card title="История статусов на линии">
      <p className="muted">
        Текущий статус: {lineLabels[lineStatus(crm, employeeId)]}
        {last ? " · с " + lineDate(last.at, crm.config.timezone) : ""}
      </p>
      <Table
        columns={["Дата и время", "Статус", "Кто изменил"]}
        rows={events.map((e) => [lineDate(e.at, crm.config.timezone), lineLabels[e.status], e.actorEmail])}
      />
    </Card>
  );
}
export function StaffLineProfiles({ core, crm }: { core: Core; crm: CRM }) {
  const [selected, select] = useState("me");
  const person = crm.config.people.find((p) => p.id === selected) ?? crm.config.people[0];
  return (
    <Card title="Профиль сотрудника · линия">
      <label className="field">
        <span>Сотрудник</span>
        <select value={person.id} onChange={(e) => select(e.target.value)}>
          {crm.config.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="row wrap">
        <strong>{person.name}</strong>
        <span>
          {person.department} · {person.role}
        </span>
        <LineSelect core={core} crm={crm} employeeId={person.id} />
      </div>
      <p className="small muted">
        {scheduleLabel(configuredSchedule(person))} · {crm.config.timezone}
      </p>
      <LineHistory crm={crm} employeeId={person.id} />
    </Card>
  );
}
export function RoutingEditor({
  core,
  crm,
  config,
  patch,
}: {
  core: Core;
  crm: CRM;
  config: Config;
  patch: (p: Partial<Config>) => void;
}) {
  const q = config.routing ?? defaultRouting;
  const [selected, select] = useState("me");
  const [time, tick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const people = config.people.filter((p) => p.active);
  const actual = crm.config.people;
  const change = (p: Partial<typeof q>) => patch({ routing: { ...q, ...p } });
  const waiting = pendingOrders(core.data!, crm);
  const employee = actual.find((p) => p.id === selected) ?? actual[0];
  const loads = activeOperatorLoads(core.data!, crm);
  const statusText = (id: string) => queueReadiness(crm, id, time, loads);
  const next = nextOperator(crm, time, loads);
  const today = lineDay(new Date(time).toISOString(), crm.config.timezone);
  const assignments = operatorState(crm).assignments;
  const ready = queueMembers(crm).filter((id) => statusText(id) === "Доступен").length;
  const moveMember = (index: number, offset: number) => {
    const members = [...q.members],
      target = index + offset;
    if (target < 0 || target >= members.length) return;
    [members[index], members[target]] = [members[target], members[index]];
    change({ members });
  };
  const setLimit = (id: string, raw: string) => {
    const value = raw === "" ? undefined : Number(raw);
    if (value !== undefined && (!Number.isInteger(value) || value < 0 || value > 10000)) return;
    patch({ people: config.people.map((p) => (p.id === id ? { ...p, queueLimit: value } : p)) });
  };
  const setSchedule = (id: string, schedule: WorkSchedule) =>
    patch({
      people: config.people.map((p) =>
        p.id === id ? { ...p, workSchedule: schedule, schedule: scheduleLabel(schedule) } : p,
      ),
    });
  return (
    <div className="stack">
      <div className="row between">
        <strong>Автораспределение заявок</strong>
        <label className="row">
          <input type="checkbox" checked={q.enabled} onChange={(e) => change({ enabled: e.target.checked })} />
          Включено
        </label>
      </div>
      <div className="crm-grid">
        <label className="field">
          <span>Режим очереди</span>
          <select
            value={q.mode}
            onChange={(e) => {
              const mode = routingModes.find((m) => m === e.target.value);
              if (mode) change({ mode });
            }}
          >
            {routingModes.map((mode) => (
              <option key={mode} value={mode}>
                {routingLabels[mode]}
              </option>
            ))}
          </select>
          <small>
            {q.mode === "priority_fill"
              ? "Первый доступный до лимита, затем следующий. Без лимита первый принимает все."
              : q.mode === "least_loaded"
                ? "Меньше активных заявок; при равенстве — порядок участников."
                : q.mode === "fixed"
                  ? "Без перенаправления на других операторов."
                  : "По одной заявке каждому доступному участнику."}
          </small>
        </label>
        <label className="field">
          <span>Общий лимит активных заявок на оператора</span>
          <input
            type="number"
            min={0}
            max={10000}
            step={1}
            value={q.activeLimit ?? 0}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isInteger(n) && n >= 0 && n <= 10000) change({ activeLimit: n });
            }}
          />
          <small>0 — без ограничения. Индивидуальный лимит можно задать ниже.</small>
        </label>
        {q.mode === "fixed" && (
          <label className="field">
            <span>Ответственный сотрудник</span>
            <select value={q.fixed} onChange={(e) => change({ fixed: e.target.value })}>
              <option value="">Не выбран</option>
              {people.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {q.mode !== "fixed" && (
        <div className="stack">
          <strong>Участники и порядок распределения</strong>
          {q.members.map((id, i) => (
            <div className="row wrap" key={id}>
              <label className="row grow">
                <input
                  type="checkbox"
                  checked
                  onChange={() => change({ members: q.members.filter((member) => member !== id) })}
                />
                {config.people.find((p) => p.id === id)?.name ?? id}
              </label>
              <small>№ {i + 1}</small>
              <button
                type="button"
                className="icon-btn"
                aria-label="Выше"
                disabled={i === 0}
                onClick={() => moveMember(i, -1)}
              >
                <ChevronUp size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Ниже"
                disabled={i === q.members.length - 1}
                onClick={() => moveMember(i, 1)}
              >
                <ChevronDown size={16} />
              </button>
            </div>
          ))}
          {people
            .filter((p) => !q.members.includes(p.id))
            .map((p) => (
              <label key={p.id} className="row">
                <input type="checkbox" checked={false} onChange={() => change({ members: [...q.members, p.id] })} />
                {p.name}
              </label>
            ))}
        </div>
      )}
      <p className="small muted">
        В очередь попадают новые заявки без ответственного. В сети + рабочий график + свободный лимит — получает заявки.
        Завершённые, отменённые и архивные заявки не учитываются; перерыв и не в сети — новые заявки не назначаются.
        Часовой пояс: {config.timezone}. Сохраните настройки, чтобы применить изменения.
      </p>
      <Card title={"Ожидают распределения · " + waiting.length}>
        <div className="row wrap between">
          <span>
            Доступно операторов: <b>{ready}</b>
          </span>
          <span>
            Следующий: <b>{actual.find((p) => p.id === next)?.name ?? "—"}</b>
          </span>
          <Button
            variant="secondary"
            disabled={core.busy || !waiting.length || !next}
            onClick={() => void core.mutate({ type: "dispatchQueue" })}
          >
            Распределить сейчас
          </Button>
        </div>
        <small>Мониторинг по сохранённым настройкам. Заявки без исполнителя остаются в начальном статусе.</small>
        <Table
          columns={["Заявка", "Клиент", "Создана", "Ждёт, мин"]}
          rows={waiting.map((o) => [
            <a key={o.id} href={"#deals/" + o.id}>
              {o.id}
            </a>,
            o.customer,
            lineDate(o.created, crm.config.timezone),
            waitMinutes(o.created, time),
          ])}
        />
      </Card>
      <Card title="Сотрудники на линии">
        <p className="small muted">
          Администратор управляет линией сотрудников. Операторы с персональными учётными записями меняют только
          собственный статус; журнал указывает автора изменения.
        </p>
        <Table
          columns={["Сотрудник", "Статус", "Активные / лимит", "Готовность", "Назначено сегодня", "Назначено всего"]}
          rows={actual.map((p) => [
            p.name,
            <LineSelect key={p.id} core={core} crm={crm} employeeId={p.id} />,
            (loads.get(p.id) ?? 0) + " / " + (operatorLimit(crm, p.id) || "∞"),
            statusText(p.id),
            assignments.filter((a) => a.employeeId === p.id && lineDay(a.at, crm.config.timezone) === today).length,
            assignments.filter((a) => a.employeeId === p.id).length,
          ])}
        />
      </Card>
      <Card title="Индивидуальный график и лимит">
        <label className="field">
          <span>Сотрудник</span>
          <select value={selected} onChange={(e) => select(e.target.value)}>
            {config.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {config.people.find((p) => p.id === selected) && (
          <label className="field">
            <span>Индивидуальный лимит активных заявок</span>
            <input
              type="number"
              min={0}
              max={10000}
              step={1}
              placeholder={"Общий: " + (q.activeLimit || "без ограничения")}
              value={config.people.find((p) => p.id === selected)?.queueLimit ?? ""}
              onChange={(e) => setLimit(selected, e.target.value)}
            />
            <small>Пустое поле — общий лимит, 0 — без ограничения.</small>
          </label>
        )}
        {config.people.find((p) => p.id === selected) && (
          <WorkScheduleEditor
            person={config.people.find((p) => p.id === selected)!}
            onChange={(s) => setSchedule(selected, s)}
          />
        )}
      </Card>
      {employee && <LineHistory crm={crm} employeeId={employee.id} />}
    </div>
  );
}
export function lineReportRows(crm: CRM, from: string, to: string, day: (at: string) => string) {
  const state = operatorState(crm);
  const inPeriod = (at: string) => {
    const d = day(at);
    return (!from || d >= from) && (!to || d <= to);
  };
  return {
    current: crm.config.people.map((p) => [
      p.name,
      lineLabels[lineStatus(crm, p.id)],
      lineEvent(crm, p.id) ? lineDate(lineEvent(crm, p.id)!.at, crm.config.timezone) : "—",
      scheduleLabel(configuredSchedule(p)),
      state.assignments.filter((a) => a.employeeId === p.id && inPeriod(a.at)).length,
    ]),
    history: state.history
      .filter((e) => inPeriod(e.at))
      .map((e) => [e.employeeName, lineLabels[e.status], lineDate(e.at, crm.config.timezone), e.actorEmail]),
    assignments: state.assignments
      .filter((e) => inPeriod(e.at))
      .map((e) => [
        e.orderId,
        e.employeeName,
        lineDate(e.at, crm.config.timezone),
        e.mode ? routingLabels[e.mode] : "—",
        e.waitMinutes ?? "—",
      ]),
  };
}
