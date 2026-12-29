import type { Snapshot } from "../../packages/contracts";
import type { Config } from "../../packages/contracts/crm";
import type { Row } from "../../packages/contracts/crm-view";
import { tasks } from "../../packages/contracts/operations";
import type { NavGroup } from "../../packages/ui";
import { filters } from "./crm/board";
import { groups, pages } from "./crm/menu";

export function adminNavigation(d: Snapshot | null, rows: Row[]): NavGroup[] {
  return [
    {
      label: "Рабочее пространство",
      items: [{ id: "dashboard", label: "Главная", icon: "LayoutDashboard" }],
    },
    {
      label: "",
      items: [
        {
          id: "deals",
          label: "Заявки",
          icon: "ClipboardList",
          count: rows.filter((r) => r.belongs("new")).length,
        },
      ],
    },
    {
      label: "",
      items: [
        {
          id: "tasks",
          label: "Задачи",
          icon: "FileText",
          count: d ? tasks(d).filter((t) => !t.done && t.who === "me").length : 0,
        },
        { id: "clients", label: "Клиенты", icon: "Users" },
        { id: "devices", label: "Продукты", icon: "Package" },
        { id: "warehouse", label: "Склад", icon: "Store" },
        {
          id: "support",
          label: "Сервис",
          icon: "Headphones",
          count: d?.tickets.filter((t) => t.status === "Новая").length,
        },
        { id: "finance", label: "Финансы", icon: "Wallet" },
        { id: "reports", label: "Аналитика", icon: "Activity" },
        { id: "layout", label: "Управление", icon: "Settings" },
      ],
    },
  ];
}

export function DealFilters({
  c,
  currentFilter,
  rows,
  select,
}: {
  c: Config;
  currentFilter: string;
  rows: Row[];
  select: (id: string) => void;
}) {
  return (
    <div className="crm-filters">
      {filters(c)
        .filter((f) => f.pin)
        .map((f) => (
          <button
            className={currentFilter === f.id ? "chosen" : ""}
            key={f.id}
            onClick={() => {
              select(f.id);
            }}
          >
            <span style={{ color: f.color || undefined }}>{f.icon}</span>
            {f.name}
            {f.counter && <b>{rows.filter((r) => r.belongs(f.id)).length}</b>}
          </button>
        ))}
      <a href="#filters">Настроить фильтры</a>
    </div>
  );
}

export function AdminSecondary({
  group,
  page,
  navigate,
}: {
  group: (typeof groups)[number];
  page: string;
  navigate: (id: string) => void;
}) {
  return (
    <nav className="crm-secondary">
      {group.links.map((k) => (
        <div key={k}>
          {["staff", "news", "prefs"].includes(k) && (
            <small>{k === "staff" ? "Команда" : k === "news" ? "Клиентский сайт" : "Система"}</small>
          )}
          <button
            className={k === page ? "chosen" : ""}
            aria-current={k === page ? "page" : undefined}
            onClick={() => navigate(k)}
          >
            {pages[k]}
          </button>
        </div>
      ))}
    </nav>
  );
}
