"use client";

import { useTranslator } from "@/components/i18n/locale-provider";
import { AlertMessage } from "@/components/ui/alert-message";
import { button } from "@/lib/ui";

/** An error alert (an English message, translated here) with an optional Retry button. */
export function ErrorMessage({
  message = "An unexpected error occurred. Please try again.",
  onRetry,
  retrying = false,
}: {
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t, translateMessage } = useTranslator();
  return (
    <AlertMessage>
      <span className="flex flex-wrap items-center justify-between gap-3">
        <span>{translateMessage(message)}</span>
        {onRetry && (
          <button
            type="button"
            className={button("outline", "sm")}
            disabled={retrying}
            onClick={onRetry}
          >
            {t("Retry")}
          </button>
        )}
      </span>
    </AlertMessage>
  );
}
