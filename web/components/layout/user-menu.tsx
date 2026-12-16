import { cookies } from "next/headers";
import { LogOut } from "lucide-react";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { logOut } from "@/lib/actions/auth";
import { requireUser } from "@/lib/auth/dal";
import { getTranslator } from "@/lib/i18n/server";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import { button } from "@/lib/ui";

/**
 * The sidebar's account section: the theme choice, "Signed in as EMAIL (admin)" (the iOS app's account
 * menu), and Log out (ghost, never red). The role comes from `GET /auth/me`: the token carries none.
 */
export async function UserMenu() {
  const user = await requireUser();
  const { t, tParts } = await getTranslator();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const account = user.email ?? user.displayName;
  const [before, after] = tParts(
    user.role === "ADMIN"
      ? "Signed in as {email} (admin)"
      : "Signed in as {email}",
  );

  return (
    <div className="mt-8 border-t border-sidebar-border pt-3 md:absolute md:inset-x-3 md:bottom-4">
      <ThemeSwitcher initial={theme} className="mb-3" />
      <p className="mx-2 mb-2 truncate text-xs text-muted-foreground">
        {before}
        <span className="font-medium">{account}</span>
        {after}
      </p>
      <form action={logOut}>
        <button type="submit" className={button("ghost", "block")}>
          <LogOut size={16} aria-hidden="true" />
          {t("Log out")}
        </button>
      </form>
    </div>
  );
}
