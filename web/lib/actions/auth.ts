"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createApiClient } from "@/lib/api/client";
import { logInWithPassword, type LogInFields } from "@/lib/auth/log-in";
import { sanitizeReturnTo } from "@/lib/auth/return-to";
import { clearTokenCookies, writeTokenCookies } from "@/lib/auth/session";
import { REFRESH_TOKEN_COOKIE } from "@/lib/auth/tokens";
import { logger } from "@/lib/logger";

export type LogInState = {
  email: string;
  /** English messages per field; the form translates them. */
  fieldErrors: LogInFields;
  /** An English message for the whole form. */
  error?: string;
};

/** The login form's action: on success the token cookies are set and the browser goes to `returnTo`. */
export async function logIn(
  _previous: LogInState,
  formData: FormData,
): Promise<LogInState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const returnTo = sanitizeReturnTo(String(formData.get("returnTo") ?? ""));

  const outcome = await logInWithPassword(email, password, (body) =>
    createApiClient().POST("/auth/password", { body }),
  );
  if (outcome.kind === "failed") {
    if (outcome.error) logger.info({ reason: outcome.error }, "Log in failed");
    return { email, fieldErrors: outcome.fieldErrors, error: outcome.error };
  }

  writeTokenCookies(await cookies(), outcome.tokens);
  logger.info({ userId: outcome.tokens.user.id }, "User logged in");
  redirect(returnTo);
}

/** Revokes the sign-in at the API (which always answers 204), clears the cookies, and goes to the login page. */
export async function logOut(): Promise<void> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  if (refreshToken) {
    try {
      await createApiClient().POST("/auth/logout", { body: { refreshToken } });
    } catch {
      // The API is unreachable: the cookies go anyway, and the refresh token expires on its own.
      logger.warn("Could not revoke the refresh token on log out");
    }
  }
  clearTokenCookies(cookieStore);
  logger.info("User logged out");
  redirect("/login");
}
