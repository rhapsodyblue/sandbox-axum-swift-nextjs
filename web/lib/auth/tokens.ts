/**
 * Token cookies and expiry checks. Pure functions, shared by `proxy.ts`, the
 * Server Actions, and the tests.
 */

const appUrl = new URL(process.env.APP_URL ?? "http://localhost:3000");

/** Cookies are `Secure` with the `__Host-` prefix when the app is served over HTTPS. */
export const secureCookies = appUrl.protocol === "https:";

const prefix = secureCookies ? "__Host-" : "";
export const ACCESS_TOKEN_COOKIE = `${prefix}access_token`;
export const REFRESH_TOKEN_COOKIE = `${prefix}refresh_token`;

/** The API's refresh token lifetime (30 days). */
export const REFRESH_TOKEN_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/** Refresh when the access token has less than this left, so it never expires mid-request. */
export const REFRESH_LEEWAY_MS = 60_000;

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
};

export type CookieOptions = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
};

function cookieOptions(maxAge: number): CookieOptions {
  return {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "lax",
    path: "/",
    maxAge,
  };
}

/** The two cookies that store a token pair, with their options. */
export function tokenCookies(
  tokens: TokenPair,
): { name: string; value: string; options: CookieOptions }[] {
  return [
    {
      name: ACCESS_TOKEN_COOKIE,
      value: tokens.accessToken,
      options: cookieOptions(tokens.expiresIn),
    },
    {
      name: REFRESH_TOKEN_COOKIE,
      value: tokens.refreshToken,
      options: cookieOptions(REFRESH_TOKEN_MAX_AGE_SECONDS),
    },
  ];
}

/**
 * The `exp` claim of a JWT in milliseconds, or null when it cannot be read.
 * The signature is not checked: the API verifies the token, this only decides
 * when to refresh it.
 */
export function accessTokenExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const claims: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (
      typeof claims === "object" &&
      claims !== null &&
      "exp" in claims &&
      typeof claims.exp === "number"
    ) {
      return claims.exp * 1000;
    }
  } catch {
    // Not a JWT.
  }
  return null;
}

/** True when there is no usable access token or it expires within the leeway. */
export function needsRefresh(
  accessToken: string | undefined,
  now: number,
): boolean {
  if (!accessToken) return true;
  const expiry = accessTokenExpiry(accessToken);
  return expiry === null || expiry - now < REFRESH_LEEWAY_MS;
}
