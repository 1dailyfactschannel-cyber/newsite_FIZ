import { connect, type ConfirmChannel } from "amqplib";

export const jobsQueue = "poscore.jobs.v1";
export const retryQueue = "poscore.jobs.retry.v1";
export const deadQueue = "poscore.jobs.dead.v1";
export type Job = { type: "prune-expired-sessions"; attempt: number };
export function parseJob(value: unknown): Job | null {
  if (!value || typeof value !== "object" || !("type" in value) || !("attempt" in value)) return null;
  if (value.type !== "prune-expired-sessions" || typeof value.attempt !== "number" || !Number.isInteger(value.attempt) || value.attempt < 0 || value.attempt > 3) return null;
  return {type: value.type, attempt: value.attempt};
}
export async function connectJobs() {
  const { RABBITMQ_USER, RABBITMQ_PASSWORD } = process.env;
  if (!RABBITMQ_USER || !RABBITMQ_PASSWORD) throw new Error("RabbitMQ credentials required");
  const connection = await connect(`amqp://${encodeURIComponent(RABBITMQ_USER)}:${encodeURIComponent(RABBITMQ_PASSWORD)}@rabbitmq:5672/poscore?heartbeat=30`);
  connection.on("error", () => console.error("RabbitMQ connection error"));
  const channel = await connection.createConfirmChannel();
  channel.on("error", () => console.error("RabbitMQ channel error"));
  await channel.assertQueue(deadQueue, {durable: true});
  await channel.assertQueue(jobsQueue, {durable: true, deadLetterExchange: "", deadLetterRoutingKey: deadQueue});
  await channel.assertQueue(retryQueue, {durable: true, messageTtl: 60_000, deadLetterExchange: "", deadLetterRoutingKey: jobsQueue});
  return {connection, channel};
}
export async function publishJob(channel: ConfirmChannel, queue: string, job: Job) {
  channel.sendToQueue(queue, Buffer.from(JSON.stringify(job)), {persistent: true, contentType: "application/json"});
  await channel.waitForConfirms();
}
