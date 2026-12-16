/**
 * Returns a safe in-app path to send the user to after logging in (from sandbox-nextjs).
 *
 * Only same-origin absolute paths are allowed; anything else (absolute or protocol-relative URLs,
 * backslash tricks, the login page itself) falls back to `/` to prevent open redirects and loops.
 */
export function sanitizeReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value)) {
    return "/";
  }

  const url = new URL(value, "http://app.invalid");
  if (url.origin !== "http://app.invalid" || isPublicPath(url.pathname)) {
    return "/";
  }
  return `${url.pathname}${url.search}`;
}

/** Paths that stay reachable without a session. */
export function isPublicPath(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/login/");
}

/**
 * Where `proxy.ts` sends a request that has no session: the login page, with the page to return to,
 * and `reason=expired` when the session existed but could not be refreshed. Null when the request may
 * go on (a public path, or a session).
 */
export function loginRedirect(
  url: URL,
  session: "active" | "none" | "expired",
): { pathname: string; search: string } | null {
  if (session === "active" || isPublicPath(url.pathname)) return null;
  const params = new URLSearchParams();
  const returnTo = sanitizeReturnTo(`${url.pathname}${url.search}`);
  if (returnTo !== "/") params.set("returnTo", returnTo);
  if (session === "expired") params.set("reason", "expired");
  const search = params.toString();
  return { pathname: "/login", search: search ? `?${search}` : "" };
}
