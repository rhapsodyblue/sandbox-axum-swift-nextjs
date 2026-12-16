import {
  clampSidebarWidth,
  isSidebarShortcut,
  parseSidebarState,
  saveSidebarState,
  SIDEBAR_WIDTH,
} from "@/lib/sidebar";

function clearCookies() {
  document.cookie = "sidebar=; Path=/; Max-Age=0";
  document.cookie = "sidebar-width=; Path=/; Max-Age=0";
}

describe("sidebar state", () => {
  afterEach(() => {
    clearCookies();
    document.body.innerHTML = "";
  });

  it("clamps widths to 200–400px in whole pixels", () => {
    expect(clampSidebarWidth(100)).toBe(200);
    expect(clampSidebarWidth(500)).toBe(400);
    expect(clampSidebarWidth(300.6)).toBe(301);
    expect(clampSidebarWidth(Number.NaN)).toBe(SIDEBAR_WIDTH.default);
  });

  it("reads the cookies, defaulting to open and 256px", () => {
    expect(parseSidebarState(undefined, undefined)).toEqual({
      collapsed: false,
      width: 256,
    });
    expect(parseSidebarState("collapsed", "320")).toEqual({
      collapsed: true,
      width: 320,
    });
    expect(parseSidebarState("open", "999").width).toBe(256);
    expect(parseSidebarState(undefined, "abc").width).toBe(256);
  });

  it("saves only what differs from the defaults", () => {
    saveSidebarState({ collapsed: true, width: 320 });
    expect(document.cookie).toContain("sidebar=collapsed");
    expect(document.cookie).toContain("sidebar-width=320");

    saveSidebarState({ collapsed: false, width: 256 });
    expect(document.cookie).not.toContain("sidebar");
  });

  it("takes Ctrl+B / ⌘B, but not while typing, with other keys, or in a dialog", () => {
    const key = (
      init: KeyboardEventInit,
      target: EventTarget = document.body,
    ) => {
      const event = new KeyboardEvent("keydown", { key: "b", ...init });
      Object.defineProperty(event, "target", { value: target });
      return isSidebarShortcut(event);
    };
    expect(key({ ctrlKey: true })).toBe(true);
    expect(key({ metaKey: true, key: "B" })).toBe(true);
    expect(key({})).toBe(false);
    expect(key({ ctrlKey: true, shiftKey: true })).toBe(false);
    expect(key({ ctrlKey: true, repeat: true })).toBe(false);
    expect(key({ ctrlKey: true }, document.createElement("input"))).toBe(false);

    document.body.innerHTML = "<dialog open></dialog>";
    expect(key({ ctrlKey: true })).toBe(false);
  });
});
