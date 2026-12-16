"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createApiClient } from "@/lib/api/client";
import { requireAccessToken, sessionExpired } from "@/lib/auth/dal";
import { logger } from "@/lib/logger";
import {
  descriptionOrNull,
  failureMessage,
  saveTask,
  taskFormValues,
  type TaskFormState,
  UNREACHABLE_MESSAGE,
} from "@/lib/tasks/task";

// Server Actions are public endpoints: each one needs the session's access token (`requireAccessToken`)
// and forwards it, and the API checks the token and that the task is the user's (404 otherwise). A 401
// ends the session.

/** The create form's action: on success, the new task's page. */
export async function createTask(
  _previous: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const accessToken = await requireAccessToken();
  const values = taskFormValues(formData);
  // The create body has no null description: a blank one is left out (stored as null).
  const description = descriptionOrNull(values.description) ?? undefined;
  const client = createApiClient(accessToken);
  const outcome = await saveTask({ ...values, status: undefined }, () =>
    client.POST("/tasks", {
      body: { title: values.title, description },
    }),
  );
  if (outcome.kind === "unauthorized") sessionExpired();
  if (outcome.kind === "failed") {
    if (outcome.error)
      logger.warn({ reason: outcome.error }, "Create task failed");
    return { values, fieldErrors: outcome.fieldErrors, error: outcome.error };
  }

  logger.info({ taskId: outcome.task.id }, "Task created");
  revalidatePath("/");
  redirect(`/tasks/${outcome.task.id}`);
}

/** The edit form's action (bound to the task's ID): on success, the task's page. */
export async function updateTask(
  id: string,
  _previous: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const accessToken = await requireAccessToken();
  const values = taskFormValues(formData);
  const client = createApiClient(accessToken);
  const outcome = await saveTask(values, () =>
    client.PUT("/tasks/{id}", {
      params: { path: { id } },
      body: {
        title: values.title,
        description: descriptionOrNull(values.description),
        status: values.status,
      },
    }),
  );
  if (outcome.kind === "unauthorized") sessionExpired();
  if (outcome.kind === "failed") {
    if (outcome.error)
      logger.warn({ taskId: id, reason: outcome.error }, "Update task failed");
    return { values, fieldErrors: outcome.fieldErrors, error: outcome.error };
  }

  logger.info({ taskId: id }, "Task updated");
  revalidatePath("/");
  revalidatePath(`/tasks/${id}`);
  redirect(`/tasks/${id}`);
}

export type DeleteTaskResult = {
  /** An English message when the task could not be deleted. */
  error?: string;
};

/**
 * Deletes a task after the confirmation dialog. A task that is already gone (404) counts as deleted.
 * `then: "list"` goes to the task list (the detail page); `"stay"` re-renders the current page (the
 * list).
 */
export async function deleteTask(
  id: string,
  then: "list" | "stay",
): Promise<DeleteTaskResult> {
  const accessToken = await requireAccessToken();
  let status: number;
  try {
    const { response } = await createApiClient(accessToken).DELETE(
      "/tasks/{id}",
      { params: { path: { id } } },
    );
    status = response.status;
  } catch {
    logger.warn({ taskId: id }, "Delete task failed: API unreachable");
    return { error: UNREACHABLE_MESSAGE };
  }
  if (status === 401) sessionExpired();
  if (status !== 204 && status !== 404) {
    logger.warn(
      { taskId: id, reason: failureMessage(status) },
      "Delete task failed",
    );
    return { error: "The task could not be deleted. Please try again." };
  }

  logger.info({ taskId: id }, "Task deleted");
  revalidatePath("/");
  if (then === "list") redirect("/");
  return {};
}
