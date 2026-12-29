"use client";
import { Box, Check, RefreshCw } from "lucide-react";
import type { Core } from "../api-client";
export function Feedback({ core }: { core: Core }) {
  return (
    <>
      {core.error && (
        <div className="notice error" role="alert">
          {core.error}{" "}
          <button type="button" onClick={() => void core.refresh()}>
            Повторить
          </button>
          {core.data && core.dismissFeedback && (
            <button
              type="button"
              className="feedback-close"
              aria-label="Закрыть уведомление"
              onClick={core.dismissFeedback}
            >
              ×
            </button>
          )}
        </div>
      )}
      {core.notice && (
        <div className="notice success" role="status">
          <Check size={17} />
          {core.notice}
          {core.data && core.dismissFeedback && (
            <button
              type="button"
              className="feedback-close"
              aria-label="Закрыть уведомление"
              onClick={core.dismissFeedback}
            >
              ×
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function Loading() {
  return (
    <div className="empty">
      <RefreshCw className="spin" size={24} />
      <p>Загружаем данные…</p>
    </div>
  );
}

export function Empty({ text = "Нет данных" }: { text?: string }) {
  return (
    <div className="empty">
      <Box size={28} />
      <p>{text}</p>
    </div>
  );
}
