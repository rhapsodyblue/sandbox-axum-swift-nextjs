import { cookies } from "next/headers";
import Link from "next/link";
import { ListTodo } from "lucide-react";
import { AccountMenu } from "@/components/layout/account-menu";
import { AppMark } from "@/components/layout/app-mark";
import { SidebarResizer } from "@/components/layout/sidebar-resizer";
import { SidebarToggle } from "@/components/layout/sidebar-toggle";
import { logOut } from "@/lib/actions/auth";
import { requireUser } from "@/lib/auth/dal";
import { getTranslator } from "@/lib/i18n/server";
import { SIDEBAR_IDS } from "@/lib/sidebar";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

/**
 * The design system's AppShell sidebar (markup and classes from sandbox-rails-api-vuejs): from 768px
 * up a column of `--sidebar-width` that closes (sliding out, then `invisible` so Tab and screen
 * readers skip it; only closing transitions `visibility`, so an opening sidebar can take the focus at
 * once) and resizes on its edge; below that a top bar. The account menu sits at its
 * bottom (the top bar's right). Tasks is the only section, so it is current on every page in this
 * layout. "(admin)" comes from the role in `GET /auth/me`: the token carries none.
 */
export async function Sidebar() {
  const user = await requireUser();
  const { t } = await getTranslator();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <aside
      id={SIDEBAR_IDS.sidebar}
      className="relative border-b border-sidebar-border bg-sidebar px-4 py-3 text-sidebar-foreground motion-reduce:transition-none md:fixed md:inset-y-0 md:left-0 md:z-30 md:w-(--sidebar-width) md:border-r md:border-b-0 md:px-3 md:py-4 md:transition-[translate] md:duration-200 md:sidebar-collapsed:invisible md:sidebar-collapsed:transition-[translate,visibility] md:sidebar-collapsed:-translate-x-full"
    >
      <div className="flex items-center gap-2">
        <Link
          href="/"
          className="inline-flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight text-brand md:px-2"
        >
          <AppMark />
          <span className="truncate">Task Manager</span>
        </Link>
        <div className="ml-auto max-md:hidden">
          <SidebarToggle action="close" />
        </div>
      </div>
      <nav className="mt-6 max-md:absolute max-md:top-2.5 max-md:right-15 max-md:mt-0">
        <Link
          href="/"
          aria-current="page"
          className="flex h-8 items-center gap-2 rounded-md px-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground"
        >
          <ListTodo size={16} aria-hidden="true" />
          {t("Tasks")}
        </Link>
      </nav>
      <AccountMenu
        account={user.email ?? user.displayName}
        admin={user.role === "ADMIN"}
        theme={theme}
        logOut={logOut}
      />
      <SidebarResizer />
    </aside>
  );
}
