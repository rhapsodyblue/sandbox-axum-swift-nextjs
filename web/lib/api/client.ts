import "server-only";
import createClient from "openapi-fetch";
import type { components, paths } from "./schema";

export type TokenResponse = components["schemas"]["TokenResponse"];
export type User = components["schemas"]["User"];

/** The API's base URL including `/api` (the contract's `servers.url`). */
export const apiBaseUrl =
  process.env.API_BASE_URL ?? "http://localhost:3004/api";

/**
 * A typed client for the API. Only the server talks to the API: the browser
 * never sees the tokens. Responses are never cached by Next.js.
 */
export function createApiClient(accessToken?: string) {
  return createClient<paths>({
    baseUrl: apiBaseUrl,
    cache: "no-store",
    headers: accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : undefined,
  });
}
