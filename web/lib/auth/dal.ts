import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createApiClient, type User } from "@/lib/api/client";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "./tokens";

/** The access token of this request (already refreshed by `proxy.ts` when it was about to expire). */
export async function getAccessToken(): Promise<string | undefined> {
  return (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
}

/**
 * The signed-in user from `GET /auth/me` (once per request), or null without a valid session. The role
 * is read from the API every time: the token carries none. Other API failures throw, so the error
 * page shows them instead of a login page.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const accessToken = await getAccessToken();
  if (!accessToken) return null;
  const { data, response } = await createApiClient(accessToken).GET("/auth/me");
  if (data) return data;
  if (response.status === 401) return null;
  throw new Error(`GET /auth/me failed with HTTP ${response.status}`);
});

/**
 * The signed-in user, or a redirect to the login page (with the "session expired" notice when the
 * browser still had a session). Every logged-in page calls it.
 */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (user) return user;
  return loggedOut();
}

/**
 * The access token for a Server Action that forwards it to the API, or a redirect to the login page.
 * The API verifies the token and the task's owner on every call (and a 401 ends the session), so the
 * actions skip `GET /auth/me`: an unreachable API then fails the action with a message on the form
 * instead of the error page.
 */
export async function requireAccessToken(): Promise<string> {
  const accessToken = await getAccessToken();
  if (accessToken) return accessToken;
  return loggedOut();
}

async function loggedOut(): Promise<never> {
  const hadSession = (await cookies()).has(REFRESH_TOKEN_COOKIE);
  if (hadSession) sessionExpired();
  redirect("/login");
}

/**
 * The session ended (the API rejected the access token, for example because the user was deleted):
 * the login page with the "session expired" notice.
 */
export function sessionExpired(): never {
  redirect("/login?reason=expired");
}
