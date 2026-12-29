import { connectJobs, jobsQueue, publishJob } from "../apps/core-api/infrastructure/jobs";
const {connection, channel} = await connectJobs();
let stopping = false;
let timer: ReturnType<typeof setTimeout>;
let wake: (()=>void) | undefined;
const stop = () => { stopping = true; clearTimeout(timer); wake?.(); };
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
connection.once("close", () => { if (!stopping) process.exit(1); });
channel.once("close", () => { if (!stopping) process.exit(1); });
try {
  while (!stopping) {
    await publishJob(channel, jobsQueue, {type:"prune-expired-sessions", attempt:0});
    console.log("Scheduled session maintenance");
    if (!stopping) await new Promise<void>(resolve => { wake = resolve; timer=setTimeout(resolve, 600_000); });
  }
} finally {
  await channel.close();
  await connection.close();
}
