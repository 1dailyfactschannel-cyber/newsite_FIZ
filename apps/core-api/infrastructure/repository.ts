import { ConflictError } from "../domain/conflict";
import { normalizeDocumentSets } from "../domain/document-sets";
import { and, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { workspaces } from "../../../db/schema";
import type { Snapshot } from "../../../packages/contracts";

import { newWorkspace } from "../domain/empty-workspace";
const key = "platform";
export async function readWorkspace() {
  const [row] = await getDb().select().from(workspaces).where(eq(workspaces.id, key)).limit(1);
  return row ? { version: row.version, data: normalizeDocumentSets(row.data) } : { version: 0, data: newWorkspace() };
}
export async function trySaveWorkspace(version: number, snapshot: Snapshot): Promise<boolean> {
  if (new TextEncoder().encode(JSON.stringify(snapshot)).length > 1_500_000)
    throw new Error("Достигнут лимит dev-стенда. Сократите объём записей.");
  const db = getDb();
  const result =
    version === 0
      ? await db.insert(workspaces).values({ id: key, version: 1, data: snapshot }).onConflictDoNothing().returning()
      : await db
          .update(workspaces)
          .set({ data: snapshot, version: version + 1 })
          .where(and(eq(workspaces.id, key), eq(workspaces.version, version)))
          .returning();
  return result.length === 1;
}

export async function saveWorkspace(version: number, snapshot: Snapshot) {
  if (!(await trySaveWorkspace(version, snapshot))) throw new ConflictError();
}
