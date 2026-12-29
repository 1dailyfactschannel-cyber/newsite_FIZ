import type { ReactNode } from "react";

/** An in-flow CRM record layout. The application shell owns navigation. */
export function RecordWorkspace({ children, settings }: { children: ReactNode; settings: ReactNode }) {
  return (
    <div className="record-workspace">
      <section className="record-content" aria-label="Сведения и история">
        {children}
      </section>
      <aside className="record-settings" aria-label="Параметры">
        <h2 className="record-settings-title">Параметры</h2>
        {settings}
      </aside>
    </div>
  );
}
