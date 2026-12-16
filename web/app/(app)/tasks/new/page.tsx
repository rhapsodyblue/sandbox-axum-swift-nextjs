import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { PageContent } from "@/components/layout/page-content";
import { PageHeader } from "@/components/layout/page-header";
import { TaskForm } from "@/components/tasks/task-form";
import { createTask } from "@/lib/actions/tasks";
import { requireUser } from "@/lib/auth/dal";
import { getTranslator } from "@/lib/i18n/server";
import { card } from "@/lib/ui";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("New task") };
}

/** `/tasks/new`: title and description (a new task is "To do"). */
export default async function NewTaskPage() {
  await requireUser();
  const { t } = await getTranslator();
  return (
    <PageContent narrow>
      <BackLink href="/" label={t("Back to tasks")} />
      <PageHeader
        title={t("Create a task")}
        subtitle={t("Write it down, then make it happen.")}
      />
      <div className={card("p-6 max-md:p-4")}>
        <TaskForm
          initialValues={{ title: "", description: "" }}
          action={createTask}
          submitLabel={t("Create task")}
          cancelHref="/"
        />
      </div>
    </PageContent>
  );
}
