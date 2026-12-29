import type { Snapshot } from "../../../packages/contracts";
import { dispatchQueue } from "../domain/operator-queue";

export type QueueTickStore = {
  read(): Promise<{ version: number; data: Snapshot }>;
  compareAndSave(version: number, data: Snapshot): Promise<boolean>;
};

const MAX_ATTEMPTS = 4;

/**
 * Unattended server job, with no user impersonation or client-supplied data.
 * Recompute from the latest persisted snapshot on CAS conflict: previous
 * eligibility, limits and round-robin cursor may no longer be valid.
 */
export async function runQueueTick(store: QueueTickStore, clock: () => number = Date.now) {
  for (let attempts = 1; attempts <= MAX_ATTEMPTS; attempts++) {
    const { version, data } = await store.read();
    const at = clock();
    const assigned = dispatchQueue(data, at);
    if (!assigned) return { assigned: 0, attempts };
    data.audit.unshift({
      id: crypto.randomUUID(),
      entity: "Очередь",
      action: "Автораспределение · " + assigned,
      created: new Date(at).toISOString(),
      actorId: "system:operator-queue",
      actorRole: "system",
    });
    if (await store.compareAndSave(version, data)) return { assigned, attempts };
  }
  // Errors are visible to the hosting scheduler, rather than silently dropping work.
  throw new Error("Queue tick could not commit after concurrent workspace updates");
}
