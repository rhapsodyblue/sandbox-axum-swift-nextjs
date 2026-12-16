import { cookies } from "next/headers";
import { Sidebar } from "@/components/layout/sidebar";
import { SidebarProvider } from "@/components/layout/sidebar-provider";
import { SidebarToggle } from "@/components/layout/sidebar-toggle";
import { getSidebarState } from "@/lib/sidebar-server";

/**
 * Pages for a logged-in user: the design system's AppShell (a sidebar from 768px up, a top bar below).
 * While the sidebar is closed, the open button sits at the content's top left and the content leaves
 * 48px for it. The root layout puts the saved state on `<html>`; `SidebarProvider` changes it.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sidebar = getSidebarState(await cookies());
  return (
    <SidebarProvider initial={sidebar}>
      <div className="min-h-screen">
        <Sidebar />
        {/* A wrapper shows it: the button's own classes include `inline-flex`. */}
        <div className="fixed top-3 left-3 z-20 hidden md:sidebar-collapsed:block">
          <SidebarToggle action="open" />
        </div>
        <main className="min-h-screen motion-reduce:transition-none md:ml-(--sidebar-width) md:transition-[margin-left,padding-left] md:duration-200 md:sidebar-collapsed:ml-0 md:sidebar-collapsed:pl-12">
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
