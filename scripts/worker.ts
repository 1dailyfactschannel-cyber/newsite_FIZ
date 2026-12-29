import { lte } from "drizzle-orm";
import { getDb } from "../db";
import { sessions } from "../db/schema";
import { connectJobs, jobsQueue, retryQueue, parseJob, publishJob } from "../apps/core-api/infrastructure/jobs";

const {connection, channel} = await connectJobs();
let stopping = false;
let current: Promise<void> = Promise.resolve();
connection.once("close", () => { if (!stopping) process.exit(1); });
channel.once("close", () => { if (!stopping) process.exit(1); });
await channel.prefetch(1);
const consumer = await channel.consume(jobsQueue, message => {
  if (!message) { if (!stopping) process.exit(1); return; }
  current = (async () => {
    let candidate: unknown;
    try { candidate = JSON.parse(message.content.toString("utf8")); } catch { candidate = null; }
    const job = parseJob(candidate);
    if (!job) { channel.reject(message, false); return; }
    try {
      await getDb().delete(sessions).where(lte(sessions.expires, new Date()));
    } catch {
      if (job.attempt >= 3) { channel.reject(message, false); return; }
      // Confirm retry publication before acknowledging the original delivery.
      await publishJob(channel, retryQueue, {...job, attempt: job.attempt+1});
    }
    channel.ack(message);
  })().catch(() => { console.error("Worker delivery failed; restarting"); process.exit(1); });
});
async function stop() {
  if (stopping) return;
  stopping = true;
  await channel.cancel(consumer.consumerTag);
  await current;
  await channel.close();
  await connection.close();
  process.exit(0);
}
process.once("SIGTERM", () => { void stop().catch(()=>process.exit(1)); });
process.once("SIGINT", () => { void stop().catch(()=>process.exit(1)); });
console.log("Maintenance worker ready");
