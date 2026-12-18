import type { Item } from "../../../packages/contracts/crm";
import { tasks } from "../../../packages/contracts/operations";
import type { Snapshot } from "../../../packages/contracts";
import { now, nextMonth } from "./rules";
export function complete(s: Snapshot, list: Item[], item: Item) {
  if (item.done) throw new Error("Поручение уже закрыто");
  if (
    item.steps?.some((t) => !t.done) ||
    tasks(s).some((t) => t.parent === item.id && !t.done)
  )
    throw new Error("Сначала завершите чек-лист и подзадачи");
  item.done = true;
  item.started = false;
  item.stamp = crypto.randomUUID();
  if (item.repeat !== "Нет" && item.due) {
    const dt = item.repeat === "Ежемесячно" ? nextMonth(item.due) : new Date(item.due);
    if (item.repeat !== "Ежемесячно")
      dt.setUTCDate(dt.getUTCDate() + (item.repeat === "Ежедневно" ? 1 : 7));
    list.unshift({
      ...item,
      steps: item.steps?.map((t) => ({ ...t, done: false })),
      done: false,
      id: crypto.randomUUID(),
      due: dt.toISOString(),
      created: now(),
      stamp: crypto.randomUUID(),
    });
  }
}
