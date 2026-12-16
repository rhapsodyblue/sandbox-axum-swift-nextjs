"use client";

import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useTranslator } from "@/components/i18n/locale-provider";
import { useSidebar } from "@/components/layout/sidebar-provider";
import { SIDEBAR_IDS, sidebarShortcutLabel } from "@/lib/sidebar";
import { button } from "@/lib/ui";

/** The shortcut for the tooltips, known only in the browser (it depends on the platform). */
function useShortcutLabel(): string | null {
  const [label, setLabel] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the platform is unknown on the server
  useEffect(() => setLabel(sidebarShortcutLabel()), []);
  return label;
}

/**
 * The sidebar's close button (next to the app name) or the open button (at the content's top left
 * while the sidebar is closed; its wrapper shows it only then). From 768px up only.
 */
export function SidebarToggle({ action }: { action: "close" | "open" }) {
  const { t } = useTranslator();
  const { toggle } = useSidebar();
  const shortcut = useShortcutLabel();
  const label = action === "close" ? t("Close sidebar") : t("Open sidebar");
  const Icon = action === "close" ? PanelLeftClose : PanelLeftOpen;
  return (
    <button
      id={action === "close" ? SIDEBAR_IDS.close : SIDEBAR_IDS.open}
      type="button"
      className={`${button("ghost", "icon")} text-muted-foreground`}
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-controls={SIDEBAR_IDS.sidebar}
      aria-expanded={action === "close"}
      onClick={toggle}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}
