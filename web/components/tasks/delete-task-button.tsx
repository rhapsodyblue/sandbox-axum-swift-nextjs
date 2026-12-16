"use client";

import { useState, useTransition } from "react";
import { Trash } from "lucide-react";
import { useTranslator } from "@/components/i18n/locale-provider";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteTask, type DeleteTaskResult } from "@/lib/actions/tasks";
import { button } from "@/lib/ui";

type Props = {
  task: { id: string; title: string };
  /** `icon`: the list row's trash button. `button`: "Delete" on the detail page (solid red, like the dialog's). */
  variant: "icon" | "button";
  /** Called before each attempt (null) and with the English message when it fails. */
  onError: (message: string | null) => void;
  /** For tests: the action to call. */
  action?: (id: string, then: "list" | "stay") => Promise<DeleteTaskResult>;
};

/**
 * Asks "Delete task?" first, then deletes with the `deleteTask` Server Action: from the detail page it
 * goes to the list; in the list the page re-renders without the task.
 */
export function DeleteTaskButton({
  task,
  variant,
  onError,
  action = deleteTask,
}: Props) {
  const { t } = useTranslator();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function close(confirmed: boolean) {
    setConfirming(false);
    if (!confirmed) return;
    onError(null);
    startTransition(async () => {
      const result = await action(
        task.id,
        variant === "button" ? "list" : "stay",
      );
      if (result.error) onError(result.error);
    });
  }

  return (
    <>
      <button
        type="button"
        className={
          variant === "icon"
            ? button("ghost", "icon")
            : `${button("destructiveSolid", "lg")} min-w-20`
        }
        aria-label={t("Delete {title}", { title: task.title })}
        disabled={pending}
        onClick={() => setConfirming(true)}
      >
        <Trash size={16} aria-hidden="true" />
        {variant === "button" && t("Delete")}
      </button>
      <ConfirmDialog
        open={confirming}
        title={t("Delete task?")}
        message={t("Delete “{title}”? This action cannot be undone.", {
          title: task.title,
        })}
        confirmLabel={t("Delete task")}
        onClose={close}
      />
    </>
  );
}
