import { createRefresher, type RefreshResult } from "@/lib/auth/refresh";

const pair = (n: number): RefreshResult => ({
  kind: "refreshed",
  tokens: {
    accessToken: `access-${n}`,
    refreshToken: `refresh-${n}`,
    expiresIn: 900,
  },
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("createRefresher", () => {
  it("sends one request for concurrent calls with the same token", async () => {
    const response = deferred<RefreshResult>();
    const request = vi.fn(() => response.promise);
    const refresh = createRefresher(request);

    const calls = Array.from({ length: 5 }, () => refresh("refresh-0"));
    response.resolve(pair(1));

    await expect(Promise.all(calls)).resolves.toEqual(Array(5).fill(pair(1)));
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("gives late calls with the old token the same result within the window", async () => {
    let time = 0;
    const request = vi.fn(async () => pair(1));
    const refresh = createRefresher(request, {
      now: () => time,
      reuseWindowMs: 30_000,
    });

    await refresh("refresh-0");
    time = 29_999;
    await expect(refresh("refresh-0")).resolves.toEqual(pair(1));
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("asks the API again after the window", async () => {
    let time = 0;
    const request = vi.fn(async () => pair(1));
    const refresh = createRefresher(request, {
      now: () => time,
      reuseWindowMs: 30_000,
    });

    await refresh("refresh-0");
    time = 30_000;
    await refresh("refresh-0");
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("keeps different tokens apart", async () => {
    const request = vi.fn(async (token: string) =>
      pair(Number(token.split("-")[1]) + 1),
    );
    const refresh = createRefresher(request);

    await expect(refresh("refresh-0")).resolves.toEqual(pair(1));
    await expect(refresh("refresh-5")).resolves.toEqual(pair(6));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("remembers rejections so a dead token is not sent again", async () => {
    const request = vi.fn(async (): Promise<RefreshResult> => ({
      kind: "rejected",
    }));
    const refresh = createRefresher(request);

    await refresh("refresh-0");
    await expect(refresh("refresh-0")).resolves.toEqual({ kind: "rejected" });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not remember failures, so the next call retries", async () => {
    const request = vi
      .fn<(token: string) => Promise<RefreshResult>>()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(pair(1));
    const refresh = createRefresher(request);

    await expect(refresh("refresh-0")).resolves.toEqual({
      kind: "unavailable",
    });
    await expect(refresh("refresh-0")).resolves.toEqual(pair(1));
    expect(request).toHaveBeenCalledTimes(2);
  });
});
