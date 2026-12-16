import { createHash } from "node:crypto";
import type { TokenPair } from "./tokens";

/**
 * The outcome of one refresh request to the API:
 * - `refreshed`: a new token pair.
 * - `rejected`: the API answered 401 (unknown, expired, revoked, or reused token); sign in again.
 * - `unavailable`: the API could not be reached or failed; keep the session and try again later.
 */
export type RefreshResult =
  | { kind: "refreshed"; tokens: TokenPair }
  | { kind: "rejected" }
  | { kind: "unavailable" };

export type RefreshRequest = (refreshToken: string) => Promise<RefreshResult>;

/** How long a successful result is reused for requests that still carry the old refresh token. */
export const REFRESH_REUSE_WINDOW_MS = 30_000;

type Entry = { result: RefreshResult; expiresAt: number };

/**
 * Refresh tokens are single use, and the API revokes the whole sign-in when a
 * used one is presented again. Several requests of one browser (navigation,
 * prefetches, Server Actions) can carry the same expiring cookies at once, so
 * this makes them share a single refresh:
 * - concurrent calls with the same token wait for the same request;
 * - for a short window after it succeeds, late calls with the old token get the
 *   same new pair instead of reusing the token.
 * Tokens are keyed by their SHA-256 hash, so raw tokens are not kept as keys.
 * It works within one server process, which is how this app runs.
 */
export function createRefresher(
  request: RefreshRequest,
  {
    now = Date.now,
    reuseWindowMs = REFRESH_REUSE_WINDOW_MS,
  }: { now?: () => number; reuseWindowMs?: number } = {},
) {
  const inFlight = new Map<string, Promise<RefreshResult>>();
  const recent = new Map<string, Entry>();

  function prune(time: number) {
    for (const [key, entry] of recent) {
      if (entry.expiresAt <= time) recent.delete(key);
    }
  }

  return function refresh(refreshToken: string): Promise<RefreshResult> {
    const key = createHash("sha256").update(refreshToken).digest("hex");
    prune(now());

    const cached = recent.get(key);
    if (cached) return Promise.resolve(cached.result);

    const pending = inFlight.get(key);
    if (pending) return pending;

    const promise = request(refreshToken)
      .catch((): RefreshResult => ({ kind: "unavailable" }))
      .then((result) => {
        // Remember rejections too: the token is dead either way, and retrying it
        // would only send a reused token to the API again.
        if (result.kind !== "unavailable") {
          recent.set(key, { result, expiresAt: now() + reuseWindowMs });
        }
        return result;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, promise);
    return promise;
  };
}
