import { env } from "cloudflare:workers";
import { eq, sql } from "drizzle-orm";
import { getDb } from "../../../db";
import { media } from "../../../db/schema";

export async function storeMedia(bytes: Uint8Array, mime: string, owner: string, purpose: "private" | "publication") {
  if (!env.BUCKET) throw new Error("Хранилище файлов не настроено");
  const id = crypto.randomUUID(),
    objectKey = "dev/" + purpose + "/" + id;
  const db = getDb();
  // A single atomic statement reserves a slot before any R2 write.
  const reserved = await db.run(sql`INSERT INTO ${media} (id, owner, mime, object_key)
    SELECT ${id}, ${owner}, ${mime}, ${objectKey}
    WHERE (SELECT count(*) FROM ${media} WHERE owner = ${owner}) < 100
    AND (SELECT count(*) FROM ${media}) < 1000`);
  if (!reserved.meta.changes) throw new Error("Исчерпана квота файлов");
  try {
    await env.BUCKET.put(objectKey, bytes, { httpMetadata: { contentType: mime } });
  } catch (error) {
    await db.delete(media).where(eq(media.id, id));
    throw error;
  }
  return id;
}
export async function readMedia(objectKey: string) {
  return env.BUCKET?.get(objectKey);
}
