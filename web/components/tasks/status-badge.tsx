"use client";

import { useTranslator } from "@/components/i18n/locale-provider";
import { STATUS_LABELS, type TaskStatus } from "@/lib/tasks/task";

// The design system's Badge: neutral (To do), attention (In progress), positive (Done). 24px tall,
// 10px at the sides, never wrapping; always the word, never the color alone.
const COLORS: Record<TaskStatus, string> = {
  TODO: "bg-neutral-bg text-neutral-fg",
  IN_PROGRESS: "bg-attention-bg text-attention-fg",
  DONE: "bg-positive-bg text-positive-fg",
};

/** The task's status, read out as "Status: To do" (like the iOS app's badge). */
export function StatusBadge({ status }: { status: TaskStatus }) {
  const { tParts, translateMessage } = useTranslator();
  const [before, after] = tParts("Status: {status}");
  return (
    <span
      className={`inline-flex h-6 w-fit shrink-0 items-center justify-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap ${COLORS[status]}`}
    >
      {before && <span className="sr-only">{before}</span>}
      {translateMessage(STATUS_LABELS[status])}
      {after && <span className="sr-only">{after}</span>}
    </span>
  );
}
