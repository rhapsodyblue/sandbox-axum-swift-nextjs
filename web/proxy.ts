import { NextResponse, type NextRequest } from "next/server";
import { loginRedirect } from "@/lib/auth/return-to";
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
 * Runs before every page and Server Action:
 * 1. Keeps the access token fresh. Server Components cannot set cookies, so the refresh happens here:
 *    the new cookies go to the browser (response) and to the rest of this request (request headers),
 *    so pages and Server Actions see the new access token right away.
 * 2. Sends requests without a session to `/login?returnTo=...` (`reason=expired` when the refresh
 *    token was rejected). This is an optimistic check: the API decides whether a token is valid, and
 *    `requireUser()` handles the rest.
 */
export async function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  let session: "active" | "none" | "expired" = refreshToken ? "active" : "none";
  let refreshed: Parameters<typeof writeTokenCookies>[1] | null = null;

  if (
    refreshToken &&
    needsRefresh(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value, Date.now())
  ) {
    const result = await refreshTokens(refreshToken);
    // On "unavailable" the cookies stay; the page shows the API error and the next request tries again.
    if (result.kind === "refreshed") refreshed = result.tokens;
    if (result.kind === "rejected") session = "expired";
  }

  const redirectTo = loginRedirect(request.nextUrl, session);
  if (redirectTo) {
    const url = request.nextUrl.clone();
    url.pathname = redirectTo.pathname;
    url.search = redirectTo.search;
    const response = NextResponse.redirect(url);
    if (session === "expired") clearTokenCookies(response.cookies);
    return response;
  }

  if (!refreshed && session !== "expired") return NextResponse.next();

  // Hand the new (or cleared) cookies to this request, then to the browser.
  if (refreshed) writeTokenCookies(request.cookies, refreshed);
  else clearTokenCookies(request.cookies);
  const response = NextResponse.next({ request });
  if (refreshed) writeTokenCookies(response.cookies, refreshed);
  else clearTokenCookies(response.cookies);
  return response;
}

export const config = {
  // Everything except static assets, including the icons in `app/` (icon.svg, icon1.png,
  // apple-icon.png), which the login page links to before anyone is logged in.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|icon1.png|apple-icon.png|robots.txt).*)",
  ],
};
