import { operatorAccessSchema } from "./operator-access-schema";
import { workScheduleSchema, routingSchema, queueLimitSchema, type OperatorState } from "./operator-line";
import { z } from "zod";
import { stages, ticketStages } from "./index";
const label = z.string().trim().min(1).max(100),
  text = z.string().max(2000);
const key = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,60}$/)
  .refine((v) => !(v in Object.prototype));
const color = z.string().regex(/^#[0-9a-f]{6}$/i),
  count = z.number().int().min(0).max(100000);
const named = z.object({ id: key, name: label });
export const fieldTypes = [
  "Строка",
  "Текст",
  "Число",
  "Сумма",
  "Процент",
  "Дата",
  "Дата и время",
  "Список",
  "Множественный выбор",
  "Переключатель",
  "Флажок",
  "Сотрудник",
  "Сотрудники",
  "Отдел",
  "Телефон",
  "Email",
  "Ссылка",
  "Файл",
  "Теги",
  "Справочник",
  "Связь",
  "Вычисление",
] as const;
export const cardLabels: Record<string, string> = {
  customer: "Клиент",
  product: "Решение",
  amount: "Сумма",
  manager: "Ответственный",
  priority: "Приоритет",
  bank: "Банк",
  payment: "Оплата",
  city: "Город",
  tags: "Теги",
  due: "Срок",
  next: "Ближайшее действие",
  docs: "Документы",
  tasks: "Задачи",
  source: "Источник",
  stage: "Этап",
  created: "Дата создания",
  email: "Email",
  idle: "Часов без активности",
  age: "Часов на этапе",
  chat: "Сообщения",
};
export const events = [
  "Новая заявка",
  "Передача",
  "Оплата получена",
  "Запрошен счёт",
  "Документ на проверке",
  "Этап изменён",
  "Комментарий",
  "Задача",
  "Напоминание",
  "Сообщение клиента",
  "Упоминание",
  "Срок нарушен",
  "Продление подписки",
  "Банк одобрил",
  "Отгрузка",
  "Заявка завершена",
] as const;
const column = named.extend({
  stage: z.enum(stages),
  paidOnly: z.boolean(),
  color,
  width: z.number().min(230).max(520),
  limit: count,
  hours: count,
  allowed: text,
  required: text,
  role: text,
});
const field = named.extend({
  block: key,
  type: z.enum(fieldTypes),
  options: text,
  initial: text,
  hint: text,
  required: z.boolean(),
  stage: text,
  condition: text,
  visible: z.boolean(),
  readonly: z.boolean(),
  role: text,
});
const condition = z.object({
  field: key,
  op: z.enum(["=", "≠", "содержит", ">", "<", "пусто", "сегодня", "вчера", "за 7 дней"]),
  value: text,
});
const filter = named.extend({
  conditions: z.array(condition).max(20),
  all: z.boolean(),
  color,
  pin: z.boolean(),
  scope: text,
  icon: text,
  counter: z.boolean(),
});
const priority = named.extend({
  color,
  response: count,
  hours: count,
  escalate: z.boolean(),
});
const person = named.extend({
  department: text,
  role: label,
  schedule: text,
  workSchedule: workScheduleSchema.optional(),
  queueLimit: queueLimitSchema.optional(),
  active: z.boolean(),
});
const rule = named.extend({
  event: z.enum(events),
  conditions: z
    .array(z.object({ field: key, op: z.enum(["=", "≠", "содержит", "пусто"]), value: text }))
    .max(10)
    .optional(),
  matchAll: z.boolean().optional(),
  field: key,
  value: text,
  action: z.enum(["Назначить", "Добавить задачу", "Уведомить", "Установить приоритет", "Распределить по нагрузке"]),
  target: label,
  enabled: z.boolean(),
});
export const configSchema = z.object({
  columns: z.array(column).min(1).max(50),
  priorities: z.array(priority).min(1).max(30),
  defaultPriority: key,
  blocks: z.array(named).min(1).max(30),
  fields: z.array(field).max(100),
  filters: z.array(filter).max(60),
  rules: z.array(rule).max(50),
  people: z.array(person).min(1).max(100),
  routing: routingSchema.optional(),
  departments: z.array(label).max(50),
  roles: z.array(named.extend({ rights: z.array(label).max(30), access: operatorAccessSchema.optional() })).max(30),
  card: z.array(key).max(50),
  hidden: z.array(label).max(40),
  compact: z.boolean(),
  empty: z.boolean(),
  background: color,
  font: z.number().min(14).max(20),
  service: z.array(named.extend({ stage: z.enum(ticketStages), color })).max(20),
  name: label,
  phone: text,
  email: text,
  timezone: label,
  theme: z.boolean(),
  muted: z.array(label).max(30),
  photo: text,
  registry: z.array(named.extend({ group: label, notes: text })).max(250),
});
export type Config = z.infer<typeof configSchema>;
export type Column = Config["columns"][number];
export type Extra = Config["fields"][number];
export type Filter = Config["filters"][number];
export const recordSchema = z.object({
  owner: text,
  priority: text,
  due: text,
  watchers: text,
  tags: text,
  bankStatus: text,
  delivery: text,
  tracking: text,
  serial: text,
  phone: text,
  inn: text,
  values: z.record(key, text),
  archived: z.boolean(),
});
export type Details = z.infer<typeof recordSchema>;
const item = z.object({
  kind: z.enum(["Задача", "Напоминание", "Комментарий"]),
  body: text,
  who: text,
  due: text,
  repeat: z.enum(["Нет", "Ежедневно", "Еженедельно", "Ежемесячно"]),
});
export type Item = z.infer<typeof item> & {
  started?: boolean;
  changes?: { at: string; text: string }[];
  steps?: { name: string; done: boolean }[];
  parent?: string;
  author?: string;
  watch?: string[];
  stamp?: string;
  link?: string;
  id: string;
  done: boolean;
  created: string;
};
export type RecordData = {
  fired?: string[];
  visited?: number[];
  loss?: string;
  undo?: {
    stamp: string;
    rev: number;
    column: string;
    entered: string;
    version: number;
  };
  details: Details;
  items: Item[];
  column?: string;
  entered: string;
  updated: string;
  source: string;
  log: { at: string; text: string }[];
  revision: number;
};
export type CRM = {
  operators?: OperatorState;
  config: Config;
  previous: Config[];
  version: number;
  records: Record<string, RecordData>;
  alerts: {
    id: string;
    order: string;
    body: string;
    at: string;
    read: boolean;
  }[];
};
export const crmCommands = [
  z.object({
    type: z.literal("configureCRM"),
    config: configSchema,
    version: count,
  }),
  z.object({
    type: z.literal("editCRM"),
    id: key,
    revision: count,
    details: recordSchema,
    reason: text,
  }),
  z.object({
    type: z.literal("moveCRM"),
    id: key,
    column: key,
    reason: z.string().trim().max(250).optional(),
  }),
  z.object({
    type: z.literal("setBankStatus"),
    id: key,
    revision: count,
    bankStatus: z.enum(["Ожидание", "На проверке", "Одобрено", "Отклонено", "Подключено"]),
  }),
  z.object({ type: z.literal("addCRM"), id: key, item }),
  z.object({ type: z.literal("finishCRM"), id: key, itemId: key }),
  z.object({ type: z.literal("readCRM"), id: key }),
  z.object({
    type: z.literal("replyCRM"),
    id: key,
    body: z.string().trim().min(1).max(2000),
  }),
] as const;
export type CrmCommand = z.infer<(typeof crmCommands)[number]>;
const palette = ["#7356c8", "#2877cb", "#c28a24", "#cf6932", "#159b93", "#4179ac", "#528646", "#128360", "#9b5965"];
export function defaults(): Config {
  const priorities = ["Низкий", "Обычный", "Высокий", "Срочный", "VIP"].map((name, i) => ({
    name,
    id: "p" + i,
    color: ["#74818c", "#168869", "#d9840c", "#c23c49", "#7951c4"][i],
    response: [1440, 240, 60, 15, 10][i],
    hours: [120, 72, 24, 4, 8][i],
    escalate: i > 1,
  }));
  const columns: Column[] = stages.map((stage, i) => ({
    stage,
    paidOnly: false,
    id: "s" + i,
    name: i === 2 ? "Согласование заказа" : stage,
    color: palette[i],
    width: 282,
    hours: 0,
    limit: 0,
    required: "",
    allowed: "",
    role: "",
  }));
  columns.splice(
    4,
    0,
    ...["Заполнение документов", "Проверка документов", "Подключение банка"].map((name, i) => ({
      ...columns[3],
      paidOnly: true,
      name,
      id: "bank" + i,
      color: palette[i + 1],
    })),
  );
  return {
    columns,
    priorities,
    defaultPriority: "p1",
    blocks: [
      { id: "main", name: "Основные параметры" },
      { id: "finance", name: "Оплата и банк" },
      { id: "extras", name: "Дополнительно" },
    ],
    fields: [],
    filters: [],
    rules: [],
    departments: ["Продажи", "Сервис", "Склад"],
    roles: [
      {
        id: "admin",
        name: "Администратор",
        rights: ["Заявки", "Финансы", "Сервис", "Настройки"],
      },
      { id: "sales", name: "Менеджер", rights: ["Заявки"] },
    ],
    people: ["Администратор"].map((name, i) => ({
      id: i ? "u" + i : "me",
      name,
      department: "Продажи",
      role: i ? "Менеджер" : "Администратор",
      schedule: "",
      active: true,
    })),
    card: ["customer", "product", "amount", "priority", "manager", "payment", "next"],
    hidden: ["remind", "waiting", "unpaid", "idle", "watch", "won", "lost", "archive", "today"],
    compact: false,
    empty: true,
    background: "#edf3f1",
    font: 15,
    service: ticketStages.map((stage, i) => ({
      id: "t" + i,
      stage,
      name: stage,
      color: palette[i],
    })),
    name: "Администратор",
    phone: "",
    email: "",
    timezone: "Europe/Moscow",
    theme: false,
    muted: [],
    photo: "",
    registry: [],
  };
}
