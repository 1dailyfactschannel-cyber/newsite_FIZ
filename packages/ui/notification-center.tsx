"use client";
import { useState } from "react";
import type { Core } from "../api-client";
import {
  notificationCategories,
  operatorNotificationCategories,
  type Notice,
  type NotificationCategory,
} from "../contracts/notifications";
import { Button, Card, Field, Empty } from "./index";

export function NotificationCenter({
  core,
  role,
  orderHref,
}: {
  core: Core;
  role: "admin" | "customer" | "operator";
  orderHref?: (notice: Notice) => string | undefined;
}) {
  const [category, setCategory] = useState("Все"),
    [unread, setUnread] = useState(false),
    [settings, setSettings] = useState(false);
  const data = core.data!,
    all = data.notificationCenter ?? [],
    muted = data.notificationMuted ?? [];
  const categories =
    role === "operator" ? operatorNotificationCategories(data.operator?.rights ?? []) : notificationCategories;
  const rows = all.filter((n) => (!unread || !n.read) && (category === "Все" || n.category === category));
  const activeUnread = all.filter((n) => !n.read).length;
  return (
    <Card>
      {settings && (
        <div className="stack notification-settings">
          <strong>Получать уведомления в кабинете</strong>
          {categories.map((c) => (
            <label className="row" key={c}>
              <input
                type="checkbox"
                checked={!muted.includes(c)}
                disabled={core.busy}
                onChange={(e) =>
                  void core.mutate({
                    type: "setNotificationCategories",
                    muted: e.target.checked ? muted.filter((x) => x !== c) : [...muted, c as NotificationCategory],
                  })
                }
              />
              {c}
            </label>
          ))}
          {!categories.length && <p className="muted">Нет доступных категорий.</p>}
          <small className="muted">Получатели определяются правами доступа. Email и SMS не подключены.</small>
        </div>
      )}
      <div className="toolbar wrap notification-toolbar">
        <Field label="Категория">
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {["Все", ...categories].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <label className="row">
          <input type="checkbox" checked={unread} onChange={(e) => setUnread(e.target.checked)} /> Только новые (
          {activeUnread})
        </label>
        <span className="grow" />
        <Button variant="secondary" onClick={() => setSettings(!settings)}>
          {settings ? "Закрыть настройки" : "Настройки"}
        </Button>
        <Button
          variant="secondary"
          disabled={core.busy || !rows.some((n) => !n.read)}
          onClick={() =>
            void core.mutate({ type: "readNotifications", ids: rows.filter((n) => !n.read).map((n) => n.id) })
          }
        >
          Прочитать показанные
        </Button>
      </div>
      {rows.length ? (
        rows.map((n) => {
          const href = orderHref?.(n) ?? (n.orderId && role === "admin" ? "#deals/" + n.orderId : undefined);
          return (
            <div key={n.id} className={"list-item row wrap between notification-row" + (!n.read ? " unread" : "")}>
              <div className="grow">
                <small className="muted">
                  {n.category} · {n.at.slice(0, 10)}
                  {!n.read ? " · Новое" : ""}
                </small>
                <p>
                  <strong>{n.title}</strong>
                </p>
                <span>{n.description}</span>
                {href && (
                  <p>
                    <a className="text-button" href={href}>
                      Открыть заявку
                    </a>
                  </p>
                )}
              </div>
              {!n.read && (
                <Button
                  variant="secondary"
                  disabled={core.busy}
                  onClick={() => void core.mutate({ type: "readNotifications", ids: [n.id] })}
                >
                  Прочитано
                </Button>
              )}
            </div>
          );
        })
      ) : (
        <Empty text={all.length ? "Нет уведомлений по выбранному фильтру" : "Нет уведомлений"} />
      )}
    </Card>
  );
}
