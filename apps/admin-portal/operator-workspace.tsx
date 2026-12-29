"use client";
import { useEffect } from "react";
import { command, useCore } from "../../packages/api-client";
import { getCRM } from "../../packages/contracts/crm-view";
import { scopeLabels } from "../../packages/contracts/operator-access";
import { lineStatus } from "../../packages/contracts/operator-routing";
import { Button, Card, Empty, Shell, type NavGroup } from "../../packages/ui";
import { NotificationCenter } from "../../packages/ui/notification-center";
import { useSection } from "../../packages/ui/use-section";
import { LineHistory, LineSelect } from "./crm/operator-line";

import { OperatorOrders } from "./operator-orders";
import { ScopedSection } from "./operator-sections";
export { OperatorOrders } from "./operator-orders";
const sections = [
  { id: "deals", label: "Заявки", icon: "ClipboardList" },
  { id: "documents", label: "Документы", icon: "FileText" },
  { id: "finance", label: "Финансы", icon: "Wallet" },
  { id: "clients", label: "Клиенты", icon: "Users" },
  { id: "devices", label: "Устройства", icon: "Monitor" },
  { id: "service", label: "Сервис", icon: "Headphones" },
  { id: "tasks", label: "Задачи", icon: "ClipboardList" },
  { id: "reports", label: "Отчёты", icon: "Activity" },
] as const;
const operatorPages: Record<string, string> = {
  ...Object.fromEntries(sections.map((s) => [s.id, s.label])),
  profile: "Моя линия",
  notifications: "Уведомления",
};
export default function OperatorWorkspace() {
  const core = useCore("admin"),
    { data, busy, sync, error } = core;
  const operator = data?.operator,
    crm = data ? getCRM(data) : null;
  const [route, setPage] = useSection(operatorPages, true);
  const [page, selectedId] = route.split("/");
  const visible = sections.filter((s) => operator?.rights.includes(s.label));
  const current = visible.find((s) => s.id === page) ?? visible[0];
  const activePage = page === "profile" || page === "notifications" ? page : (current?.id ?? "profile");
  const orderId = page === activePage ? selectedId : undefined;
  const online =
    !!operator &&
    !!crm &&
    lineStatus(crm, operator.employeeId) === "online" &&
    operator.access.actions.includes("queue");
  const employeeId = operator?.employeeId;
  useEffect(() => {
    if (!employeeId || busy || error) return;
    const timer = setInterval(() => {
      if (!document.hidden) void sync();
    }, 10000);
    return () => clearInterval(timer);
  }, [employeeId, busy, error, sync]);
  useEffect(() => {
    if (!online || busy || error) return;
    const timer = setInterval(() => {
      if (!document.hidden)
        void command({ type: "dispatchQueue" }, "admin")
          .then(() => sync())
          .catch(() => sync());
    }, 30000);
    return () => clearInterval(timer);
  }, [online, busy, error, sync]);
  const alerts = crm?.alerts ?? [];
  const nav: NavGroup[] = [
    {
      label: "Рабочее место",
      items: [
        ...visible.map((s) => ({ id: s.id, label: s.label, icon: s.icon })),
        { id: "profile", label: "Моя линия", icon: "Users" },
        { id: "notifications", label: "Уведомления", icon: "FileText" },
      ],
    },
  ];
  return (
    <div className={"admin-crm" + (crm?.config.theme ? " crm-dark" : "")}>
      <Shell
        active="/admin"
        core={core}
        identity={operator?.name || "Оператор"}
        page={activePage}
        onPage={setPage}
        title={operatorPages[activePage] ?? "Рабочее место оператора"}
        subtitle=""
        compactHeader
        nav={nav}
        notificationPage="notifications"
        notificationCount={
          data?.notificationCenter?.filter((n) => !n.read).length ?? alerts.filter((a) => !a.read).length
        }
        actions={
          operator && crm && activePage !== "profile" ? (
            <LineSelect
              core={core}
              crm={crm}
              employeeId={operator.employeeId}
              canOnline={operator.access.actions.includes("queue")}
            />
          ) : null
        }
      >
        {operator && crm && (
          <>
            {activePage === "profile" ? (
              <>
                <Card title={operator.name}>
                  <p>
                    {operator.role} · {scopeLabels[operator.access.scope]}
                  </p>
                  {operator.queue && (
                    <div className="row wrap">
                      <span>
                        Активных заявок:{" "}
                        <b>
                          {operator.queue.active} / {operator.queue.limit || "∞"}
                        </b>
                      </span>
                      <span>
                        Назначено сегодня: <b>{operator.queue.assignedToday}</b>
                      </span>
                    </div>
                  )}
                  <LineSelect
                    core={core}
                    crm={crm}
                    employeeId={operator.employeeId}
                    canOnline={operator.access.actions.includes("queue")}
                  />
                  <form action="/api/auth/logout" method="post">
                    <input type="hidden" name="role" value="admin" />
                    <Button type="submit" variant="secondary">
                      Выйти
                    </Button>
                  </form>
                </Card>
                <LineHistory crm={crm} employeeId={operator.employeeId} />
              </>
            ) : activePage === "notifications" ? (
              data?.notificationCenter ? (
                <NotificationCenter
                  core={core}
                  role="operator"
                  orderHref={(n) => {
                    if (!n.orderId || !data.orders.some((o) => o.id === n.orderId)) return;
                    const target =
                      n.category === "Документы" && operator.rights.includes("Документы")
                        ? "documents"
                        : ["Финансы", "Сроки"].includes(n.category) && operator.rights.includes("Финансы")
                          ? "finance"
                          : operator.rights.includes("Заявки")
                            ? "deals"
                            : undefined;
                    return target ? "#" + target + "/" + n.orderId : undefined;
                  }}
                />
              ) : (
                <Card title="Уведомления">
                  {alerts.length ? (
                    alerts.map((a) => (
                      <div key={a.id} className="list-item row between">
                        <span>
                          {a.order} · {a.body}
                        </span>
                        {!a.read && (
                          <Button variant="secondary" onClick={() => void core.mutate({ type: "readCRM", id: a.id })}>
                            Прочитано
                          </Button>
                        )}
                      </div>
                    ))
                  ) : (
                    <Empty text="Нет уведомлений" />
                  )}
                </Card>
              )
            ) : current && (["Заявки", "Документы", "Финансы"] as string[]).includes(current.label) ? (
              <OperatorOrders
                key={activePage}
                section={current.label as "Заявки" | "Документы" | "Финансы"}
                core={core}
                selectedId={orderId ?? ""}
                onSelect={(id) => setPage(activePage + (id ? "/" + id : ""))}
              />
            ) : current ? (
              <ScopedSection key={activePage} section={current.label} core={core} />
            ) : null}
          </>
        )}
      </Shell>
    </div>
  );
}
