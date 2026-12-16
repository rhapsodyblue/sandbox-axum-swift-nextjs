import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BACK_LINK } from "@/lib/ui";

/** The design system's back link, at the top left of the detail and form pages. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={BACK_LINK}>
      <ArrowLeft size={16} aria-hidden="true" />
      {label}
    </Link>
  );
}
