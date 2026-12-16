"use client";

import { useEffect, useId, useRef } from "react";
import { useTranslator } from "@/components/i18n/locale-provider";
import { button } from "@/lib/ui";

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** Called once per opening: true for the confirm button, false for Cancel, Esc, or the backdrop. */
  onClose: (confirmed: boolean) => void;
};

/**
 * The design system's AlertDialog on a native modal `<dialog>` (focus trap, Esc, and the top layer
 * for free), ported from sandbox-rails-api-vuejs: a 600 title, the message in the text color, no
 * footer band, an outlined Cancel (focused first, like the form's) and a solid red confirm button,
 * both 36px with an 80px minimum width, side by side from 640px up and stacked (confirm on top)
 * below. A click on the backdrop cancels: the padding sits on the form, so a click whose target is
 * the `<dialog>` itself landed outside the box.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  onClose,
}: Props) {
  const { t } = useTranslator();
  const dialog = useRef<HTMLDialogElement>(null);
  // Each delete button has its own dialog, so the IDs must differ.
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.returnValue = "";
      element.showModal();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-message`}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-popover p-0 text-left whitespace-normal text-popover-foreground shadow-(--shadow-2) transition-[opacity,scale,display,overlay] transition-discrete duration-100 outline-none not-open:scale-95 not-open:opacity-0 backdrop:bg-overlay backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-100 not-open:backdrop:opacity-0 motion-reduce:transition-none starting:open:scale-95 starting:open:opacity-0 starting:open:backdrop:opacity-0"
      onClose={(event) => {
        if (open) onClose(event.currentTarget.returnValue === "confirm");
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget)
          event.currentTarget.close("cancel");
      }}
    >
      <form method="dialog" className="grid gap-5 p-5">
        <div className="grid gap-2">
          <h2 id={`${id}-title`} className="text-base font-semibold">
            {title}
          </h2>
          <p id={`${id}-message`} className="text-sm leading-6 break-words">
            {message}
          </p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="submit"
            value="cancel"
            className={`${button("outline", "lg")} min-w-20`}
            autoFocus
          >
            {t("Cancel")}
          </button>
          <button
            type="submit"
            value="confirm"
            className={`${button("destructiveSolid", "lg")} min-w-20`}
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
