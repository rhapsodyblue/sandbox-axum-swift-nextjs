import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/layout/back-link";
import { PageContent } from "@/components/layout/page-content";
import { TaskDetail } from "@/components/tasks/task-detail";
import { requireUser } from "@/lib/auth/dal";
import { getTranslator } from "@/lib/i18n/server";
import { getTask } from "@/lib/tasks/queries";

export async function generateMetadata({
  params,
}: PageProps<"/tasks/[id]">): Promise<Metadata> {
  const [{ id }, { t }] = await Promise.all([params, getTranslator()]);
  const task = await getTask(id);
  return { title: task ? task.title : t("Task not found") };
}

/** `/tasks/[id]`: the task, with Delete and Edit. Other users' tasks are "Task not found." like missing ones. */
export default async function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  await requireUser();
  const [{ id }, { t }] = await Promise.all([params, getTranslator()]);
  const task = await getTask(id);
  if (!task) notFound();
  return (
    <PageContent narrow>
      <BackLink href="/" label={t("Back to tasks")} />
      <TaskDetail task={task} />
    </PageContent>
  );
}
