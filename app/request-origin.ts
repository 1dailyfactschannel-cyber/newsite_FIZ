// Next may rewrite req.url to its internal hostname. For direct local HTTP,
// use the authority of the HTTP request. A deployed reverse proxy must set
// APP_ORIGIN to the exact public origin; forwarded headers are not trusted.
export function expectedOrigin(req: Request): string | null {
  try {
    const configured = process.env.APP_ORIGIN;
    const internal = new URL(req.url);
    const host = req.headers.get("host");
    if (!configured && (!host || /[\s/@\\?#]/u.test(host))) return null;
    const url = new URL(configured || internal.protocol + "//" + host);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return null;
    return url.origin;
  } catch {
    return null;
  }
}
export function sameOrigin(req: Request): boolean {
  const expected = expectedOrigin(req);
  return !!expected && req.headers.get("origin") === expected;
}
export function secureCookie(req: Request): boolean {
  return expectedOrigin(req)?.startsWith("https:") === true;
}
