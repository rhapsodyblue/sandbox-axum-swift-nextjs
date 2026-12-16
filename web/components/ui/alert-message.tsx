import { CircleAlert } from "lucide-react";

/** The design system's Alert (destructive): level 0 card with the danger color, read out at once. */
export function AlertMessage({
  children,
  id,
}: {
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <div
      id={id}
      role="alert"
      className="flex items-start gap-2 rounded-lg bg-card px-3 py-2.5 text-sm text-destructive shadow-(--ring-card)"
    >
      <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
