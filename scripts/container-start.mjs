import { spawn } from "node:child_process";
const mode = process.argv[2];
if (["migrate", "core-api", "worker"].includes(mode)) {
  const { DB_USER, DB_PASSWORD } = process.env;
  if (!DB_USER || !DB_PASSWORD) throw new Error("Missing database configuration");
  process.env.DATABASE_URL = `postgresql://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@postgres:5432/poscore`;
  delete process.env.DB_PASSWORD;
}
function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: "inherit" });
    const forward = signal => child.kill(signal);
    const onTerm = () => forward("SIGTERM");
    const onInt = () => forward("SIGINT");
    process.once("SIGTERM", onTerm);
    process.once("SIGINT", onInt);
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      process.off("SIGTERM", onTerm);
      process.off("SIGINT", onInt);
      if (code === 0) resolve();
      else reject(new Error(`Process exited: ${code ?? signal}`));
    });
  });
}
if (mode === "migrate") {
  await run(["dist/runtime/scripts/container-migrate.mjs"]);
  await run(["dist/runtime/scripts/bootstrap.mjs", "--if-empty"]);
} else if (mode === "worker" || mode === "scheduler") {
  await run(["dist/runtime/scripts/" + mode + ".mjs"]);
} else if (mode === "core-api") {
  await run(["dist/runtime/apps/core-api/start.mjs"]);
} else throw new Error("Unknown backend command");
