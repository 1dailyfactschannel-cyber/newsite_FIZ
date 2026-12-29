import { useState } from "react";
import type { Core } from "../../../packages/api-client";
import { money } from "../../../packages/contracts";
import { getCRM, type Row } from "../../../packages/contracts/crm-view";
import {
  configuredSchedule,
  lineDate,
  lineDay,
  lineLabels,
  operatorState,
  routingLabels,
  scheduleLabel,
} from "../../../packages/contracts/operator-routing";
import { paymentLedgerTotals, paymentSource, paymentDirection } from "../../../packages/contracts/finance";
import { stockRows } from "../../../packages/contracts/inventory";
import { balances, ops } from "../../../packages/contracts/operations";
import { reportData, reportRange, type ReportTable } from "../../../packages/contracts/reporting";
import { Button, Card, Stat, Table } from "../../../packages/ui";
import { Input } from "../crm/settings";
import { downloadReport } from "./report-export";

const pct = (value: number | null) => (value === null ? "—" : value + "%");
const minutes = (value: number | null) =>
  value === null ? "—" : value < 60 ? value + " мин" : Math.floor(value / 60) + " ч " + (value % 60) + " мин";
const hours = (ms: number) => Math.round(ms / 360000) / 10;
const groupTable = (
  title: string,
  group: ReturnType<NonNullable<ReturnType<typeof reportData>>["group"]>,
): ReportTable => ({
  title,
  head: ["Группа", "Заявок", "Завершено", "Отменено", "Конверсия", "Сумма заявок, ₽"],
  values: group.map((g) => [g.name, g.orders, g.finished, g.lost, pct(g.conversion), g.amount]),
});

export function Reports({ rows, core, page, now }: { rows: Row[]; core: Core; page: string; now: number }) {
  const s = core.data!,
    crm = getCRM(s),
    timezone = crm.config.timezone;
  const today = lineDay(new Date(now).toISOString(), timezone);
  const [from, setFrom] = useState(today.slice(0, 7) + "-01"),
    [to, setTo] = useState(today);
  const [owner, setOwner] = useState("all"),
    [source, setSource] = useState("all");
  const period = { from, to },
    range = reportRange(period, timezone, now);
  const d = reportData(s, rows, period, now, owner, source);
  const business = page !== "reports-stock" && page !== "reports-service";
  const filters = (
    <div className="toolbar report-toolbar">
      <Input type="date" name="С" v={from} set={setFrom} />
      <Input type="date" name="По" v={to} set={setTo} />
      <Button
        variant="secondary"
        onClick={() => {
          setFrom(today);
          setTo(today);
        }}
      >
        Сегодня
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          setFrom(today.slice(0, 7) + "-01");
          setTo(today);
        }}
      >
        Этот месяц
      </Button>
      {business && (
        <>
          <label className="field">
            <span>Ответственный</span>
            <select value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="all">Все сотрудники</option>
              <option value="">Не назначен</option>
              {crm.config.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Источник заявки</span>
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="all">Все источники</option>
              {[...new Set(rows.map((r) => r.r.source))].map((src) => (
                <option key={src} value={src}>
                  {src || "Не указан"}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </div>
  );
  if (!d || !range)
    return (
      <div className="stack">
        {filters}
        <div className="notice" role="alert">
          Укажите корректный период: дата начала не позже даты окончания.
        </div>
      </div>
    );
  const funnel: ReportTable = {
    title: "Воронка",
    head: ["Этап", "Сейчас", "Дошли", "От предыдущего"],
    values: d.funnel.map((f) => [f.stage, f.current, f.reached, pct(f.conversion)]),
  };
  const daily: ReportTable = {
    title: "Динамика",
    head: [
      "Дата",
      "Новые заявки",
      "Поступления, ₽",
      "Возвраты, ₽",
      "Подписки, ₽",
      "Тестовые поступления, ₽",
      "Тестовые возвраты, ₽",
    ],
    values: d.daily.map((day) => [
      day.day,
      day.orders,
      day.received,
      day.refunds,
      day.subscriptions,
      day.demoReceived,
      day.demoRefunds,
    ]),
  };
  const financial: ReportTable = {
    title: "Движение средств",
    head: ["Показатель", "Сумма, ₽"],
    values: [
      ["Зарегистрированные поступления", d.money.received],
      ["Возвраты", d.money.refunds],
      ["Нетто поступления (без подписок)", Math.round((d.money.received - d.money.refunds) * 100) / 100],
      ["Подписки", d.money.subscriptions],
      ["Тестовые поступления", d.money.demoReceived],
      ["Тестовые возвраты", d.money.demoRefunds],
      ["Себестоимость отгрузок и комплектующих", d.cost],
      ["Восстановленная стоимость возвратов", d.returnCost],
      ["Текущий остаток к оплате активных заявок", d.debt],
    ],
  };
  const subscriptionEntries = d.entries.filter(
    (p) => paymentSource(s, p) === "subscription" && paymentDirection(p) === "receipt",
  );
  const orderPlans = new Map(s.orders.map((o) => [o.id, o.plan]));
  const subscriptions: ReportTable = {
    title: "Доход от подписок",
    head: ["Тариф", "Поступлений", "Сумма, ₽"],
    values: [...new Set(subscriptionEntries.map((p) => orderPlans.get(p.order) ?? "Не указан"))].map((plan) => {
      const part = subscriptionEntries.filter((p) => (orderPlans.get(p.order) ?? "Не указан") === plan);
      return [plan, part.length, paymentLedgerTotals(s, part).subscriptions];
    }),
  };
  const team: ReportTable = {
    title: "Эффективность сотрудников",
    head: [
      "Сотрудник",
      "Автоназначено",
      "Ср. ожидание, мин",
      "Заявки по текущему владельцу",
      "Завершено",
      "Конверсия",
      "Просрочено",
    ],
    values: d.people.map((p) => [
      p.name,
      p.assigned,
      p.avgWait ?? "—",
      p.cohort,
      p.completed,
      pct(p.conversion),
      p.late,
    ]),
  };
  const workload: ReportTable = {
    title: "Текущая нагрузка",
    head: ["Сотрудник", "Статус", "График", "Активные", "Лимит", "Готовность к приёму"],
    values: d.people.map((p) => [
      p.name,
      lineLabels[p.status],
      scheduleLabel(configuredSchedule(crm.config.people.find((e) => e.id === p.id)!)),
      p.active,
      p.limit || "Без лимита",
      p.readiness,
    ]),
  };
  const attendance: ReportTable = {
    title: "Время на линии",
    head: ["Сотрудник", "В сети, ч", "Перерыв, ч", "Не в сети, ч", "Нет данных, ч"],
    values: d.people.map((p) => [
      p.name,
      hours(p.durations.online),
      hours(p.durations.break),
      hours(p.durations.offline),
      hours(p.durations.unknown),
    ]),
  };
  const state = operatorState(crm);
  const history: ReportTable = {
    title: "История статусов",
    head: ["Сотрудник", "Статус", "Дата и время", "Кто изменил"],
    values: state.history
      .filter((e) => range.includes(e.at) && (owner === "all" || e.employeeId === owner))
      .map((e) => [e.employeeName, lineLabels[e.status], lineDate(e.at, timezone), e.actorEmail]),
  };
  const assignments: ReportTable = {
    title: "История распределения",
    head: ["Заявка", "Сотрудник", "Дата и время", "Режим", "От создания, мин"],
    values: d.assignments.map((e) => [
      e.orderId,
      e.employeeName,
      lineDate(e.at, timezone),
      e.mode ? routingLabels[e.mode] : "—",
      e.waitMinutes ?? "—",
    ]),
  };
  const service: ReportTable = {
    title: "Обращения",
    head: ["Статус", "Обращений", "Ремонтов"],
    values: [...new Set(s.tickets.filter((t) => range.includes(t.created)).map((t) => t.status))].map((status) => {
      const part = s.tickets.filter((t) => range.includes(t.created) && t.status === status);
      return [status, part.length, part.filter((t) => t.kind === "Ремонт").length];
    }),
  };
  const stock: ReportTable = {
    title: "Остатки",
    head: ["Склад", "Позиция", "Количество", "Стоимость, ₽"],
    values: balances(ops(s).movements.filter((m) => Date.parse(m.at) < range.end)).map((m) => [
      m.warehouse,
      m.sku,
      m.qty,
      m.value,
    ]),
  };
  const availability: ReportTable = {
    title: "Доступность сейчас",
    head: ["Склад", "Позиция", "В наличии", "Резерв", "Свободно", "Карантин"],
    values: stockRows(s).map((b) => [b.warehouse, b.sku, b.qty, b.reserved, b.available, b.quarantine]),
  };
  const devices: ReportTable = {
    title: "Устройства",
    head: ["Модель", "Количество"],
    values: [...new Set(s.devices.map((o) => o.model))].map((model) => [
      model,
      s.devices.filter((o) => o.model === model).length,
    ]),
  };
  const tables: ReportTable[] =
    page === "reports-team"
      ? [workload, team, attendance, assignments, history]
      : page === "reports-sales"
        ? [
            funnel,
            groupTable(
              "Источники",
              d.group((r) => r.r.source),
            ),
            groupTable(
              "Причины отказа",
              d.group((r) => r.r.loss || "", d.lost),
            ),
            daily,
          ]
        : page === "reports-products"
          ? [
              groupTable(
                "Продукты",
                d.group((r) => r.o.product),
              ),
              groupTable(
                "Тарифы",
                d.group((r) => r.o.plan),
              ),
              groupTable(
                "Банки",
                d.group((r) => r.cells.bank),
              ),
            ]
          : page === "reports-finance"
            ? [financial, subscriptions, daily]
            : page === "reports-service"
              ? [service]
              : page === "reports-stock"
                ? [stock, availability, devices]
                : [funnel, financial, daily];
  const overview = page === "reports" || page === "reports-sales";
  return (
    <div className="stack report-page">
      {filters}
      <div className="row wrap between">
        <small>
          Часовой пояс: {timezone}.{" "}
          {page === "reports-stock"
            ? "Остатки на конец периода; резервы, доступность и устройства на текущий момент."
            : page === "reports-service"
              ? "По дате создания обращения."
              : "Заявки — по дате создания; деньги — по дате операции."}
        </small>
        <div className="row wrap">
          <Button
            onClick={() =>
              downloadReport(
                [
                  {
                    title: "Параметры",
                    head: ["Параметр", "Значение"],
                    values: [
                      ["С", from],
                      ["По", to],
                      ["Часовой пояс", timezone],
                      [
                        "Ответственный",
                        owner === "all"
                          ? "Все"
                          : (crm.config.people.find((p) => p.id === owner)?.name ?? "Не назначен"),
                      ],
                      ["Источник", source === "all" ? "Все" : source],
                    ],
                  },
                  ...tables,
                ],
                from,
                to,
              )
            }
          >
            Excel · XML
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            Печать / PDF
          </Button>
        </div>
      </div>
      {overview && (
        <>
          <div className="stat-grid">
            <Stat
              icon="ClipboardList"
              label="Новые заявки"
              value={d.cohort.length}
              detail={d.active.length + " активных сейчас"}
            />
            <Stat
              icon="Activity"
              label="Конверсия"
              value={pct(d.conversion)}
              detail={d.won.length + " завершено · " + d.lost.length + " отменено"}
            />
            <Stat
              icon="History"
              label="Средний цикл"
              value={minutes(d.avgCycle)}
              detail="По известным датам завершения"
            />
            <Stat
              icon="Users"
              label="Без ответственного"
              value={d.unassigned}
              detail={d.late.length + " активных просрочено"}
            />
          </div>
          <Card title="Прохождение этапов">
            <div className="stack report-funnel">
              {d.funnel.map((f) => (
                <div key={f.stage} className="report-funnel-row">
                  <span>{f.stage}</span>
                  <div className="report-track">
                    <span style={{ width: (d.cohort.length ? (100 * f.reached) / d.cohort.length : 0) + "%" }} />
                  </div>
                  <b>{f.reached}</b>
                </div>
              ))}
            </div>
            <small>Когорта за период; достигнутые этапы оцениваются по максимальному известному статусу.</small>
          </Card>
        </>
      )}
      {(page === "reports" || page === "reports-finance") && (
        <div className="stat-grid">
          <Stat icon="Wallet" label="Поступления" value={money(d.money.received)} detail="Без тестов и подписок" />
          <Stat icon="Wallet" label="Возвраты" value={money(d.money.refunds)} detail="Без тестовых" />
          <Stat icon="FileText" label="Счета" value={d.invoiceCount} detail="Выставлено в периоде" />
          <Stat icon="Wallet" label="Остаток к оплате" value={money(d.debt)} detail="Активные заявки сейчас" />
        </div>
      )}
      {page === "reports-team" && (
        <>
          <div className="stat-grid">
            <Stat
              icon="Users"
              label="В сети сейчас"
              value={d.people.filter((p) => p.status === "online").length}
              detail={d.people.filter((p) => p.readiness === "Доступен").length + " доступны для очереди"}
            />
            <Stat icon="ClipboardList" label="Ожидают назначения" value={d.waiting} detail="Общая очередь сейчас" />
            <Stat
              icon="History"
              label="Самая долгая в очереди"
              value={minutes(d.oldestWait)}
              detail="Общая очередь сейчас"
            />
            <Stat
              icon="Activity"
              label="Автоназначения"
              value={d.assignments.length}
              detail="События за выбранный период"
            />
          </div>
          <small>
            Нагрузка и лимиты — текущие, без фильтра источника. Конверсия — по текущему ответственному; автоназначения —
            по журналу. Статусы на линии не являются табелем отработанных часов; нет данных до первого известного
            события.
          </small>
        </>
      )}
      {tables.map((t) => (
        <Card key={t.title} title={t.title}>
          <Table columns={t.head} rows={t.values} />
        </Card>
      ))}
      {page === "reports-finance" && (
        <small>
          Ручные и ранее зарегистрированные поступления не являются подтверждением банковской сверки. Тестовые операции
          выделены отдельно. Себестоимость отгрузок — не полная себестоимость и не прибыль. Остаток к оплате рассчитан
          на текущий момент, не ретроспективно.
        </small>
      )}
    </div>
  );
}
