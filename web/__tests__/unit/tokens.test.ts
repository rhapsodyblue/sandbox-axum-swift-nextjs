import {
  accessTokenExpiry,
  needsRefresh,
  tokenCookies,
  REFRESH_LEEWAY_MS,
} from "@/lib/auth/tokens";

function jwt(claims: object): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}.signature`;
}

describe("accessTokenExpiry", () => {
  it("reads exp in milliseconds", () => {
    expect(accessTokenExpiry(jwt({ exp: 1_800_000_000 }))).toBe(
      1_800_000_000_000,
    );
  });

  it("returns null for tokens it cannot read", () => {
    expect(accessTokenExpiry("not-a-jwt")).toBeNull();
    expect(accessTokenExpiry("a.!!!.c")).toBeNull();
    expect(accessTokenExpiry(jwt({ sub: "user" }))).toBeNull();
  });
});

describe("needsRefresh", () => {
  const now = 1_800_000_000_000;

  it("refreshes without an access token", () => {
    expect(needsRefresh(undefined, now)).toBe(true);
  });

  it("refreshes an unreadable token", () => {
    expect(needsRefresh("garbage", now)).toBe(true);
  });

  it("refreshes within the leeway before expiry", () => {
    expect(
      needsRefresh(jwt({ exp: (now + REFRESH_LEEWAY_MS - 1000) / 1000 }), now),
    ).toBe(true);
  });

  it("keeps a token with more time left", () => {
    expect(
      needsRefresh(jwt({ exp: (now + REFRESH_LEEWAY_MS + 1000) / 1000 }), now),
    ).toBe(false);
  });
});

describe("tokenCookies", () => {
  it("stores both tokens in httpOnly cookies with their lifetimes", () => {
    const cookies = tokenCookies({
      accessToken: "a",
      refreshToken: "r",
      expiresIn: 900,
    });
    expect(cookies).toEqual([
      {
        name: "access_token",
        value: "a",
        options: expect.objectContaining({ httpOnly: true, maxAge: 900 }),
      },
      {
        name: "refresh_token",
        value: "r",
        options: expect.objectContaining({
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 2_592_000,
        }),
      },
    ]);
  });
});
