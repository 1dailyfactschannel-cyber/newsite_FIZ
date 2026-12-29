import type { FastifyRequest, FastifyReply } from "fastify";

/** Preserve the raw request, including multipart boundaries and repeated cookies. */
export function webRequest(request: FastifyRequest): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (Array.isArray(value)) for (const item of value) headers.append(name,item);
    else if (value !== undefined) headers.set(name,value);
  }
  const configuredOrigin = process.env.APP_ORIGIN || "http://127.0.0.1:3000";
  const url = new URL(request.url, configuredOrigin);
  // A request target must remain on our own origin, including absolute-form requests.
  if (url.origin !== new URL(configuredOrigin).origin) throw new Error("Invalid request target");
  return new Request(url, {
    method: request.method, headers,
    body: Buffer.isBuffer(request.body) && !["GET","HEAD"].includes(request.method) ? new Uint8Array(request.body) : undefined,
  });
}
export async function sendWebResponse(reply: FastifyReply, response: Response) {
  reply.code(response.status);
  for (const [name,value] of response.headers) {
    if (name !== "set-cookie") reply.header(name,value);
  }
  const cookies = response.headers.getSetCookie();
  if (cookies.length) reply.header("set-cookie",cookies);
  if (!response.body) { reply.send(); return; }
  reply.send(Buffer.from(await response.arrayBuffer()));
}
