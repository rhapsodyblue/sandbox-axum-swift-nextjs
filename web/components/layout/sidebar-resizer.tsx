"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslator } from "@/components/i18n/locale-provider";
import { useSidebar } from "@/components/layout/sidebar-provider";
import { SIDEBAR_IDS, SIDEBAR_WIDTH } from "@/lib/sidebar";

/**
 * The sidebar's right edge, dragged to change its width like Claude Code's sidebar (200 to 400px;
 * ported from sandbox-rails-api-vuejs). It is a WAI-ARIA window splitter: Tab stops on it, the arrow
 * keys move it by 16px, Home and End go to the limits, Enter closes the sidebar. A double click goes
 * back to the default 256px. While dragging, `<html class="sidebar-resizing">` stops the animations
 * and text selection.
 */
export function SidebarResizer() {
  const { t } = useTranslator();
  const { width, previewWidth, setWidth, toggle } = useSidebar();
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ startX: 0, startWidth: 0, pending: NaN, frame: 0 });

  function stop() {
    if (!dragging) return;
    const current = drag.current;
    cancelAnimationFrame(current.frame);
    current.frame = 0;
    setDragging(false);
    document.documentElement.classList.remove("sidebar-resizing");
    setWidth(Number.isNaN(current.pending) ? width : current.pending);
    current.pending = NaN;
  }

  useEffect(
    () => () => document.documentElement.classList.remove("sidebar-resizing"),
    [],
  );

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={t("Sidebar width")}
      aria-controls={SIDEBAR_IDS.sidebar}
      aria-valuenow={width}
      aria-valuemin={SIDEBAR_WIDTH.min}
      aria-valuemax={SIDEBAR_WIDTH.max}
      data-dragging={dragging || undefined}
      className="absolute inset-y-0 -right-1 z-10 hidden w-2 cursor-col-resize outline-none after:absolute after:inset-y-0 after:left-[3px] after:w-0.5 after:bg-ring after:opacity-0 after:transition-opacity hover:after:opacity-100 focus-visible:after:opacity-100 data-dragging:after:opacity-100 md:block"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        drag.current = {
          startX: event.clientX,
          startWidth: width,
          pending: NaN,
          frame: 0,
        };
        setDragging(true);
        document.documentElement.classList.add("sidebar-resizing");
      }}
      onPointerMove={(event) => {
        if (!dragging) return;
        const current = drag.current;
        current.pending = current.startWidth + event.clientX - current.startX;
        if (current.frame) return;
        current.frame = requestAnimationFrame(() => {
          current.frame = 0;
          if (!Number.isNaN(current.pending)) previewWidth(current.pending);
        });
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onDoubleClick={() => setWidth(SIDEBAR_WIDTH.default)}
      onKeyDown={(event) => {
        const { min, max, step } = SIDEBAR_WIDTH;
        const next = (
          {
            ArrowLeft: width - step,
            ArrowRight: width + step,
            Home: min,
            End: max,
          } as Record<string, number>
        )[event.key];
        if (next !== undefined) {
          event.preventDefault();
          setWidth(next);
        } else if (event.key === "Enter") {
          event.preventDefault();
          toggle();
        }
      }}
    />
  );
}
