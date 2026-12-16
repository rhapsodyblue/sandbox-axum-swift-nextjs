import type { Metadata } from "next";
import Link from "next/link";
import { ListTodo } from "lucide-react";
import { getTranslator } from "@/lib/i18n/server";
import { button } from "@/lib/ui";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("Page not found") };
}

/** Unknown URLs, without the sidebar (from sandbox-rails-api-vuejs's NotFound page). */
export default async function NotFound() {
  const { t } = await getTranslator();
  return (
    <section className="flex min-h-[50vh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-3 grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground">
        <ListTodo size={22} aria-hidden="true" />
      </div>
      <h1 className="mb-2 text-2xl font-semibold tracking-tight text-brand">
        {t("Page not found")}
      </h1>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("We couldn’t find the page you were looking for.")}
      </p>
      <Link href="/" className={button("default", "lg")}>
        {t("Return to tasks")}
      </Link>
    </section>
  );
}
