"use client";

import { useTranslator } from "@/components/i18n/locale-provider";

/**
 * The design system's Skeleton: placeholder lines in `border` (`muted` hardly shows on a white card),
 * pulsing unless the OS reduces motion, read out as "Loading…".
 */
export function LoadingSkeleton({ lines = 3 }: { lines?: number }) {
  const { t } = useTranslator();
  return (
    <div role="status" aria-busy="true" className="grid gap-3 p-5">
      <span className="sr-only">{t("Loading…")}</span>
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className={`h-4 animate-pulse rounded-md bg-border motion-reduce:animate-none ${index === lines - 1 ? "w-2/5" : "w-full"}`}
        />
      ))}
    </div>
  );
}
