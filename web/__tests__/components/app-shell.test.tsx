import { act, fireEvent, screen } from "@testing-library/react";
import { AccountMenu } from "@/components/layout/account-menu";
import { SidebarProvider } from "@/components/layout/sidebar-provider";
import { SidebarResizer } from "@/components/layout/sidebar-resizer";
import { SidebarToggle } from "@/components/layout/sidebar-toggle";
import type { SidebarState } from "@/lib/sidebar";
import type { Locale } from "@/lib/i18n/locale";
import { renderIn } from "@/test/render";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const OPEN: SidebarState = { collapsed: false, width: 256 };

function renderShell(
  locale: Locale = "en",
  { admin = false, initial = OPEN } = {},
) {
  const shell = (
    <SidebarProvider initial={initial}>
      <aside id="sidebar">
        <SidebarToggle action="close" />
        <AccountMenu
          account="bob@example.com"
          admin={admin}
          theme="system"
          logOut={vi.fn()}
        />
        <SidebarResizer />
      </aside>
      <SidebarToggle action="open" />
      <p>Outside</p>
    </SidebarProvider>
  );
  const result = renderIn(locale, shell);
  return { ...result, shell };
}

function accountButton(name = "Account menu") {
  return screen.getByRole("button", { name });
}

describe("AppShell", () => {
  beforeEach(() => {
    pathname = "/";
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.className = "";
    document.documentElement.removeAttribute("style");
    document.cookie = "sidebar=; Path=/; Max-Age=0";
    document.cookie = "sidebar-width=; Path=/; Max-Age=0";
  });

  describe("AccountMenu", () => {
    it("starts closed, with the initial and the account on the button", () => {
      renderShell();
      const trigger = accountButton();
      expect(trigger).toHaveAttribute("aria-expanded", "false");
      expect(trigger).toHaveTextContent("bob@example.com");
      expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    });

    it("opens with who is logged in, the theme, and Log out", () => {
      renderShell();
      const trigger = accountButton();
      fireEvent.click(trigger);

      expect(trigger).toHaveAttribute("aria-expanded", "true");
      const panel = document.getElementById(
        trigger.getAttribute("aria-controls")!,
      )!;
      expect(panel).toBeVisible();
      expect(panel.querySelector("p")).toHaveTextContent(
        "Logged in as bob@example.com",
      );
      expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Log out" })).toBeVisible();
    });

    it("marks admins, in Japanese", () => {
      renderShell("ja", { admin: true });
      fireEvent.click(accountButton("アカウントメニュー"));
      const trigger = accountButton("アカウントメニュー");
      expect(
        document
          .getElementById(trigger.getAttribute("aria-controls")!)!
          .querySelector("p"),
      ).toHaveTextContent("bob@example.com でログイン中（管理者）");
    });

    it("stays open when a theme is chosen", () => {
      renderShell();
      fireEvent.click(accountButton());
      fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
      expect(accountButton()).toHaveAttribute("aria-expanded", "true");
    });

    it("closes on Escape and returns the focus to the button", () => {
      renderShell();
      fireEvent.click(accountButton());
      const dark = screen.getByRole("radio", { name: "Dark" });
      dark.focus();
      fireEvent.keyDown(dark, { key: "Escape" });
      expect(accountButton()).toHaveAttribute("aria-expanded", "false");
      expect(accountButton()).toHaveFocus();
    });

    it("closes on a click outside, not inside", () => {
      renderShell();
      fireEvent.click(accountButton());
      fireEvent.pointerDown(screen.getByRole("radiogroup"));
      expect(accountButton()).toHaveAttribute("aria-expanded", "true");
      fireEvent.pointerDown(screen.getByText("Outside"));
      expect(accountButton()).toHaveAttribute("aria-expanded", "false");
    });

    it("closes when the page changes", () => {
      const { rerender, shell } = renderShell();
      fireEvent.click(accountButton());
      pathname = "/tasks/new";
      rerender(shell);
      expect(accountButton()).toHaveAttribute("aria-expanded", "false");
    });

    it("closes when the sidebar closes", () => {
      renderShell();
      fireEvent.click(accountButton());
      fireEvent.click(screen.getByRole("button", { name: "Close sidebar" }));
      expect(accountButton()).toHaveAttribute("aria-expanded", "false");
    });
  });

  describe("sidebar toggle", () => {
    it("closes and opens the sidebar, on <html> and in the cookie", () => {
      renderShell();
      const close = screen.getByRole("button", { name: "Close sidebar" });
      expect(close).toHaveAttribute("aria-controls", "sidebar");
      expect(close).toHaveAttribute("aria-expanded", "true");

      fireEvent.click(close);
      expect(document.documentElement).toHaveClass("sidebar-collapsed");
      expect(document.cookie).toContain("sidebar=collapsed");

      fireEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
      expect(document.documentElement).not.toHaveClass("sidebar-collapsed");
      expect(document.cookie).not.toContain("sidebar=collapsed");
    });

    it("moves the focus to the other button", () => {
      renderShell();
      const close = screen.getByRole("button", { name: "Close sidebar" });
      const open = screen.getByRole("button", { name: "Open sidebar" });
      close.focus();
      fireEvent.click(close);
      expect(open).toHaveFocus();
      fireEvent.click(open);
      expect(close).toHaveFocus();
    });

    it("toggles on Ctrl+B, but not while typing", () => {
      renderShell();
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
      expect(document.documentElement).toHaveClass("sidebar-collapsed");

      const input = document.createElement("input");
      document.body.append(input);
      fireEvent.keyDown(input, { key: "b", ctrlKey: true });
      expect(document.documentElement).toHaveClass("sidebar-collapsed");
      input.remove();

      fireEvent.keyDown(window, { key: "b", metaKey: true });
      expect(document.documentElement).not.toHaveClass("sidebar-collapsed");
    });

    it("names the shortcut in the tooltip", () => {
      renderShell("ja");
      expect(
        screen.getByRole("button", { name: "サイドバーを閉じる" }),
      ).toHaveAttribute(
        "title",
        expect.stringMatching(/^サイドバーを閉じる \((⌘B|Ctrl\+B)\)$/),
      );
    });
  });

  describe("SidebarResizer", () => {
    function separator() {
      return screen.getByRole("separator", { name: "Sidebar width" });
    }

    it("is a window splitter with the current width", () => {
      renderShell("en", { initial: { collapsed: false, width: 320 } });
      expect(separator()).toHaveAttribute("aria-valuenow", "320");
      expect(separator()).toHaveAttribute("aria-valuemin", "200");
      expect(separator()).toHaveAttribute("aria-valuemax", "400");
      expect(separator()).toHaveAttribute("aria-controls", "sidebar");
      expect(separator()).toHaveAttribute("tabindex", "0");
    });

    it("moves by 16px with the arrow keys and to the limits with Home and End", () => {
      renderShell();
      fireEvent.keyDown(separator(), { key: "ArrowRight" });
      expect(separator()).toHaveAttribute("aria-valuenow", "272");
      expect(
        document.documentElement.style.getPropertyValue("--sidebar-width"),
      ).toBe("272px");
      expect(document.cookie).toContain("sidebar-width=272");

      fireEvent.keyDown(separator(), { key: "ArrowLeft" });
      fireEvent.keyDown(separator(), { key: "ArrowLeft" });
      expect(separator()).toHaveAttribute("aria-valuenow", "240");

      fireEvent.keyDown(separator(), { key: "Home" });
      expect(separator()).toHaveAttribute("aria-valuenow", "200");
      fireEvent.keyDown(separator(), { key: "ArrowLeft" });
      expect(separator()).toHaveAttribute("aria-valuenow", "200");
      fireEvent.keyDown(separator(), { key: "End" });
      expect(separator()).toHaveAttribute("aria-valuenow", "400");
    });

    it("goes back to 256px on a double click and forgets the saved width", () => {
      renderShell("en", { initial: { collapsed: false, width: 360 } });
      fireEvent.doubleClick(separator());
      expect(separator()).toHaveAttribute("aria-valuenow", "256");
      expect(document.cookie).not.toContain("sidebar-width");
    });

    it("closes the sidebar on Enter", () => {
      renderShell();
      fireEvent.keyDown(separator(), { key: "Enter" });
      expect(document.documentElement).toHaveClass("sidebar-collapsed");
    });

    it("follows a drag and saves when it ends", async () => {
      vi.stubGlobal(
        "requestAnimationFrame",
        (callback: FrameRequestCallback) => {
          callback(0);
          return 1;
        },
      );
      renderShell();
      fireEvent.pointerDown(separator(), {
        button: 0,
        clientX: 256,
        pointerId: 1,
      });
      expect(document.documentElement).toHaveClass("sidebar-resizing");
      await act(async () => {
        fireEvent.pointerMove(separator(), { clientX: 316, pointerId: 1 });
      });
      expect(separator()).toHaveAttribute("aria-valuenow", "316");
      expect(document.cookie).not.toContain("sidebar-width");

      fireEvent.pointerUp(separator(), { clientX: 316, pointerId: 1 });
      expect(document.documentElement).not.toHaveClass("sidebar-resizing");
      expect(document.cookie).toContain("sidebar-width=316");
    });
  });
});
