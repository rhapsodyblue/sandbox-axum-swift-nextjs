import { fireEvent, screen } from "@testing-library/react";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { renderIn } from "@/test/render";

describe("ThemeSwitcher", () => {
  beforeEach(() => {
    document.cookie = "theme=; Path=/; Max-Age=0";
    document.documentElement.className = "";
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it("is a radio group with the saved choice checked", () => {
    renderIn("ja", <ThemeSwitcher initial="light" />);
    expect(
      screen.getByRole("radiogroup", { name: "テーマ" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "ライト" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("radio", { name: "ライト" })).toHaveAttribute(
      "tabindex",
      "0",
    );
    expect(screen.getByRole("radio", { name: "システム" })).toHaveAttribute(
      "tabindex",
      "-1",
    );
  });

  it("applies and saves a choice", () => {
    renderIn("en", <ThemeSwitcher initial="system" />);
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(document.cookie).toContain("theme=dark");

    fireEvent.click(screen.getByRole("radio", { name: "System" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.cookie).not.toContain("theme=");
  });

  it("moves the choice with the arrow keys", () => {
    renderIn("en", <ThemeSwitcher initial="dark" />);
    fireEvent.keyDown(screen.getByRole("radio", { name: "Dark" }), {
      key: "ArrowRight",
    });
    expect(screen.getByRole("radio", { name: "System" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("radio", { name: "System" })).toHaveFocus();
  });
});
