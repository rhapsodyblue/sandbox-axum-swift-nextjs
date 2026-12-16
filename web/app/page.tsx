import { Suspense } from "react";
import { cookies } from "next/headers";
import { createApiClient } from "@/lib/api/client";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/tokens";

// Phase 0 status page: shows that the server reaches the API with the access
// token from the cookies. Replaced by the task list in Phase 2.

async function ApiStatus() {
  const api = createApiClient();
  const health = await api.GET("/health").catch(() => null);
  return (
    <p data-testid="api-health">API: {health?.data?.status ?? "unreachable"}</p>
  );
}

async function CurrentUser() {
  const accessToken = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  if (!accessToken) return <p data-testid="current-user">Not signed in</p>;
  const { data, response } = await createApiClient(accessToken).GET("/auth/me");
  if (!data)
    return <p data-testid="current-user">Not signed in ({response.status})</p>;
  return (
    <p data-testid="current-user">
      Signed in as {data.email ?? data.displayName}
    </p>
  );
}

export default function Home() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Task Manager</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <ApiStatus />
        <CurrentUser />
      </Suspense>
    </main>
  );
}
