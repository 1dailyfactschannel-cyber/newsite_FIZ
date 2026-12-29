const limits: Record<string, number> = {
  "/api/media": 5 * 1024 * 1024 + 64 * 1024,
  "/api/core": 768 * 1024,
};
export async function boundedRequest(request: Request): Promise<Request | Response> {
  const path = new URL(request.url).pathname.replace(/\/$/, "");
  if (!path.startsWith("/api/") || !request.body) return request;
  const max = limits[path] ?? 8192;
  const length = request.headers.get("content-length");
  const tooLarge = () => new Response("Request too large", { status: 413 });
  if (length && (!/^\d+$/.test(length) || Number(length) > max)) return tooLarge();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        return tooLarge();
      }
      chunks.push(value);
    }
  } catch {
    return new Response("Invalid request", { status: 400 });
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Request(request, { body: bytes });
}
export function secureResponse(response: Response, request: Request) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "font-src 'self' data: https://cdn.jsdelivr.net",
      "img-src 'self' data: blob: https:",
      "connect-src 'self'" + (import.meta.env.DEV ? " ws: wss:" : ""),
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com",
    ].join("; "),
  );
  if (new URL(request.url).protocol === "https:") headers.set("Strict-Transport-Security", "max-age=31536000");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
