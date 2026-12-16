"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslator } from "@/components/i18n/locale-provider";
import { DeleteTaskButton } from "@/components/tasks/delete-task-button";
import { StatusBadge } from "@/components/tasks/status-badge";
import { ErrorMessage } from "@/components/ui/error-message";
import type { Task } from "@/lib/tasks/task";
import { button, card } from "@/lib/ui";

/** The detail page's card: status, title, description, then Delete and Edit at the bottom right. */
export function TaskDetail({ task }: { task: Task }) {
  const { t } = useTranslator();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className={card("p-7 max-md:p-5")}>
      {error && (
        <div className="mb-5">
          <ErrorMessage message={error} />
        </div>
      )}
      <div className="mb-5 flex items-center gap-3">
        <StatusBadge status={task.status} />
      </div>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight break-words text-brand">
        {task.title}
      </h1>
      <p className="mb-6 min-h-10 text-sm leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
        {task.description ?? t("No description has been added.")}
      </p>
      <div className="flex justify-end gap-2 border-t pt-5">
        <DeleteTaskButton task={task} variant="button" onError={setError} />
        <Link
          href={`/tasks/${task.id}/edit`}
          className={`${button("default", "lg")} min-w-20`}
        >
          {t("Edit task (button)")}
        </Link>
      </div>
    </div>
  );
}
