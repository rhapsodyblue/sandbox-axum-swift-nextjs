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
 * browser still had a session). Every page and Server Action that touches user data calls it: Server
 * Actions are public endpoints, so `proxy.ts` alone is not enough.
 */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (user) return user;
  const hadSession = (await cookies()).has(REFRESH_TOKEN_COOKIE);
  redirect(hadSession ? "/login?reason=expired" : "/login");
}
