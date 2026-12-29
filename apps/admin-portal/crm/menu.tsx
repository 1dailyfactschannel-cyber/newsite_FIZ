import { LineSelect } from "./operator-line";
import { lineLabels, lineStatus } from "../../../packages/contracts/operator-routing";
import { tasks } from "../../../packages/contracts/operations";
import { useState } from "react";
import { Bell, Ellipsis, Search } from "lucide-react";
import type { Core } from "../../../packages/api-client";
import type { Config, CRM } from "../../../packages/contracts/crm";
import type { Row } from "../../../packages/contracts/crm-view";
import { Button, Card, LinkButton } from "../../../packages/ui";
import { sections, registers } from "./settings";
import { searchRow } from "./board";
export const pages: Record<string, string> = {
  dashboard: "Главная",
  tasks: "Задачи",
  warehouse: "Склад",
  finance: "Финансы",
  reports: "Обзор отчётов",
  "reports-sales": "Воронка продаж",
  "reports-team": "Сотрудники",
  "reports-products": "Продукты и банки",
  "reports-finance": "Финансы и подписки",
  "reports-service": "Сервис",
  "reports-stock": "Склад и устройства",
  deals: "Заявки",
  orders: "Заявки",
  clients: "Клиенты",
  devices: "Устройства",
  catalog: "Каталог и ПО",
  extras: "Дополнительные услуги",
  banks: "Банки и условия",
  plans: "Тарифы и подписки",
  documents: "Шаблоны банка",
  support: "Обращения",
  repairs: "Ремонт",
  partners: "Сервисные центры",
  engineers: "Инженеры",
  news: "Новости сайта",
  docs: "Документация",
  audit: "Журнал действий",
  inbox: "Уведомления",
  security: "Безопасность",
  ...sections,
  ...Object.fromEntries(registers.map((v, i) => ["reg" + i, v])),
};
export const groups = [
  {
    root: "reports",
    name: "Отчёты",
    links: [
      "reports",
      "reports-sales",
      "reports-team",
      "reports-products",
      "reports-finance",
      "reports-service",
      "reports-stock",
    ],
  },
  {
    root: "devices",
    name: "Продукты",
    links: ["devices", "catalog", "banks", "documents", "plans", "extras", "reg2", "reg0"],
  },
  {
    root: "support",
    name: "Сервис",
    links: ["support", "repairs", "partners", "reg3", "engineers", "reg4", "reg5", "reg6", "reg7"],
  },
  {
    root: "layout",
    name: "Управление",
    links: [
      "layout",
      "board",
      "priorities",
      "filters",
      "rules",
      "queue",
      "serviceBoard",
      "staff",
      "roles",
      "news",
      "docs",
      "reg8",
      "reg9",
      "prefs",
      "security",
      "audit",
    ],
  },
  {
    root: "profile",
    name: "Личный кабинет",
    links: ["profile", "personal", "alerts", "inbox"],
  },
];
export function Profile({ c, count, crm, core }: { c: Config; count: number; crm: CRM; core: Core }) {
  return (
    <div className="crm-foot">
      <a href="#inbox" aria-label={count ? "Уведомления: " + count + " непрочитанных" : "Уведомления"}>
        <Bell size={18} />
        <span>Уведомления</span>
        {count > 0 && <b>{count}</b>}
      </a>
      <details>
        <summary aria-label="Профиль и статус на линии">
          <span
            className="avatar"
            style={
              /^\/api\/media\/[a-f0-9-]+$/.test(c.photo)
                ? {
                    backgroundImage: "url(" + c.photo + ")",
                    backgroundSize: "cover",
                    color: "transparent",
                  }
                : {}
            }
          >
            {c.name.slice(0, 2).toUpperCase()}
          </span>
          <span className="grow">
            {c.name}
            <small>
              <span className={"line-dot " + lineStatus(crm, "me")} /> {lineLabels[lineStatus(crm, "me")]}
            </small>
          </span>
          <Ellipsis size={18} />
        </summary>
        <div onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}>
          <div className="profile-line-control" onClick={(e) => e.stopPropagation()}>
            <small>Статус на линии</small>
            <LineSelect core={core} crm={crm} employeeId="me" />
          </div>
          <a href="#profile">Мой профиль</a>
          <a href="#personal">Настройки</a>
          <a href="#alerts">Уведомления</a>
          <form method="post" action="/api/auth/logout">
            <input type="hidden" name="role" value="admin" />
            <button type="submit" className="crm-profile-logout">
              Выйти
            </button>
          </form>
        </div>
      </details>
    </div>
  );
}
export function SearchAll({ rows, core }: { rows: Row[]; core: Core }) {
  const [q, set] = useState("");
  const data = core.data!;
  const more = [
    ...tasks(data).map((t) => ["tasks/" + t.id, t.body]),
    ...data.customers.map((x) => ["clients/" + x.id, x.name + " · " + x.email]),
    ...data.devices.map((x) => ["devices/" + x.id, x.model + " · " + x.serial]),
    ...data.tickets.map((x) => ["support/" + x.id, x.id + " · " + x.subject]),
    ...Object.entries(pages),
  ].filter(([, label]) => label.toLowerCase().includes(q.trim().toLowerCase()));
  const found = rows.filter((r) => searchRow(r, q, core.data!));
  return (
    <div
      className="crm-search"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set("");
      }}
    >
      <Search size={16} />
      <input
        aria-label="Глобальный поиск"
        placeholder="Поиск по CRM"
        value={q}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") set("");
        }}
      />
      {q && (
        <div className="crm-search-results" aria-label="Результаты поиска">
          {!found.length && !more.length && (
            <p className="muted" role="status">
              Нет совпадений
            </p>
          )}
          {more.map(([k, label]) => (
            <a key={k} href={"#" + k} onClick={() => set("")}>
              {label}
            </a>
          ))}
          {found.map((r) => (
            <a key={r.o.id} onClick={() => set("")} href={"#deals/" + r.o.id}>
              {r.o.id} · {r.o.customer}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
export function notifications(crm: CRM, rows: Row[], time: number) {
  return [
    ...rows.flatMap((r) =>
      r.r.details.archived
        ? []
        : [
            ...(!crm.config.muted.includes("Напоминание")
              ? r.r.items
                  .filter((i) => i.kind !== "Комментарий" && !i.done && Date.parse(i.due) <= time)
                  .map((i) => ({
                    id: i.id,
                    order: r.o.id,
                    body: i.body,
                    at: i.due,
                    read: false,
                    live: true,
                  }))
              : []),
            ...(r.late && !crm.config.muted.includes("Срок нарушен")
              ? [
                  {
                    id: r.o.id,
                    order: r.o.id,
                    body: (r.priority.escalate ? "Руководителю · " : "") + "Нарушен срок · " + r.o.customer,
                    at: r.cells.due || r.r.entered,
                    read: false,
                    live: true,
                  },
                ]
              : []),
          ],
    ),
    ...crm.alerts.map((a) => ({ ...a, live: false })),
  ];
}
export function Inbox({ items, core }: { items: ReturnType<typeof notifications>; core: Core }) {
  return (
    <Card
      title="События и сроки"
      extra={
        <Button variant="secondary" onClick={() => void core.mutate({ type: "readCRM", id: "all" })}>
          Прочитать события
        </Button>
      }
    >
      {!items.length && "Новых событий нет"}
      {items.map((i) => (
        <div key={i.id} className="list-item row wrap">
          <a className="grow" href={"#deals/" + i.order}>
            <strong>
              {i.read ? "" : "● "}
              {i.order}
            </strong>{" "}
            · {i.body}
          </a>
          <small>{new Date(i.at).toLocaleString("ru-RU")}</small>
          {!i.live && !i.read && (
            <LinkButton onClick={() => void core.mutate({ type: "readCRM", id: i.id })}>Прочитано</LinkButton>
          )}
        </div>
      ))}
    </Card>
  );
}
