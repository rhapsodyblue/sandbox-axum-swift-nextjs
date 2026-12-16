import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { AppMark } from "@/components/layout/app-mark";
import { getCurrentUser } from "@/lib/auth/dal";
import { sanitizeReturnTo } from "@/lib/auth/return-to";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("Log in") };
}

/**
 * `/login`, without the sidebar: the design system's sign-in card (from the kmp web app's login page),
 * with the texts of this repository's iOS sign-in screen.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    returnTo?: string | string[];
    reason?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const returnTo = sanitizeReturnTo(
    typeof params.returnTo === "string" ? params.returnTo : undefined,
  );
  const expired = params.reason === "expired";

  // Already logged in (the back button, a bookmark): go on.
  if (!expired && (await getCurrentUser())) redirect(returnTo);

  const { t } = await getTranslator();
  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <section className="w-full max-w-sm rounded-xl bg-card p-8 text-card-foreground shadow-(--ring-card)">
        <div className="mb-6">
          <AppMark large />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-brand">
          {t("Welcome to Task Manager")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {t("Sign in to create and manage your tasks.")}
        </p>
        <LoginForm
          returnTo={returnTo}
          notice={
            expired
              ? "Your session has expired. Please log in again."
              : undefined
          }
        />
      </section>
    </main>
  );
}
