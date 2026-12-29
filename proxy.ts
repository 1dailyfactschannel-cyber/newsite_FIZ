import { NextResponse, type NextRequest } from "next/server";
import { acceptsPath } from "@/packages/contracts/deployment";

export function proxy(request: NextRequest) {
  if (!acceptsPath(process.env.APP_SURFACE, request.nextUrl.pathname)) {
    return new NextResponse("Not found", { status: 404 });
  }
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
