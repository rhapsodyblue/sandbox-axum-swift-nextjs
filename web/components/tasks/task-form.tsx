"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { useTranslator } from "@/components/i18n/locale-provider";
import { ErrorMessage } from "@/components/ui/error-message";
import { FieldError, invalid } from "@/components/ui/field-error";
import {
  hasErrors,
  STATUS_LABELS,
  TASK_STATUSES,
  type TaskFormState,
  type TaskFormValues,
  type TaskStatus,
  validateTaskForm,
} from "@/lib/tasks/task";
import { button, field } from "@/lib/ui";

type Props = {
  /** The task's values when editing (the form shows the status then), blank values to create. */
  initialValues: TaskFormValues;
  /** The Server Action (`createTask`, or `updateTask` bound to the task's ID). */
  action: (state: TaskFormState, formData: FormData) => Promise<TaskFormState>;
  submitLabel: string;
  cancelHref: string;
};

/**
 * The create form (title and description) and the edit form (plus the status), ported from
 * sandbox-rails-api-vuejs. It checks the API's rules in the browser first, so a blank title never
 * reaches the server; the API's own issues come back per field from the Server Action, other failures
 * as an alert above the fields. The fields are controlled, so the text stays after a failure (React
 * resets uncontrolled forms after an action). `noValidate`: the browser's own bubbles would hide these
 * messages.
 */
export function TaskForm({
  initialValues,
  action,
  submitLabel,
  cancelHref,
}: Props) {
  const { t, translateMessage } = useTranslator();
  const editing = initialValues.status !== undefined;
  const [values, setValues] = useState(initialValues);
  const [state, formAction, pending] = useActionState(
    async (previous: TaskFormState, formData: FormData) => {
      const fieldErrors = validateTaskForm(values);
      if (hasErrors(fieldErrors)) return { values, fieldErrors };
      return action(previous, formData);
    },
    { values: initialValues, fieldErrors: {} },
  );

  const errorOf = (name: keyof TaskFormState["fieldErrors"]) => {
    const message = state.fieldErrors[name];
    return message && translateMessage(message);
  };
  const titleError = errorOf("title");
  const descriptionError = errorOf("description");
  const statusError = errorOf("status");

  return (
    <form action={formAction} noValidate className="grid gap-4">
      {state.error && <ErrorMessage message={state.error} />}

      <div className="grid gap-2 text-sm font-medium text-foreground">
        <label htmlFor="task_title">
          {t("Task name")}{" "}
          <span className="text-required" aria-hidden="true">
            *
          </span>
        </label>
        <input
          id="task_title"
          type="text"
          name="title"
          required
          value={values.title}
          onChange={(event) =>
            setValues({ ...values, title: event.target.value })
          }
          placeholder={t("e.g. Prepare project proposal")}
          className={field("h-9 py-1")}
          {...invalid(titleError, "task_title_error")}
        />
        <FieldError id="task_title_error" message={titleError} />
      </div>

      <div className="grid gap-2 text-sm font-medium text-foreground">
        <label htmlFor="task_description">
          {t("Description")}{" "}
          <span className="ml-1 text-xs font-normal text-muted-foreground">
            {t("Optional")}
          </span>
        </label>
        <textarea
          id="task_description"
          name="description"
          rows={5}
          value={values.description}
          onChange={(event) =>
            setValues({ ...values, description: event.target.value })
          }
          placeholder={t("Add a few details to help you get started...")}
          className={field("min-h-28 resize-y py-2")}
          {...invalid(descriptionError, "task_description_error")}
        />
        <FieldError id="task_description_error" message={descriptionError} />
      </div>

      {editing && (
        <div className="grid gap-2 text-sm font-medium text-foreground">
          <label htmlFor="task_status">{t("Status")}</label>
          <div className="relative">
            <select
              id="task_status"
              name="status"
              value={values.status}
              onChange={(event) =>
                setValues({
                  ...values,
                  status: event.target.value as TaskStatus,
                })
              }
              className={field("h-9 appearance-none pr-8")}
              {...invalid(statusError, "task_status_error")}
            >
              {TASK_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {translateMessage(STATUS_LABELS[status])}
                </option>
              ))}
            </select>
            <ChevronDown
              size={16}
              className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
          <FieldError id="task_status_error" message={statusError} />
        </div>
      )}

      <div className="flex items-center justify-between gap-4 border-t pt-4 text-xs text-muted-foreground max-sm:flex-col max-sm:items-start">
        <span>
          <span className="text-required">*</span> {t("Required field")}
        </span>
        <div className="flex items-center gap-2 self-end">
          <Link
            href={cancelHref}
            className={`${button("outline", "lg")} min-w-20`}
          >
            {t("Cancel")}
          </Link>
          <button
            type="submit"
            className={`${button("default", "lg")} min-w-20`}
            disabled={pending}
          >
            <Check size={16} aria-hidden="true" />
            {pending ? t("Saving…") : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
