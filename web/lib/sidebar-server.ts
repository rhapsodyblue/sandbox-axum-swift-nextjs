import "server-only";
import type { cookies } from "next/headers";
import {
  parseSidebarState,
  SIDEBAR_COOKIE,
  SIDEBAR_WIDTH_COOKIE,
  type SidebarState,
} from "./sidebar";

/** The sidebar's saved state from the request's cookies. */
export function getSidebarState(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
): SidebarState {
  return parseSidebarState(
    cookieStore.get(SIDEBAR_COOKIE)?.value,
    cookieStore.get(SIDEBAR_WIDTH_COOKIE)?.value,
  );
}
