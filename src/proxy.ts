import { NextRequest, NextResponse } from "next/server";
/**
 * Defense in depth. The service must also be network-isolated behind Traefik.
 * Traefik strips client-supplied Remote-* headers before Authelia sets them.
 */
export function proxy(request: NextRequest) {
  // The write-only endpoint authenticates its own bearer token.
  if (request.nextUrl.pathname === "/api/observations" && request.method === "POST") return NextResponse.next();
  const localBypass = process.env.NODE_ENV !== "production" && process.env.DEV_AUTH_BYPASS === "true";
  const login = request.headers.get("remote-user");
  const allowed = process.env.ALLOWED_USER;
  if (!localBypass && (!allowed || login !== allowed)) return new NextResponse("Unauthorized", { status: 401 });
  const pathname = request.nextUrl.pathname;
  if (pathname === "/") return NextResponse.redirect(new URL("/experiments", request.url));
  if (pathname === "/results") {
    const target = request.nextUrl.clone();
    target.pathname = "/data";
    return NextResponse.redirect(target);
  }
  if (pathname === "/history" || pathname.startsWith("/journal/")) {
    return NextResponse.redirect(new URL("/journal", request.url));
  }
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
