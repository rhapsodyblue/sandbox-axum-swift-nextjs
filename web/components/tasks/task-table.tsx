"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslator } from "@/components/i18n/locale-provider";
import { DeleteTaskButton } from "@/components/tasks/delete-task-button";
import { StatusBadge } from "@/components/tasks/status-badge";
import { ErrorMessage } from "@/components/ui/error-message";
import type { Task } from "@/lib/tasks/task";
import { card } from "@/lib/ui";

/**
 * The design system's Table in a card: the whole row opens the task (the title link's `::after` covers
 * the row), hovering fills it with `sidebar-accent` without changing the text, the keyboard focus rings
 * the whole row, and the delete button sits above the link.
 */
export function TaskTable({ tasks }: { tasks: Task[] }) {
  const { t } = useTranslator();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      {error && (
        <div className="mb-4">
          <ErrorMessage message={error} />
        </div>
      )}
      <div className={card()}>
        <div className="relative w-full overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="h-10 py-0 pr-2 pl-4 text-left align-middle font-medium whitespace-nowrap text-foreground">
                  {t("Task")}
                </th>
                <th className="h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground">
                  {t("Status")}
                </th>
                <th className="h-10 py-0 pr-4 pl-2 text-right align-middle">
                  <span className="sr-only">{t("Actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody id="tasks" className="[&_tr:last-child]:border-0">
              {tasks.map((task) => (
                <tr
                  key={task.id}
                  id={`task_${task.id}`}
                  className="relative border-b transition-colors hover:bg-sidebar-accent has-[a:focus-visible]:bg-sidebar-accent"
                >
                  <td className="max-w-0 py-2 pr-2 pl-4 align-middle">
                    <Link
                      href={`/tasks/${task.id}`}
                      className="grid gap-0.5 outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                    >
                      <strong className="truncate font-medium text-foreground">
                        {task.title}
                      </strong>
                      {task.description && (
                        <span className="truncate text-xs text-muted-foreground">
                          {task.description}
                        </span>
                      )}
                    </Link>
                  </td>
                  <td className="p-2 align-middle whitespace-nowrap">
                    <StatusBadge status={task.status} />
                  </td>
                  <td className="py-2 pr-4 pl-2 text-right align-middle whitespace-nowrap">
                    <span className="relative z-10 inline-flex">
                      <DeleteTaskButton
                        task={task}
                        variant="icon"
                        onError={setError}
                      />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
