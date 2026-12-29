import { z } from "zod";
export const operatorRights = [
  "Заявки",
  "Документы",
  "Финансы",
  "Клиенты",
  "Устройства",
  "Сервис",
  "Задачи",
  "Отчёты",
] as const;
export type OperatorRight = (typeof operatorRights)[number];
export const actionLabels = {
  queue: "Принимать заявки из очереди",
  move: "Менять этап",
  comment: "Добавлять комментарии",
  sendDocuments: "Отправлять шаблоны",
  reviewDocuments: "Проверять документы",
  bankStatus: "Менять статус банка",
  invoice: "Выставлять счёт",
  finalDocument: "Выдавать итоговые документы",
  completeTask: "Завершать свои задачи",
  serviceReply: "Отвечать на обращения",
} as const;
export const actionKeys = [
  "queue",
  "move",
  "comment",
  "sendDocuments",
  "reviewDocuments",
  "bankStatus",
  "invoice",
  "finalDocument",
  "completeTask",
  "serviceReply",
] as const;
export type OperatorAction = (typeof actionKeys)[number];
export const actionSection: Record<OperatorAction, OperatorRight> = {
  queue: "Заявки",
  move: "Заявки",
  comment: "Заявки",
  sendDocuments: "Документы",
  reviewDocuments: "Документы",
  bankStatus: "Документы",
  invoice: "Финансы",
  finalDocument: "Документы",
  completeTask: "Задачи",
  serviceReply: "Сервис",
};
export const scopeLabels = {
  own: "Только свои заявки",
  department: "Заявки своего отдела",
  all: "Все заявки",
} as const;
export const operatorAccessSchema = z.strictObject({
  scope: z.enum(["own", "department", "all"]),
  sections: z.array(z.enum(operatorRights)).max(operatorRights.length),
  actions: z.array(z.enum(actionKeys)).max(actionKeys.length),
});
export type OperatorAccess = z.infer<typeof operatorAccessSchema>;
