import { loginRedirect, sanitizeReturnTo } from "@/lib/auth/return-to";

describe("sanitizeReturnTo", () => {
  it.each([
    ["/tasks/1?x=1", "/tasks/1?x=1"],
    [undefined, "/"],
    ["https://evil.example/", "/"],
    ["//evil.example/", "/"],
    ["/\\evil.example", "/"],
    ["/tasks\u0000", "/"],
    ["/login", "/"],
    ["/login?returnTo=/x", "/"],
  ])("%s → %s", (value, expected) => {
    expect(sanitizeReturnTo(value)).toBe(expected);
  });
});

describe("loginRedirect", () => {
  const url = (path: string) => new URL(path, "http://localhost:3005");

  it("lets requests with a session through", () => {
    expect(loginRedirect(url("/tasks/1"), "active")).toBeNull();
  });

  it("lets the login page through without a session", () => {
    expect(loginRedirect(url("/login?reason=expired"), "none")).toBeNull();
    expect(loginRedirect(url("/login"), "expired")).toBeNull();
  });

  it("sends other pages to the login page with the page to return to", () => {
    expect(loginRedirect(url("/tasks/1?tab=x"), "none")).toEqual({
      pathname: "/login",
      search: "?returnTo=%2Ftasks%2F1%3Ftab%3Dx",
    });
    expect(loginRedirect(url("/"), "none")).toEqual({
      pathname: "/login",
      search: "",
    });
  });

  it("adds the expired notice when the refresh token was rejected", () => {
    expect(loginRedirect(url("/"), "expired")).toEqual({
      pathname: "/login",
      search: "?reason=expired",
    });
  });
});
