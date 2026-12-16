import { normalizeDocumentSets } from "../domain/document-sets";
import { and, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { workspaces } from "../../../db/schema";
import type { Snapshot } from "../../../packages/contracts";
import { seed } from "./seed";

export function newWorkspace(): Snapshot {
  return structuredClone(seed);
}

export async function readWorkspace(userId: string) {
  const [row] = await getDb().select().from(workspaces)
    .where(eq(workspaces.id, userId)).limit(1);
  return row
    ? { version: row.version, data: normalizeDocumentSets({ banks: structuredClone(seed.banks), bankTemplates: structuredClone(seed.bankTemplates), engineers: [], ...JSON.parse(row.data) } as Snapshot) }
    : { version: 0, data: newWorkspace() };
}

export async function saveWorkspace(userId: string, version: number, snapshot: Snapshot) {
  const data = JSON.stringify(snapshot);
  if (new TextEncoder().encode(data).length > 1_500_000)
    throw new Error("Достигнут лимит демостенда. Сократите объём материалов.");
  const db = getDb();
  const result = version === 0
    ? await db.insert(workspaces).values({ id: userId, version: 1, data }).onConflictDoNothing()
    : await db.update(workspaces).set({ data, version: version + 1 })
      .where(and(eq(workspaces.id, userId), eq(workspaces.version, version)));
  if (result.meta.changes !== 1)
    throw new Error("Данные изменились в другой вкладке. Обновите страницу.");
}
