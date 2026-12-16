import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageContent } from "@/components/layout/page-content";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/tasks/empty-state";
import { TaskTable } from "@/components/tasks/task-table";
import { requireUser } from "@/lib/auth/dal";
import { getTranslator } from "@/lib/i18n/server";
import { listTasks } from "@/lib/tasks/queries";
import { button, card } from "@/lib/ui";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("Tasks") };
}

/** `/`: the user's tasks (every task for an admin), newest first. */
export default async function TasksPage() {
  await requireUser();
  const [{ t }, tasks] = await Promise.all([getTranslator(), listTasks()]);
  return (
    <PageContent>
      <PageHeader
        title={t("Tasks")}
        subtitle={t("Create and manage your tasks.")}
        action={
          <Link href="/tasks/new" className={button("default", "lg")}>
            <Plus size={16} aria-hidden="true" />
            {t("New task (button)")}
          </Link>
        }
      />
      {tasks.length === 0 ? (
        <div className={card()}>
          <EmptyState />
        </div>
      ) : (
        <TaskTable tasks={tasks} />
      )}
    </PageContent>
  );
}
