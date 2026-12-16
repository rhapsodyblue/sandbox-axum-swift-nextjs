import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/layout/back-link";
import { PageContent } from "@/components/layout/page-content";
import { PageHeader } from "@/components/layout/page-header";
import { TaskForm } from "@/components/tasks/task-form";
import { updateTask } from "@/lib/actions/tasks";
import { requireUser } from "@/lib/auth/dal";
import { getTranslator } from "@/lib/i18n/server";
import { getTask } from "@/lib/tasks/queries";
import { card } from "@/lib/ui";

export async function generateMetadata({
  params,
}: PageProps<"/tasks/[id]/edit">): Promise<Metadata> {
  const [{ id }, { t }] = await Promise.all([params, getTranslator()]);
  const task = await getTask(id);
  return { title: task ? t("Edit task") : t("Task not found") };
}

/** `/tasks/[id]/edit`: title, description, and status. */
export default async function EditTaskPage({
  params,
}: PageProps<"/tasks/[id]/edit">) {
  await requireUser();
  const [{ id }, { t }] = await Promise.all([params, getTranslator()]);
  const task = await getTask(id);
  if (!task) notFound();
  return (
    <PageContent narrow>
      <BackLink href={`/tasks/${id}`} label={t("Back to task")} />
      <PageHeader
        title={t("Edit task")}
        subtitle={t("Make changes to keep things up to date.")}
      />
      <div className={card("p-6 max-md:p-4")}>
        <TaskForm
          initialValues={{
            title: task.title,
            description: task.description ?? "",
            status: task.status,
          }}
          action={updateTask.bind(null, id)}
          submitLabel={t("Save changes")}
          cancelHref={`/tasks/${id}`}
        />
      </div>
    </PageContent>
  );
}
