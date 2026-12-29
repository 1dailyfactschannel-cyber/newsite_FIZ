import type { FastifyRequest, FastifyReply } from "fastify";
import { webRequest, sendWebResponse } from "./fastify-adapter";
type Handler = (request: Request) => Promise<Response>;
export async function execute(request: FastifyRequest, reply: FastifyReply, handler: Handler) {
  let input: Request;
  try { input=webRequest(request); } catch { reply.code(400).send({error:"Invalid request"}); return; }
  await sendWebResponse(reply, await handler(input));
}
