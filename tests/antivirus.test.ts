import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { scanUpload } from "../apps/core-api/infrastructure/antivirus";

test("ClamAV accepts only explicit clean responses", async () => {
  const priorHost = process.env.CLAMAV_HOST;
  const priorPort = process.env.CLAMAV_PORT;
  try {
    delete process.env.CLAMAV_HOST;
    assert.equal(await scanUpload(Buffer.from("test")), "unavailable");
    for (const [response, expected] of [
      ["stream: OK\0", "clean"],
      ["stream: Test FOUND\0", "infected"],
      ["stream: error ERROR\0", "unavailable"],
    ] as const) {
      const server = createServer(socket => {
        let request = Buffer.alloc(0);
        socket.on("data", chunk => {
          request = Buffer.concat([request, chunk]);
          if (request.length >= 21) {
            assert.equal(request.toString("utf8", 0, 10), "zINSTREAM\0");
            assert.equal(request.readUInt32BE(10), 3);
            assert.equal(request.toString("utf8", 14, 17), "abc");
            assert.equal(request.readUInt32BE(17), 0);
            socket.end(response);
          }
        });
      });
      await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
      try {
        const address = server.address();
        assert.ok(address && typeof address !== "string");
        process.env.CLAMAV_HOST = "127.0.0.1";
        process.env.CLAMAV_PORT = String(address.port);
        assert.equal(await scanUpload(Buffer.from("abc")), expected);
      } finally {
        await new Promise<void>(resolve => server.close(() => resolve()));
      }
    }
  } finally {
    if (priorHost === undefined) delete process.env.CLAMAV_HOST;
    else process.env.CLAMAV_HOST = priorHost;
    if (priorPort === undefined) delete process.env.CLAMAV_PORT;
    else process.env.CLAMAV_PORT = priorPort;
  }
});
