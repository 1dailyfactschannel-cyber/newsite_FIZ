import { upload } from "../../../packages/api-client";
import { useState } from "react";
export function Attachment({ name, v, set }: { name: string; v: string; set: (v: string) => void }) {
  const [msg, report] = useState("");
  return (
    <div>
      {name}
      {v && v.startsWith("/api/media/") && (
        <a href={v + "?role=admin"} target="_blank" rel="noreferrer">
          {" "}
          · Открыть
        </a>
      )}
      <input
        type="file"
        aria-label={name}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            report("Загрузка…");
            set((await upload(file)).url);
            report("Загружено");
          } catch {
            report("Ошибка загрузки");
          }
        }}
      />
      {msg}
    </div>
  );
}
