import type { TokenResponse } from "@/lib/api/client";

export type LogInFields = { email?: string; password?: string };

export type LogInOutcome =
  | { kind: "loggedIn"; tokens: TokenResponse }
  | { kind: "failed"; fieldErrors: LogInFields; error?: string };

/** What `logInWithPassword` needs from the API client (a parameter, so tests can fake it). */
export type PasswordSignIn = (body: {
  email: string;
  password: string;
}) => Promise<{
  data?: TokenResponse;
  error?: { error?: string; issues?: { path: string; message: string }[] };
  response: { status: number };
}>;

/**
 * Checks the form like the API does (both fields non-blank, the API's messages), then asks the API.
 * English messages; the login form translates them.
 */
export async function logInWithPassword(
  email: string,
  password: string,
  signIn: PasswordSignIn,
): Promise<LogInOutcome> {
  const fieldErrors: LogInFields = {};
  if (email.trim() === "") fieldErrors.email = "Email address is required";
  if (password.trim() === "") fieldErrors.password = "Password is required";
  if (fieldErrors.email || fieldErrors.password)
    return { kind: "failed", fieldErrors };

  let result: Awaited<ReturnType<PasswordSignIn>>;
  try {
    result = await signIn({ email, password });
  } catch {
    return {
      kind: "failed",
      fieldErrors: {},
      error: "Could not reach the server. Check your connection and try again.",
    };
  }

  if (result.data) return { kind: "loggedIn", tokens: result.data };
  const status = result.response.status;
  if (status === 400 && result.error?.issues) {
    const errors: LogInFields = {};
    for (const issue of result.error.issues) {
      if (issue.path === "email" || issue.path === "password")
        errors[issue.path] ??= issue.message;
    }
    return { kind: "failed", fieldErrors: errors };
  }
  if (status === 401) {
    return {
      kind: "failed",
      fieldErrors: {},
      error: result.error?.error ?? "Try another email address or password.",
    };
  }
  return {
    kind: "failed",
    fieldErrors: {},
    error:
      status >= 500
        ? "The server ran into a problem. Please try again."
        : "The server sent an unexpected response.",
  };
}
