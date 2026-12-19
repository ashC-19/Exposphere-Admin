import { NextResponse, type NextRequest } from "next/server";

/** The backend's session cookie (4.1). Its presence only means a session may exist: pages still ask the backend. */
export const SESSION_COOKIE = "EXPOSPHERE_SESSION";

const PUBLIC_PATHS = new Set(["/sign-in"]);

/**
 * Route protection (TC-4.3-03): without a session cookie, every admin page redirects to sign-in with the page asked
 * for in ?next=. The backend still checks every request (X4-1); this only avoids flashing private page frames.
 * Note for Phase 7: the cookie is set by the API host, so admin and API must share the cookie's domain.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname) || request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }
  const signIn = new URL("/sign-in", request.url);
  if (pathname !== "/") signIn.searchParams.set("next", pathname + search);
  return NextResponse.redirect(signIn);
}

export const config = {
  // API and media calls forwarded to the backend (API_PROXY_TARGET, hosted demo) are checked there, not here.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|api/v1/|media/).*)"],
};
