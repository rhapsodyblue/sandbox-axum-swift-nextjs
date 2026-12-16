import { logInWithPassword, type PasswordSignIn } from "@/lib/auth/log-in";

const tokens = {
  accessToken: "a",
  refreshToken: "r",
  tokenType: "Bearer" as const,
  expiresIn: 900,
  user: {
    id: "00000000-0000-0000-0000-000000000001",
    email: "alice@example.com",
    displayName: "Alice",
    role: "USER" as const,
  },
};

const respond =
  (result: Awaited<ReturnType<PasswordSignIn>>): PasswordSignIn =>
  async () =>
    result;

describe("logInWithPassword", () => {
  it("checks both fields before calling the API", async () => {
    const signIn = vi.fn<PasswordSignIn>();
    await expect(logInWithPassword(" ", "", signIn)).resolves.toEqual({
      kind: "failed",
      fieldErrors: {
        email: "Email address is required",
        password: "Password is required",
      },
    });
    expect(signIn).not.toHaveBeenCalled();
  });

  it("returns the tokens", async () => {
    await expect(
      logInWithPassword(
        "alice@example.com",
        "password",
        respond({ data: tokens, response: { status: 200 } }),
      ),
    ).resolves.toEqual({ kind: "loggedIn", tokens });
  });

  it("shows the API's message for wrong credentials", async () => {
    const outcome = await logInWithPassword(
      "alice@example.com",
      "nope",
      respond({
        error: { error: "Try another email address or password." },
        response: { status: 401 },
      }),
    );
    expect(outcome).toEqual({
      kind: "failed",
      fieldErrors: {},
      error: "Try another email address or password.",
    });
  });

  it("puts the API's validation issues on their fields", async () => {
    const outcome = await logInWithPassword(
      "x",
      "y",
      respond({
        error: {
          error: "Request validation failed",
          issues: [{ path: "email", message: "Email address is required" }],
        },
        response: { status: 400 },
      }),
    );
    expect(outcome).toEqual({
      kind: "failed",
      fieldErrors: { email: "Email address is required" },
    });
  });

  it("explains server errors and unreachable servers", async () => {
    await expect(
      logInWithPassword("a", "b", respond({ response: { status: 500 } })),
    ).resolves.toMatchObject({
      error: "The server ran into a problem. Please try again.",
    });
    await expect(
      logInWithPassword("a", "b", async () => {
        throw new TypeError("fetch failed");
      }),
    ).resolves.toMatchObject({
      error: "Could not reach the server. Check your connection and try again.",
    });
  });
});
