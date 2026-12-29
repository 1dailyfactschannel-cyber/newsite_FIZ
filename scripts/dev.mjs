import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";

// Optional local database used only in the isolated project workspace.
// Normal self-host development uses the caller's DATABASE_URL as before.
const localDb = resolve(process.cwd(), "../.dev-postgres");
const localEnv = resolve(localDb, "dev.env");
const starter = resolve(localDb, "start.sh");
if (!process.env.DATABASE_URL && existsSync(localEnv) && existsSync(starter)) {
  const started = spawnSync("bash", [starter], { stdio: "inherit" });
  if (started.status !== 0) process.exit(started.status ?? 1);
  process.loadEnvFile(localEnv);
}
const forwarded = process.argv.slice(2).filter(arg => arg !== "--strictPort").map(arg =>
  arg === "--host" ? "--hostname" : arg.startsWith("--host=") ? arg.replace("--host=", "--hostname=") : arg,
);
const next = spawn(process.execPath, [
  resolve("node_modules/next/dist/bin/next"), "dev", "--webpack", ...forwarded,
], { stdio: "inherit", env: process.env });
next.on("error", err => { console.error(err.message); process.exitCode = 1; });
next.on("exit", code => { process.exitCode = code ?? 1; });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => next.kill(signal));
