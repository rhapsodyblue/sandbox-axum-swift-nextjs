import { Sidebar } from "@/components/layout/sidebar";

/** Pages for a logged-in user: the design system's AppShell (sidebar from 768px up, a top bar below). */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <main className="min-h-screen md:ml-64">{children}</main>
    </div>
  );
}
