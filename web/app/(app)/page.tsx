import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/dal";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("Tasks") };
}

// The task list arrives in Web 2; until then the page shows its heading only.
export default async function TasksPage() {
  await requireUser();
  const { t } = await getTranslator();
  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-6 pb-10 md:px-6 md:pt-10">
      <h1 className="text-2xl font-semibold tracking-tight text-brand">
        {t("Tasks")}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("Create and manage your tasks.")}
      </p>
    </div>
  );
}
