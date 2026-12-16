import Link from "next/link";
import { ListTodo, Plus } from "lucide-react";
import { getTranslator } from "@/lib/i18n/server";
import { button } from "@/lib/ui";

/**
 * The design system's EmptyState in the list's card: a 32px icon and a 600 heading in the text color,
 * the muted description, and an outlined 36px create button with a plus.
 */
export async function EmptyState() {
  const { t } = await getTranslator();
  return (
    <div className="flex min-h-56 flex-col items-center justify-center p-8 text-center">
      <ListTodo size={32} className="mb-3 text-foreground" aria-hidden="true" />
      <h2 className="mb-1 text-base font-semibold">{t("No tasks yet")}</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("Create a task to get started.")}
      </p>
      <Link href="/tasks/new" className={button("outline", "lg")}>
        <Plus size={16} aria-hidden="true" />
        {t("Create task (empty state)")}
      </Link>
    </div>
  );
}
