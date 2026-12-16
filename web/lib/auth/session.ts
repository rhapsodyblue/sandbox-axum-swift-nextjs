import "server-only";
import { createApiClient } from "@/lib/api/client";
import { logger } from "@/lib/logger";
import { createRefresher, type RefreshResult } from "./refresh";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  tokenCookies,
  type TokenPair,
} from "./tokens";

/** Sends one refresh request to the API. */
async function requestRefresh(refreshToken: string): Promise<RefreshResult> {
  try {
    const { data, response } = await createApiClient().POST("/auth/refresh", {
      body: { refreshToken },
    });
    if (data) return { kind: "refreshed", tokens: data };
    if (response.status === 401 || response.status === 400) {
      logger.info({ status: response.status }, "Token refresh rejected");
      return { kind: "rejected" };
    }
    logger.warn({ status: response.status }, "Token refresh failed");
    return { kind: "unavailable" };
  } catch (error) {
    logger.warn(
      { errorType: error instanceof Error ? error.name : typeof error },
      "Token refresh failed",
    );
    return { kind: "unavailable" };
  }
}

// One refresher per server process. Kept on globalThis so that module reloads
// in development do not lose the in-flight and recent maps.
const globalForRefresh = globalThis as typeof globalThis & {
  tokenRefresher?: ReturnType<typeof createRefresher>;
};

export const refreshTokens = (globalForRefresh.tokenRefresher ??=
  createRefresher(requestRefresh));

/** Anything with `set` / `delete` for cookies: `request.cookies`, `response.cookies`, or `cookies()`. */
// Request cookies only keep name and value; response cookies use the options too.
type CookieWriter = {
  set(cookie: { name: string; value: string }): unknown;
  delete(name: string): unknown;
};

export function writeTokenCookies(cookies: CookieWriter, tokens: TokenPair) {
  for (const { name, value, options } of tokenCookies(tokens)) {
    const cookie = { name, value, ...options };
    cookies.set(cookie);
  }
}

export function clearTokenCookies(cookies: CookieWriter) {
  cookies.delete(ACCESS_TOKEN_COOKIE);
  cookies.delete(REFRESH_TOKEN_COOKIE);
}
