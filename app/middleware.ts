import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Gate: anyone without a session cookie is sent to /login. Page-level code does the real
// role checks; this just keeps unauthenticated users out of the app shell.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // /login is public; /api/health is the desktop launcher's readiness probe; /fonts and any
  // file with an extension are static assets.
  if (pathname.startsWith("/login") || pathname.startsWith("/api/health") || pathname.startsWith("/fonts") || pathname.includes(".")) {
    return NextResponse.next();
  }
  if (!req.cookies.get("euphoria_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
