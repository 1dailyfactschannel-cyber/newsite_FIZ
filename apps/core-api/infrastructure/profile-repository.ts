import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "../../../db";
import { accounts } from "../../../db/schema";
import type { ProfileStore } from "../application/account-profile";

export const profileRepository: ProfileStore = {
  async read(id) {
    // Read the original serialized value as well as the decoded profile for exact CAS.
    const [row] = await getDb()
      .select({
        profile: accounts.profile,
        revision: sql<string | null>`${accounts.profile}`,
      })
      .from(accounts)
      .where(eq(accounts.id, id));
    if (!row) throw new Error("Аккаунт не найден");
    return row;
  },
  async compareAndSave(id, revision, profile) {
    const unchanged = revision === null ? isNull(accounts.profile) : sql`${accounts.profile} = ${revision}`;
    const result = await getDb()
      .update(accounts)
      .set({ profile })
      .where(and(eq(accounts.id, id), unchanged))
      .returning({ id: accounts.id });
    return result.length === 1;
  },
};
