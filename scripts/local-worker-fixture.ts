/** Ephemeral Miniflare only, never connected to hosted data. */
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

export async function localWorker(name: string, bindings: Record<string, string> = {}) {
  const root = resolve("dist/server");
  const modules = (await readdir(root, { recursive: true }))
    .filter((f) => /\.m?js$/.test(f) && f !== "index.js")
    .map((f) => ({ type: "ESModule" as const, path: resolve(root, f) }));
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: [{ type: "ESModule", path: resolve(root, "index.js") }, ...modules],
      modulesRoot: root,
      compatibilityDate: "2026-05-15",
      compatibilityFlags: ["nodejs_compat"],
      bindings: { APP_ORIGIN: "http://localhost", ...bindings },
      d1Databases: { DB: name },
      r2Buckets: { BUCKET: name },
      unsafeTriggerHandlers: true,
      port: 0,
    }),
  );
  try {
    const db = await mf.getD1Database("DB");
    const migration = await readFile("drizzle/0002_condemned_klaw.sql", "utf8");
    for (const sql of migration
      .split("--> statement-breakpoint")
      .map((x) => x.trim())
      .filter(Boolean))
      await db.prepare(sql).run();
    return { mf, db };
  } catch (e) {
    await mf.dispose();
    throw e;
  }
}
