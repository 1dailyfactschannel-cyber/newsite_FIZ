/** Only opaque hexadecimal session tokens are accepted by the identity layer. */
export function readCookie(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) {
      try { return decodeURIComponent(value.join("=")); } catch { return undefined; }
    }
  }
  return undefined;
}
export function setCookie(response: Response, name: string, value: string, secure: boolean, sameSite: "Lax" | "Strict") {
  response.headers.append("Set-Cookie", `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=28800${secure ? "; Secure" : ""}`);
}
export function clearCookie(response: Response, name: string, secure: boolean) {
  response.headers.append("Set-Cookie", `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`);
}
