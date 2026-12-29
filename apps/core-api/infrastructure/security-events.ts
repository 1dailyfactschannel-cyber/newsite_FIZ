import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "../../../db";
import { metadata } from "../../../db/schema";

type Event =
  | "login.accepted"
  | "login.rejected"
  | "login.throttled"
  | "logout"
  | "password.changed"
  | "password.unlock.accepted"
  | "password.unlock.rejected"
  | "media.rejected";
export function securityEvent(event: Event) {
  // Structured hosting log: never include credentials, cookies, tokens, email, IP or request body.
  console.info("poscore.security", { event, at: new Date().toISOString() });
}

/** Fixed number of buckets limits D1 growth; Cloudflare supplies the IP at its edge. */
export async function allowLoginRequest(ip: string | null, now = Date.now()) {
  const bucket = createHash("sha256")
    .update(ip ?? "unidentified")
    .digest()[0];
  const id = "login-rate-v1:" + bucket;
  const window = Math.floor(now / 60000);
  const result = await getDb().run(sql`INSERT INTO ${metadata}(id, value)
    VALUES (${id}, json_object('window', ${window}, 'count', 1))
    ON CONFLICT(id) DO UPDATE SET value = json_object('window', ${window}, 'count',
      CASE WHEN json_extract(value, '$.window') = ${window} THEN json_extract(value, '$.count') + 1 ELSE 1 END)
    WHERE json_extract(value, '$.window') != ${window} OR json_extract(value, '$.count') < 60`);
  return !!result.meta.changes;
}
