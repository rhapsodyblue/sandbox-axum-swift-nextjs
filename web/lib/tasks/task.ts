import type { components } from "@/lib/api/schema";

// Task constants, client-side validation, and the mapping of the API's answers to form state, shared
// by the form (browser) and the Server Actions. The rules and messages match the API
// (api/src/tasks/validation.rs), which validates again and stays authoritative. Messages and labels
// are English here and translated where they are shown (`translateMessage`).

export type Task = components["schemas"]["Task"];
export type TaskStatus = components["schemas"]["TaskStatus"];
export type ValidationIssue =
  components["schemas"]["ValidationError"]["issues"][number];

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 2000;

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

export const TASK_STATUSES = Object.keys(STATUS_LABELS) as TaskStatus[];

export function isTaskStatus(value: unknown): value is TaskStatus {
  return TASK_STATUSES.includes(value as TaskStatus);
}

export type TaskFormValues = {
  title: string;
  description: string;
  /** Only when editing: the create form has no status. */
  status?: TaskStatus;
};

export type TaskField = "title" | "description" | "status";

/** English messages per field; the form translates them. */
export type TaskFieldErrors = Partial<Record<TaskField, string>>;

export type TaskFormState = {
  values: TaskFormValues;
  fieldErrors: TaskFieldErrors;
  /** An English message for the whole form (a failed request, or issues outside the fields). */
  error?: string;
};

// Unicode code points, like the API (Rust's `chars().count()`) and PostgreSQL's char_length.
const characterCount = (text: string) => [...text].length;

/** The form's errors by the API's rules: the trimmed title 1–200 characters, the description ≤ 2000. */
export function validateTaskForm(values: TaskFormValues): TaskFieldErrors {
  const errors: TaskFieldErrors = {};
  const title = values.title.trim();
  if (title === "") {
    errors.title = "Title is required";
  } else if (characterCount(title) > TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer`;
  }
  if (characterCount(values.description) > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer`;
  }
  return errors;
}

export function hasErrors(errors: TaskFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/**
 * The description to send: null when the field is blank, so the task shows "No description has been
 * added.", else the text as typed (the API does not trim it).
 */
export function descriptionOrNull(description: string): string | null {
  return description.trim() === "" ? null : description;
}

/** The form's values from its FormData (missing fields are blank; an unknown status is dropped). */
export function taskFormValues(formData: FormData): TaskFormValues {
  const status = formData.get("status");
  return {
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    ...(isTaskStatus(status) ? { status } : {}),
  };
}

/** What a create or update request answered, as `openapi-fetch` reports it. */
export type TaskResponse = {
  data?: Task;
  error?: { error?: string; issues?: ValidationIssue[] };
  response: { status: number };
};

export type SaveOutcome =
  | { kind: "saved"; task: Task }
  /** 401: the session ended (the refresh token was revoked, or the user was deleted). */
  | { kind: "unauthorized" }
  | { kind: "failed"; fieldErrors: TaskFieldErrors; error?: string };

export const UNREACHABLE_MESSAGE =
  "Could not reach the server. Check your connection and try again.";
export const SERVER_ERROR_MESSAGE =
  "The server ran into a problem. Please try again.";
export const UNEXPECTED_RESPONSE_MESSAGE =
  "The server sent an unexpected response.";

const FIELDS: readonly string[] = ["title", "description", "status"];

/**
 * Checks the values, then sends them (`send` calls the API; a parameter, so tests can fake it). A 400's
 * issues go to their fields (the first message per field); the first issue for another path (the
 * whole body) becomes the form's message, and 404 is the API's "Task not found.".
 */
export async function saveTask(
  values: TaskFormValues,
  send: () => Promise<TaskResponse>,
): Promise<SaveOutcome> {
  const invalid = validateTaskForm(values);
  if (hasErrors(invalid)) return { kind: "failed", fieldErrors: invalid };

  let result: TaskResponse;
  try {
    result = await send();
  } catch {
    return { kind: "failed", fieldErrors: {}, error: UNREACHABLE_MESSAGE };
  }
  if (result.data) return { kind: "saved", task: result.data };

  const status = result.response.status;
  if (status === 401) return { kind: "unauthorized" };
  if (status === 400 && result.error?.issues) {
    const fieldErrors: TaskFieldErrors = {};
    const others: string[] = [];
    for (const issue of result.error.issues) {
      if (FIELDS.includes(issue.path)) {
        const field = issue.path as TaskField;
        fieldErrors[field] ??= issue.message;
      } else {
        others.push(issue.message);
      }
    }
    return { kind: "failed", fieldErrors, error: others[0] };
  }
  return {
    kind: "failed",
    fieldErrors: {},
    error: failureMessage(status, result.error?.error),
  };
}

/** The English message for a failed request other than 400 / 401. */
export function failureMessage(status: number, apiMessage?: string): string {
  if (status === 404) return apiMessage ?? "Task not found.";
  if (status >= 500) return SERVER_ERROR_MESSAGE;
  return apiMessage ?? UNEXPECTED_RESPONSE_MESSAGE;
}
