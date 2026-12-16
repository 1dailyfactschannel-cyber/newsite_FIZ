import { chatGPTSignInPath } from "@/app/chatgpt-auth";
export function GET(req: Request) {
  const url = new URL(req.url);
  const path = chatGPTSignInPath(url.searchParams.get("next") || "/");
  return new Response(null, {status: 302, headers: { Location: path, "Cache-Control": "no-store" }});
}
