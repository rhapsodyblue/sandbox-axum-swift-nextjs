import { NextResponse, type NextRequest } from "next/server";
import {
  clearTokenCookies,
  refreshTokens,
  writeTokenCookies,
} from "@/lib/auth/session";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  needsRefresh,
} from "@/lib/auth/tokens";

/**
 * Keeps the access token fresh. Server Components cannot set cookies, so the
 * refresh happens here, before rendering: the new cookies go to the browser
 * (response) and to the rest of this request (request headers), so pages and
 * Server Actions see the new access token right away.
 */
export async function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (
    !refreshToken ||
    !needsRefresh(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value, Date.now())
  ) {
    return NextResponse.next();
  }

  const result = await refreshTokens(refreshToken);
  if (result.kind === "unavailable") {
    // Keep the cookies; the page shows the API error and the next request tries again.
    return NextResponse.next();
  }

  if (result.kind === "refreshed") {
    writeTokenCookies(request.cookies, result.tokens);
  } else {
    clearTokenCookies(request.cookies);
  }
  const response = NextResponse.next({ request });
  if (result.kind === "refreshed") {
    writeTokenCookies(response.cookies, result.tokens);
  } else {
    clearTokenCookies(response.cookies);
  }
  return response;
}

export const config = {
  // Everything except static assets.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)",
  ],
};
