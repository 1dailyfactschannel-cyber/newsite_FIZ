export const uid = () => crypto.randomUUID();
export const ref = (prefix: string) => prefix + "-" + uid().slice(0, 8).toUpperCase();

export function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((x) => x.id === id);
  if (!item) throw new Error("Запись не найдена. Обновите данные.");
  return item;
}

export type CommandResult = { entity: string; action: string } | { id: string };
