import { normalizeDocumentSets } from "../domain/document-sets";
import { and, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { workspaces } from "../../../db/schema";
import type { Snapshot } from "../../../packages/contracts";

export function newWorkspace(): Snapshot {
  return { documentSets: [], banks: [], bankTemplates: [], engineers: [], orders: [],
    tickets: [], plans: [], articles: [], partners: [], devices: [], documents: [], audit: [], customers: [], pricing: {} };
}
const key = "platform";
export async function readWorkspace() {
  const [row] = await getDb().select().from(workspaces).where(eq(workspaces.id, key)).limit(1);
  return row ? { version: row.version, data: normalizeDocumentSets(row.data) } : { version: 0, data: newWorkspace() };
}
export async function saveWorkspace(version: number, snapshot: Snapshot) {
  const db = getDb();
  const result = version === 0
    ? await db.insert(workspaces).values({ id: key, version: 1, data: snapshot }).onConflictDoNothing().returning()
    : await db.update(workspaces).set({ data: snapshot, version: version + 1 }).where(and(eq(workspaces.id, key), eq(workspaces.version, version))).returning();
  if (result.length !== 1) throw new Error("Данные изменились. Обновите страницу.");
}
