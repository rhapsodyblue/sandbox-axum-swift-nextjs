"use client";

import { startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageContent } from "@/components/layout/page-content";
import { ErrorMessage } from "@/components/ui/error-message";

/**
 * The error pages' content (`app/error.tsx`, `app/(app)/error.tsx`). The details are in the server log
 * and are not sent to the browser in production. Retry refreshes the route, so the Server Components
 * ask the API again, then re-renders the segment (from sandbox-nextjs).
 */
export function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PageContent narrow>
      <ErrorMessage
        onRetry={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      />
    </PageContent>
  );
}
