import { z } from "zod";

export const lineStatuses = ["online", "break", "offline"] as const;
export type LineStatus = (typeof lineStatuses)[number];
export const lineLabels: Record<LineStatus, string> = { online: "В сети", break: "Перерыв", offline: "Не в сети" };
export const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] as const;
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const workScheduleSchema = z.object({
  days: z
    .array(z.number().int().min(1).max(7))
    .max(7)
    .refine((a) => new Set(a).size === a.length),
  start: clock,
  end: clock,
});
export type WorkSchedule = z.infer<typeof workScheduleSchema>;
export const queueLimitSchema = z.number().int().min(0).max(10000);
export const routingModes = ["round_robin", "fixed", "priority_fill", "least_loaded"] as const;
export type RoutingMode = (typeof routingModes)[number];
export const routingLabels: Record<RoutingMode, string> = {
  round_robin: "Равномерно по очереди",
  fixed: "Только выбранному сотруднику",
  priority_fill: "Последовательно до лимита",
  least_loaded: "Наименее загруженному",
};
export const routingSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(routingModes),
  members: z
    .array(z.string().min(1).max(100))
    .max(100)
    .refine((a) => new Set(a).size === a.length),
  fixed: z.string().max(100),
  activeLimit: queueLimitSchema.optional(),
});
export type RoutingConfig = z.infer<typeof routingSchema>;
export const defaultRouting: RoutingConfig = { enabled: false, mode: "round_robin", members: [], fixed: "" };
export type LineEvent = {
  id: string;
  employeeId: string;
  employeeName: string;
  status: LineStatus;
  at: string;
  actorId: string;
  actorEmail: string;
};
export type QueueAssignment = {
  orderId: string;
  employeeId: string;
  employeeName: string;
  at: string;
  mode?: RoutingMode;
  waitMinutes?: number;
};
export type OperatorState = { history: LineEvent[]; assignments: QueueAssignment[]; lastAssigned?: string };
export const operatorCommands = [
  z.strictObject({
    type: z.literal("setLineStatus"),
    employeeId: z.string().min(1).max(100),
    status: z.enum(lineStatuses),
  }),
  z.strictObject({ type: z.literal("dispatchQueue") }),
] as const;
export type OperatorCommand = z.infer<(typeof operatorCommands)[number]>;
