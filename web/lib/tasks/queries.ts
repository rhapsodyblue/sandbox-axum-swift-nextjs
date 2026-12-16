import "server-only";
import { cache } from "react";
import { createApiClient } from "@/lib/api/client";
import { getAccessToken, sessionExpired } from "@/lib/auth/dal";
import type { Task } from "./task";

/**
 * Reads for Server Components. A 401 ends the session (back to the login page with the "session
 * expired" notice); other failures throw, so the `(app)` error page shows them with Retry.
 */

/** The user's tasks (every task for an admin), newest first. */
export async function listTasks(): Promise<Task[]> {
  const { data, response } = await createApiClient(await getAccessToken()).GET(
    "/tasks",
  );
  if (data) return data;
  if (response.status === 401) sessionExpired();
  throw new Error(`GET /tasks failed with HTTP ${response.status}`);
}

/**
 * A task, or null when it does not exist or belongs to someone else (the API answers 404 for both).
 * Cached per request, so the page and its metadata share one call.
 */
export const getTask = cache(async (id: string): Promise<Task | null> => {
  const { data, response } = await createApiClient(await getAccessToken()).GET(
    "/tasks/{id}",
    { params: { path: { id } } },
  );
  if (data) return data;
  if (response.status === 404) return null;
  if (response.status === 401) sessionExpired();
  throw new Error(`GET /tasks/{id} failed with HTTP ${response.status}`);
});
