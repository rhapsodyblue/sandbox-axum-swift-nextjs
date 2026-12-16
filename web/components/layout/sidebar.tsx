import Link from "next/link";
import { ListTodo } from "lucide-react";
import { AppMark } from "@/components/layout/app-mark";
import { UserMenu } from "@/components/layout/user-menu";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The design system's sidebar (markup and classes from sandbox-rails-api-vuejs): 256px from 768px up,
 * a top bar below that. Tasks is the only section, so it is current on every page in this layout.
 */
export async function Sidebar() {
  const { t } = await getTranslator();
  return (
    <aside className="relative border-b border-sidebar-border bg-sidebar px-4 py-3 text-sidebar-foreground md:fixed md:inset-y-0 md:left-0 md:w-64 md:border-r md:border-b-0 md:px-3 md:py-4">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-brand md:px-2"
      >
        <AppMark />
        <span>Task Manager</span>
      </Link>
      <nav className="mt-6 max-md:absolute max-md:top-2.5 max-md:right-4 max-md:mt-0">
        <Link
          href="/"
          aria-current="page"
          className="flex h-8 items-center gap-2 rounded-md px-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground"
        >
          <ListTodo size={16} aria-hidden="true" />
          {t("Tasks")}
        </Link>
      </nav>
      <UserMenu />
    </aside>
  );
}
