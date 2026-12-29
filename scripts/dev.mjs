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
const children = [];
function launch(args, env = process.env) {
  const child = spawn(process.execPath,args,{stdio:"inherit",env});
  children.push(child);
  child.on("error", err => {console.error(err.message);stop(1);});
  child.on("exit", code => {if (!stopping) stop(code ?? 1);});
}
let stopping=false;
function stop(code) {
  if (stopping) return;
  stopping=true;
  process.exitCode=code;
  for (const child of children) child.kill("SIGTERM");
}
const portArg=forwarded.findIndex(x=>x==="--port"||x==="-p");
const port=portArg>=0?forwarded[portArg+1]:forwarded.find(x=>x.startsWith("--port="))?.split("=")[1]||process.env.PORT||"3000";
launch(["--import","tsx","apps/core-api/start.ts"],{...process.env,PORT:"3001",APP_ORIGIN:process.env.APP_ORIGIN||"http://localhost:"+port});
for (const [mode,port] of [["customer-portal","5173"],["admin-portal","5174"],["service-portal","5175"]]) {
  launch(["node_modules/vite/bin/vite.js","--config","configs/vite-portal.ts","--mode",mode,"--port",port,"--strictPort"]);
}
launch([resolve("node_modules/next/dist/bin/next"),"dev","--webpack",...forwarded],{...process.env,CORE_API_INTERNAL_URL:"http://127.0.0.1:3001"});
for (const signal of ["SIGINT","SIGTERM"]) process.on(signal,()=>stop(0));
