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
  await run(["--import", "tsx", "scripts/container-migrate.ts"]);
  await run(["--import", "tsx", "scripts/bootstrap.ts", "--if-empty"]);
} else if (mode === "worker" || mode === "scheduler") {
  await run(["--import", "tsx", "scripts/" + mode + ".ts"]);
} else if (["website", "customer-portal", "admin-portal", "service-portal", "core-api"].includes(mode)) {
  process.env.APP_SURFACE = mode;
  await run(["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]);
} else throw new Error("Unknown container command");
