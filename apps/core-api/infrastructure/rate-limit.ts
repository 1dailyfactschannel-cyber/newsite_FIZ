import { createClient } from "redis";
import { createHash } from "node:crypto";

function makeClient() {
  const instance = createClient({
    url: "redis://redis:6379",
    password: process.env.REDIS_PASSWORD,
    socket: { connectTimeout: 2500, reconnectStrategy: false },
    disableOfflineQueue: true,
  });
  instance.on("error", () => console.error("Redis connection error"));
  return instance;
}
let connecting: Promise<ReturnType<typeof makeClient>> | undefined;
async function redis() {
  connecting ??= (async () => {
    const instance = makeClient();
    await instance.connect();
    return instance;
  })();
  const pending = connecting;
  try {
    const client = await pending;
    if (!client.isReady) throw new Error("Redis unavailable");
    return client;
  } catch (error) {
    if (connecting === pending) connecting = undefined;
    throw error;
  }
}

/** Fixed window is atomic; only trusted Nginx sets the client-IP header. */
export async function allowLogin(ip: string): Promise<boolean> {
  if (!process.env.REDIS_PASSWORD) {
    if (process.env.APP_SURFACE === "core-api") throw new Error("Redis not configured");
    return true; // Local development only; PostgreSQL account lock remains active.
  }
  const key = "login:" + createHash("sha256").update(ip).digest("hex");
  const count = await (await redis()).eval(
    "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",
    { keys: [key], arguments: [] },
  );
  return typeof count === "number" && count <= 20;
}
