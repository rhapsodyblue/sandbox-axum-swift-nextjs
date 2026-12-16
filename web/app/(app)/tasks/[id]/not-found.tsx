import { BackLink } from "@/components/layout/back-link";
import { PageContent } from "@/components/layout/page-content";
import { AlertMessage } from "@/components/ui/alert-message";
import { getTranslator } from "@/lib/i18n/server";

/**
 * A missing task, or another user's (the API answers 404 for both), on the detail and edit pages. Only
 * the root `not-found` may set metadata: the pages' `generateMetadata` titles it "Task not found".
 */
export default async function TaskNotFound() {
  const { t } = await getTranslator();
  return (
    <PageContent narrow>
      <BackLink href="/" label={t("Back to tasks")} />
      <AlertMessage>{t("Task not found.")}</AlertMessage>
    </PageContent>
  );
}
