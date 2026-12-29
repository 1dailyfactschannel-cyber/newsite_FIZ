import { createConnection } from "node:net";

export type ScanResult = "clean" | "infected" | "unavailable";

/** Clamd INSTREAM protocol. Only an explicit OK permits storage. */
export function scanUpload(bytes: Buffer): Promise<ScanResult> {
  const host = process.env.CLAMAV_HOST;
  const port = Number(process.env.CLAMAV_PORT ?? 3310);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    return Promise.resolve("unavailable");
  }
  return new Promise(resolve => {
    const socket = createConnection({ host, port });
    let completed = false;
    let reply = Buffer.alloc(0);
    const finish = (result: ScanResult) => {
      if (completed) return;
      completed = true;
      clearTimeout(deadline);
      socket.destroy();
      resolve(result);
    };
    const deadline = setTimeout(() => finish("unavailable"), 30_000);
    socket.once("error", () => finish("unavailable"));
    socket.once("close", () => finish("unavailable"));
    socket.once("connect", () => {
      socket.write("zINSTREAM\0");
      for (let offset = 0; offset < bytes.length; offset += 64 * 1024) {
        const chunk = bytes.subarray(offset, offset + 64 * 1024);
        const length = Buffer.alloc(4);
        length.writeUInt32BE(chunk.length);
        socket.write(length);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on("data", chunk => {
      reply = Buffer.concat([reply, chunk]);
      if (reply.length > 4096) return finish("unavailable");
      const end = reply.indexOf(0);
      if (end < 0) return;
      const message = reply.subarray(0, end).toString("utf8");
      finish(message === "stream: OK" ? "clean" : message.endsWith(" FOUND") ? "infected" : "unavailable");
    });
  });
}
