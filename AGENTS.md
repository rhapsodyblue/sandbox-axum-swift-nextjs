# Agent guidance

## Documentation maintenance

- Keep `README.md` (how to run things) and this file (how the code is organized and why) in sync with the code. Update them in the same change that makes them stale.
- All comments and strings in source code are in English.

## Project overview

A task management demo with the same CRUD features and a similar (simple) UI as `sandbox-nextjs`, `sandbox-bun-hono-react-router`, `sandbox-rails-hotwire`, and `sandbox-rails-vuejs-inertia`, built as a monorepo:

- `api/`: Rust API with axum, Toasty (ORM), and PostgreSQL.
- `ios/`: SwiftUI iOS app (XcodeGen project, local `TaskKit` Swift package).
- `web/`: Next.js web app. It calls the API from the server only (a backend for the frontend); the browser never sees the tokens.
- `openapi/openapi.yaml`: the hand-written API contract.

### Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Monorepo scaffold, Compose, API skeleton (`/api/health`), OpenAPI contract, Toasty capability checks | Done |
| 1 | Task CRUD API with Toasty (no authentication) | Done |
| 2 | SwiftUI CRUD app against the Phase 1 API | Done |
| 3 | Self-issued authentication (email + password) on both sides, task ownership, admin role | Done |
| 4 | CI, Git hooks, accessibility, docs | Done |
| 5 | Japanese localization, Privacy Manifest | Done |
| 6 (optional) | Sign in with Apple, passkeys | |
| Web 0 | Next.js scaffold, `web` Compose service, API types from the contract, token cookies and refresh in `proxy.ts` | Done |
| Web 1 | Web log in and log out, session handling, sidebar, theme switch, Japanese | Done |
| Web 2 | Web task CRUD screens (design system, Japanese, light / dark theme) | Done |
| Web 3 | The design system's latest AppShell: account menu, sidebar that closes and resizes | Done |
| Web 4 | Web code checks in Git hooks and CI, docs | Done |

Specs shared with the other sandboxes:

- Task fields `id`, `title`, `description`, `status`, `priority`, `dueDate`, `createdAt`, `updatedAt`. The UI edits only title, description, and status.
- `status` is `TODO` / `IN_PROGRESS` / `DONE`, labeled "To do" / "In progress" / "Done".
- The title is trimmed, then required with 1–200 characters. The description is optional, with at most 2000 characters (as in the Rails sandboxes). Status is set only after creating (the iOS app: on the edit sheet).
- Users see only their own tasks; admins see every task. Other users' tasks return 404 like missing ones.
- Visible texts follow `sandbox-rails-hotwire` ("Create and manage your tasks.", "No tasks yet", "Delete “X”? This action cannot be undone.", "Task not found.", ...).

### Authentication and authorization

The API issues its own tokens, so Sign in with Apple and passkeys can be added later as extra sign-in methods:

- Tables: `users` (id, display_name, role `USER` / `ADMIN`), `user_identities` (key `(provider, subject)`, user_id, email; `provider` is `password` now, `apple` later), `password_credentials` (user_id, argon2id PHC string), `refresh_tokens` (SHA-256 of the token, `family_id`, `expires_at`, `used_at`, `revoked_at`). Later `passkey_credentials`.
- One endpoint per sign-in method (`POST /api/auth/password`; later `/api/auth/apple`, `/api/auth/passkey/*`). Each ends in the same `auth::tokens::issue_tokens(db, keys, user, family)`.
- Access token: HS256 JWT, 15 minutes, `sub` = user ID, fixed `iss` / `aud`, signed with `JWT_SECRET`. It carries no role.
- Refresh token: 32 random bytes (base64url), 30 days, single use. `POST /api/auth/refresh` claims it with a conditional `UPDATE ... WHERE used_at IS NULL` (only one concurrent refresh wins) and issues a new pair in the same family. Presenting a used token again revokes the whole family (reuse detection), so the user signs in again. `POST /api/auth/logout` revokes the family and always returns 204.
- `auth::CurrentUser { id, role }` is an axum extractor: it verifies the bearer token, then loads the user, so role changes apply to the next request and deleted users are rejected at once. Task code and authorization see only `CurrentUser`, never how the user signed in.
- `Task::visible_to(db, user)` / `Task::is_visible_to(user)` are the single authorization rule: admins see and change every task; users only their own. Other users' tasks are 404 "Task not found", like missing ones. The owner is set from the token on create; `ownerId` is neither accepted nor returned.
- 401 bodies follow the Hono backend ("Bearer access token required", "Invalid or expired access token") plus `WWW-Authenticate: Bearer`. A failed sign-in is 401 "Try another email address or password." (the Rails wording) for unknown emails and wrong passwords alike; unknown emails are verified against a dummy hash so timing does not reveal accounts.
- No sign-up, password reset, or rate limiting (as in the Rails sandboxes, which have no sign-up either). Create users with the `users` binary (README).

## Runtime and dependencies

- Everything for the API runs in Docker Compose; the host needs no Rust toolchain. `api/Dockerfile.dev` (pinned `rust:1.100-bookworm`, plus rustfmt, clippy, and `cargo-watch`) is the development and test image.
- Compose services:
  - `api`: `cargo watch` rebuilds and restarts the API on changes. Port 3004 on the host, 3000 in the container.
  - `postgres`: PostgreSQL 17, host port 5436, database `sandbox_axum_swift_nextjs_development`.
  - `postgres-test` (profile `test`): throwaway database on tmpfs, no host port.
  - `openapi`: Swagger UI on host port 8082. Its nginx template (`docker/openapi.conf.template`, copied from `sandbox-bun-hono-react-router`) proxies `/api/` to `api:3000`, so the contract's relative `servers.url: /api` works without CORS.
  - `test` (profile `test`): runs `cargo test` with the given arguments against `postgres-test`.
  - `web`: `pnpm install && pnpm dev` (`web/Dockerfile.dev`: Node 26 and pnpm). Port 3005 on the host, 3000 in the container. It mounts the whole repository at `/app` (so `api:types` can read `openapi/`), with `node_modules` and `.next` in named volumes (`web_node_modules`, `web_next`). `API_BASE_URL` is `http://api:3000/api`.
- The cargo registry, git checkouts, and `api/target` live in named volumes (`cargo_registry`, `cargo_git`, `api_target`), so Linux build artifacts never land in the bind mount.
- Environment: `PORT`, `LOG_LEVEL` (an `EnvFilter` directive, default `debug` in Compose and `info` otherwise), `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET` (at least 32 bytes; Compose sets a development-only default).

## API structure (`api/`)

- `src/main.rs`: reads `Config`, installs logging, connects to the database, applies pending migrations, and serves `app::router(state)` with graceful shutdown (Ctrl-C / SIGTERM).
- `src/lib.rs`: the library crate, so integration tests import `api::app` instead of starting a server.
- `src/app.rs`: `router(AppState)` builds the axum `Router`. Routes are nested under `/api` (`/api/health`, `/api/auth` from `auth::routes()`, `/api/tasks` from `tasks::routes()`). Unknown routes return JSON `{ "error": "Not Found" }` with 404 (the Hono wording). Middleware: `SetRequestIdLayer` (UUID `X-Request-ID` unless the client sent one), `PropagateRequestIdLayer` (echoes it in the response), and `TraceLayer`.
- `src/config.rs`: `Config::from_env()` (`PORT`, `LOG_LEVEL`, `DATABASE_URL`, `JWT_SECRET`).
- `src/users/`: `model.rs` (`User`, `UserRole`, `UserIdentity`, `PasswordCredential`), `password.rs` (argon2id on the blocking pool, `normalize_email`, length limits), and `mod.rs` (`create_password_user` in one transaction, `find_password_identity`, `email_of`, `set_role`).
- `src/auth/`: `model.rs` (`RefreshToken`), `tokens.rs` (`TokenKeys`, `issue_tokens`, `TokenResponse` / `UserResponse`), `current_user.rs` (`CurrentUser` extractor), `handlers.rs` (`signInWithPassword`, `refreshTokens`, `signOut`, `getCurrentUser`).
- `src/bin/users.rs`: `seed` (alice@example.com / bob@example.com with the password `password`, plus the Rails sandboxes' sample tasks; idempotent), `create`, `grant-admin`, `revoke-admin`.
- `src/state.rs`: `AppState { db, tokens }` (`tokens` is the `Arc<TokenKeys>`). `toasty::Db` is a cheap clone of the pool handle; handlers clone it because Toasty's `exec` takes `&mut`.
- `src/db.rs`: `models()` (the model set; add new models here), `connect(url)`, the embedded `MIGRATIONS`, and `migrate(&db)`.
- `src/bin/toasty.rs`: Toasty's migration CLI (`toasty-cli`) configured for `db/`. See Migrations.
- `src/error.rs`: `AppError` and the JSON error bodies:
  - `NotFound(message)` → 404 `{ error }` (tasks use "Task not found").
  - `MalformedJson` → 400 `{ "error": "Malformed JSON in request body" }`.
  - `Validation(issues)` → 400 `{ "error": "Request validation failed", "issues": [{ path, message }] }`.
  - `Internal { kind }` → 500 `{ "error": "Internal Server Error" }`. `From<toasty::Error>` maps to it; only a classification (`db.connection_pool`, `db.driver_operation_failed`, ...) is logged as `error_kind`, never the message.
- `src/json.rs`: `JsonBody` extractor. It parses the body as `serde_json::Value` (any content type) and rejects invalid JSON with `MalformedJson`. Handlers validate the `Value` themselves so every field issue is reported at once and the body is never echoed.
- `src/tasks/`:
  - `model.rs`: the Toasty `Task` model plus `TaskStatus` / `TaskPriority` (string-label `Embed` enums in `VARCHAR(20)` columns). `priority` defaults to `MEDIUM` and `due_date` to `NULL`; neither is editable through the API.
  - `validation.rs`: `parse_create` / `parse_update` turn the JSON `Value` into `CreateTask` / `UpdateTask` or `AppError::Validation`. Unknown keys are ignored (`status` on create too), the title is trimmed and counted in characters (like `char_length`), the description is not trimmed, `description: null` clears it on update only. Messages follow the Hono sandbox ("Title is required", "Title must be 200 characters or fewer", ...). Unit tests live in the module.
  - `response.rs`: `TaskResponse`, the only serialization of a task (camelCase, explicit fields, so new columns are never exposed implicitly). Timestamps are UTC RFC 3339 with milliseconds (`2026-12-02T12:00:00.123Z`), like `toISOString()` in the JavaScript sandboxes.
  - `handlers.rs`: `list_tasks` (newest first), `get_task`, `create_task` (201), `update_task` (partial; validates the body before looking up the task, as the Hono handler chain does), `delete_task` (204). Path IDs that are not UUIDs are 404 "Task not found", not validation errors.
  - `mod.rs`: `routes()`.
- `src/logging.rs`: JSON lines to stdout (`tracing-subscriber`). `TraceLayer` writes one INFO line per response with `status` and `latency`, plus the request span (`method`, `path` without the query string, `request_id`). Do not log raw error messages, request bodies, or query strings: they can contain secrets.
- `tests/`: integration tests. `tests/common/mod.rs` provides `TestApp::new()`, which creates a fresh database (`test_<uuid>`) on the `postgres-test` server, applies the migrations, and creates `TestApp::user` (alice@example.com), and wraps `app::router` for `tower::ServiceExt::oneshot` requests (`get`, `post`, `put`, `delete`, `create_task`) sent with that user's access token. `create_user(email, role)` adds users, `as_user(&user)` switches the caller, and `request_with_token` sends any or no token. `tests/auth.rs` covers the sign-in endpoints and token handling, `tests/authorization.rs` the task scoping. Tests therefore run in parallel without cleanup; the databases disappear with the tmpfs container (`docker compose --profile test down`). `TestApp::db` gives direct database access for constraint and error tests.
- `Cargo.toml` sets `unsafe_code = "forbid"` and clippy `all = warn`. `argon2` and `blake2` are optimized in dev builds, or each password hash takes seconds in tests. `jsonwebtoken` uses its pure-Rust backend (`rust_crypto`) without default features. CI-style checks run clippy with `-D warnings`.

## CI and Git hooks

- `.github/workflows/ci.yml` runs only when started by hand (`workflow_dispatch`, "Run workflow" in the Actions tab). The `pull_request` / `push` triggers are commented out in the file; restore them to run CI automatically. Jobs:
  - `api` (Ubuntu): builds `api/Dockerfile.dev`, then the same Compose commands as in development: `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, and the tests against `postgres-test` with `--locked`.
  - `openapi`: `openapi-spec-validator openapi/openapi.yaml`.
  - `web` (Ubuntu): builds `web/Dockerfile.dev`, then in the `web` container: `pnpm install --frozen-lockfile`, `pnpm run api:types` followed by `git diff --exit-code` on `web/lib/api/schema.d.ts` (the committed types match the contract), type check, ESLint, Prettier, Vitest, and `next build`.
  - `ios` (macOS, the runner's default Xcode): `swift format lint --strict`, `swift test` for TaskKit, `xcodegen generate`, then `xcodebuild test` (unit, UI, and accessibility tests) on the first iPhone simulator of the newest iOS runtime. The result bundle is uploaded when it fails.
- `.github/dependabot.yml`: Cargo (`/api`, except Toasty, which is pinned and upgraded deliberately), npm (`/web`, without TypeScript and ESLint major versions; see Web structure), the two dev Dockerfiles, and GitHub Actions, weekly. Version update PRs are off (`open-pull-requests-limit: 0`); raise the limits to turn them on. Security updates follow the repository's Dependabot settings on GitHub.
- `.githooks/pre-commit` (enable with `git config core.hooksPath .githooks`): checks the formatting of staged files only: Rust with `cargo fmt --check` in the `api` container (or directly inside a container), Swift with `xcrun swift format lint --strict`, and files under `web/` with Prettier (`--check --ignore-unknown`) and ESLint (scripts only, `--no-warn-ignored`; warnings pass, as in `pnpm run lint`) in the `web` container. It does not fix files; the README lists the fix commands. Clippy, the web type check, and the tests are left to CI because they are slow.
- Swift formatting: `ios/.swift-format` (swift-format's defaults with 4-space indentation, 120 columns, and `ReplaceForEachWithForLoop` off). swift-format finds it from any file under `ios/`. Pass paths explicitly (zsh does not split a `$VAR` into several paths).

## OpenAPI contract

- `openapi/openapi.yaml` is ported from `sandbox-bun-hono-react-router` and edited by hand. Keep it aligned with the handlers. The API generates nothing from it; the web app generates its TypeScript types from it (`pnpm run api:types` → `web/lib/api/schema.d.ts`, committed). Regenerate them after every edit.
- Differences from the Hono contract: the `/auth/*` endpoints (Hono uses Keycloak), no 403 / 503 responses (no policy engine or external identity provider), `id` is `format: uuid` (a non-UUID id returns 404), and `description` has `maxLength: 2000`.
- Messages and status codes of the task endpoints follow the Hono backend.
- Validate it with `openapi-spec-validator` (for example in a `python` container) after edits.

## Web structure (`web/`)

- Next.js 16 (App Router, without `cacheComponents`), React 19, TypeScript 5, Tailwind CSS 4, pnpm. Reference project: `sandbox-nextjs` (configuration, CSP headers, Cache Components notes). Unlike it, this app has no database: every read and write goes through the API.
- Tooling versions: TypeScript stays on 5.x and ESLint on 9.x, because `eslint-config-next` and its plugins (and `openapi-typescript`) do not accept TypeScript 7 or ESLint 10 yet; `pnpm peers check` must stay clean. Node 26 no longer ships corepack, so the image installs pnpm with npm.
- `lib/api/client.ts`: `createApiClient(accessToken?)`, an `openapi-fetch` client typed by `lib/api/schema.d.ts`, with `cache: "no-store"`. It imports `server-only`: the browser never calls the API, so the API needs no CORS.
- `web/AGENTS.md` is written by `next dev` (Next.js points agents to the docs bundled in `node_modules/next/dist/docs/`, which match the installed version). It is committed so the tree stays clean; do not edit it by hand.
- `cacheComponents` is off: every page depends on the request (session cookies, and the root layout's `<html lang>` and theme class), so there is no static shell to keep, and Cache Components would require each of those reads inside `<Suspense>`.
- Routes: `app/layout.tsx` (root: `<html lang>`, theme class and script, `LocaleProvider`), `app/login/page.tsx` (no sidebar), `app/not-found.tsx` ("Page not found", no sidebar), and the `app/(app)/` route group for logged-in pages, whose `layout.tsx` renders the sidebar: `page.tsx` (the task list), `tasks/new`, `tasks/[id]`, `tasks/[id]/edit`, and `tasks/[id]/not-found.tsx` ("Task not found." for missing tasks and other users' tasks, which the API answers with 404 alike). `loading.tsx` shows the design system's Skeleton in a card while a page loads.
- Errors: `app/(app)/error.tsx` (a page failed: beside the sidebar) and `app/error.tsx` (a layout failed, for example the sidebar's `GET /auth/me` while the API is down: without it) both render `PageError`, "An unexpected error occurred. Please try again." with Retry (`router.refresh()` and `reset()`, so the Server Components ask the API again). Only the root `not-found.tsx` may export metadata; the task pages' `generateMetadata` titles a missing task "Task not found".
- UI primitives: `lib/ui.ts` holds the design system's Tailwind class sets for buttons (`button(variant, size)`: `default` gradient, `outline`, `ghost`, `destructiveSolid`; `lg` is 36px, add `min-w-20` for the design system's `action`), fields, cards, and the back link (`BACK_LINK`, the design system's Link), copied from sandbox-rails-api-vuejs (itself from the kmp web app); `app/styles/theme.css` holds the tokens (`:root` and `:root.dark`) from the same place, with the status colors `neutral-*`, `attention-*`, `positive-*`. There is no shadcn/ui or tailwind-merge: pick a variant or size instead of overriding classes. Components: `components/layout/` (`Sidebar`, `SidebarProvider`, `SidebarToggle`, `SidebarResizer`, `AccountMenu`, `ThemeSwitcher`, `AppMark`, `PageContent` (1120px, or 768px with `narrow`), `PageHeader` (title, subtitle, main action; no eyebrow), `BackLink`, `PageError`, `InlineScript`), `components/ui/` (`AlertMessage`, `ErrorMessage` (with Retry), `FieldError` + `invalid()`, `ConfirmDialog`, `LoadingSkeleton`), `components/tasks/`, `components/auth/login-form.tsx`. Icons: `lucide-react`, `aria-hidden`.
- Design system (Webアプリ, 2026-12-16) details these follow: the list is a Table in a card whose whole row opens the task (the title link's `::after`; hover `sidebar-accent`, keyboard focus rings the row, the delete button sits above the link); the EmptyState heading is 600 and its icon in the text color, with an outlined New task; the AlertDialog (`ConfirmDialog`, a native modal `<dialog>`) has no footer band, an outlined Cancel focused first, a solid red confirm, and closes on a backdrop click; the Skeleton fill is `border`.
- Texts follow this repository's iOS app, which follows sandbox-rails-hotwire: "Welcome to Task Manager", "Sign in to create and manage your tasks.", "Email address", "Log in" / "Logging in…", "Log out" (ghost, never red). The account menu says "Logged in as EMAIL (admin)" like the design system and the iOS app (the user's choice, 2026-12-16; the iOS app followed on 2026-12-17); the Japanese is the same 「… でログイン中」. `<title>` is "Page · Task Manager".

### AppShell

- The design system's AppShell, ported from sandbox-rails-api-vuejs (its Phases 6 and 7). From 768px up a fixed sidebar of `--sidebar-width`; below that a top bar with the Tasks link and the account button at the right.
- `AccountMenu` (client, like Todoist's): the account button (avatar initial, email, chevrons) at the bottom of the sidebar opens a panel above it with "Logged in as EMAIL (admin)", the Theme label and `ThemeSwitcher`, and Log out (the `logOut` form). It is a disclosure, not `role="menu"` (it holds a radio group, so Tab moves through it). A click outside, Escape (focus back to the button), a page change (`usePathname`), and closing the sidebar close it; choosing a theme does not. The panel stays mounted with `hidden`, so the switcher keeps its choice. `Sidebar` (server) passes the user, the theme cookie, and the action.
- Closing and resizing: `SidebarProvider` (client, in `app/(app)/layout.tsx`) holds `{ collapsed, width }`, writes them to `<html>` (the `sidebar-collapsed` class and `--sidebar-width`) and to the `sidebar` / `sidebar-width` cookies (defaults delete them), and listens for Ctrl+B / ⌘B (`isSidebarShortcut`: not while typing, with Alt or Shift, on repeat, or with a `dialog[open]`). The root layout renders the same class and variable from the cookies (`getSidebarState`, `lib/sidebar-server.ts`), so nothing jumps on load and no inline script is needed (rails keeps them in localStorage).
- `SidebarToggle`: the close button beside the app name and the open button fixed at the top left while closed (its wrapper shows it via the `sidebar-collapsed:` variant in `globals.css`); `aria-controls="sidebar"`, `aria-expanded`, and a tooltip with the shortcut (set after mount: the platform is unknown on the server). Toggling moves the focus to the other button when it was on the toggle or inside the closing sidebar. Only closing transitions `visibility` (slide out, then `invisible` so Tab skips it); opening shows the sidebar at once so the close button can take the focus.
- `SidebarResizer`: a WAI-ARIA window splitter on the sidebar's right edge (`role="separator"`, 200–400px, arrows ±16px, Home / End, Enter closes, double click back to 256px). Dragging previews once per animation frame and saves on release; `<html class="sidebar-resizing">` stops transitions and text selection meanwhile.

### Language

- English is the development language, Japanese the only translation. The language comes from `Accept-Language` (`negotiateLocale`, highest `q` first, English by default); there is no switcher. `lib/i18n/messages.ts` is a typed table keyed by the English text (a key without Japanese fails the type check); the Japanese follows the iOS app's String Catalog, which is canonical. `translator(locale)` gives `t`, `tParts` (markup around a value), and `translateMessage` (the API's English messages; unknown ones stay English).
- Server Components use `await getTranslator()` (`lib/i18n/server.ts`, cached per request); client components use `useTranslator()` under the root layout's `LocaleProvider`. Actions and `lib/` return English messages; components translate them when rendering.

### Tasks

- Reads: `lib/tasks/queries.ts` (server-only): `listTasks()` and `getTask(id)` (`cache()`d, so the page and its `generateMetadata` share one call; null on 404). A 401 ends the session (`sessionExpired()`: `/login?reason=expired`); other failures throw to the error page.
- Writes: Server Actions in `lib/actions/tasks.ts`: `createTask` and `updateTask` (bound to the ID) for `useActionState`, and `deleteTask(id, then)` (`"list"` redirects from the detail page, `"stay"` re-renders the list). They take the access token with `requireAccessToken()` instead of `requireUser()`: the API checks the token and the owner on every call anyway, and skipping `GET /auth/me` lets an unreachable API fail the action with a message on the form instead of the error page. A 404 on delete counts as deleted. Create and update `revalidatePath` and redirect to the task.
- `lib/tasks/task.ts` (shared by the form and the actions): the status labels, `validateTaskForm` (the API's rules and messages, counting code points), `descriptionOrNull` (a blank description is sent as null; the create body leaves it out), and `saveTask(values, send)`, which checks the values, calls the API, and maps the answer: 400 issues to their fields (another path to the form's message), 401 to `unauthorized`, 404 to the API's "Task not found", 5xx and network errors to the shared messages.
- `TaskForm` (client) checks the values in the browser before calling the action, keeps its fields controlled (React resets uncontrolled forms after an action, which would drop the text after a failure), links errors with `aria-invalid` / `aria-describedby="task_<field>_error"`, and shows "Saving…" while pending. The status select appears only when editing.
- `DeleteTaskButton` (the list's trash icon and the detail page's Delete) opens a `ConfirmDialog` ("Delete task?" / "Delete “X”? This action cannot be undone." / Delete task) and runs the action in a transition; failures ("The task could not be deleted. Please try again.") show above the list or in the detail card. Each dialog takes its IDs from `useId()`.
- `StatusBadge` reads "Status: To do" (the label after a visually hidden prefix). Japanese wording follows the design system's rule: buttons that open a form are 新規作成 / 編集 (`"New task (button)"`, `"Create task (empty state)"`, `"Edit task (button)"` in the table, English from its `english` map), the form's submit is 作成 / 保存, headings name the task (タスクを作成 / タスクを編集).

### Theme

- System (default), Light, or Dark in the account menu (`ThemeSwitcher`, a radio group: arrow keys move the choice). The choice is the `theme` cookie (not httpOnly; the switcher writes it; System deletes it), so the server renders `<html class="dark">` for Dark. For System, `THEME_SCRIPT` (`lib/theme.ts`, inline in `<head>`, allowed by the CSP's `'unsafe-inline'`) follows `prefers-color-scheme` before the first paint, and the switcher follows OS changes. `<html>` has `suppressHydrationWarning` because of that script.
- The script goes through `InlineScript` (Next.js's "Preventing flash before hydration" guide): `text/plain` when React renders it on the client (the root layout under an error page), where React would warn about a `<script>` tag and it would not run anyway.

### Logging in and out

- `logIn` (Server Action, `lib/actions/auth.ts`, used with `useActionState`): `logInWithPassword` (`lib/auth/log-in.ts`) checks both fields like the API (non-blank, the API's messages), calls `POST /auth/password`, and maps 400 issues to fields, 401 to the API's message ("Try another email address or password."), 5xx and network errors to the shared messages. On success it writes the token cookies and redirects to the sanitized `returnTo` (`lib/auth/return-to.ts`, from sandbox-nextjs). The email is kept after a failure; the password is not.
- `logOut` (Server Action, the account menu's form): `POST /auth/logout` with the refresh token (ignored when the API is unreachable), clears the cookies, redirects to `/login`.
- `proxy.ts` sends requests without a refresh cookie to `/login?returnTo=<path>`, and requests whose refresh was rejected to `/login?returnTo=<path>&reason=expired` (clearing the cookies), which shows "Your session has expired. Please log in again." until the next attempt (`loginRedirect`). `/login` itself stays public, and redirects to `returnTo` when the user is already logged in (unless `reason=expired`).
- `lib/auth/dal.ts`: `getCurrentUser()` (`GET /auth/me`, once per request with `cache()`; null on 401, throws on other failures) and `requireUser()` (redirects to `/login`, with `reason=expired` when a refresh cookie was present). Every logged-in page calls `requireUser()`; the `Sidebar` does too, and its account menu shows "(admin)" from the role in `/auth/me`. Task Server Actions call `requireAccessToken()` instead (Tasks). `sessionExpired()` sends to `/login?reason=expired`.

### Tokens and sessions

- The API's access token (JWT, 15 minutes) and refresh token (30 days, single use) live in two httpOnly cookies, `access_token` and `refresh_token` (`SameSite=Lax`, `Path=/`; `Secure` and the `__Host-` prefix when `APP_URL` is HTTPS). `lib/auth/tokens.ts` holds the names, options, and the expiry check; the access cookie expires with the token.
- `proxy.ts` refreshes before rendering, because Server Components cannot set cookies: when a refresh cookie exists and the access token is missing, unreadable, or expires within 60 seconds (`needsRefresh`, which reads `exp` without checking the signature; the API verifies tokens), it calls `POST /auth/refresh` and writes the new pair to the response (browser) and to `request.cookies` before `NextResponse.next({ request })` (the rest of this request). A 401 / 400 clears both cookies; a network or 5xx failure keeps them.
- Single-use refresh tokens: presenting a used refresh token again revokes the whole sign-in (the API's reuse detection), and one browser can send several requests with the same expiring cookies (navigation, prefetches, Server Actions). `createRefresher` (`lib/auth/refresh.ts`) therefore shares one API call among concurrent calls with the same token, and for 30 seconds after a success hands the same new pair to late requests that still carry the old token. Rejections are remembered too; failures are not, so the next request retries. Tokens are keyed by SHA-256. The state lives in the server process (one refresher on `globalThis`, so dev reloads keep it); running several web processes would need a shared store instead.
- Verified in Web 0 against the running API: 10 concurrent page requests with an expired access token sent exactly one refresh to the API and all rendered signed in with the same new cookies; a late request with the old refresh token got the same pair; the new refresh token kept working. Direct API calls showed why it matters: reusing a refresh token one after the other revokes the new one too (401), while the loser of a truly simultaneous race only gets 401 without revoking. The same check passed on a production build (`next build && next start`). Right after the dev server starts, requests that wait for the first compile can carry the same `Set-Cookie` twice (identical values; harmless); it does not happen once compiled or in production.

### Tests and checks

- Vitest (jsdom, globals) with Testing Library; `__tests__/unit/` covers the token helpers, the refresher (fake API calls and clock), `returnTo` and the login redirect, `logInWithPassword`, the language table, the task rules and `saveTask`'s mapping of the API's answers, and the WCAG contrast of the theme's text colors in both themes (`contrast.test.ts`, from sandbox-rails-api-vuejs; it reads `theme.css` in the Node environment); `__tests__/components/` the login form, the task form (client checks, API issues on fields with the text kept, form errors, Japanese), the delete button and its dialog, the status badge, the theme switcher, and the AppShell (`app-shell.test.tsx`: the account menu's opening and closing, the sidebar toggle with its focus moves and Ctrl+B, and the resizer's keys, double click, and drag); `unit/sidebar.test.ts` the sidebar state helpers and the shortcut filter. `usePathname` is mocked. Actions are passed as props; `lib/actions/*` are mocked because they import server-only modules. `test/render.tsx` has `renderIn(locale, ui)`, `test/dialog.ts` the `showModal()` / `close()` jsdom lacks. No E2E tests or Storybook (decided for this sandbox).
- Development-only console noise: React's performance tracks log "cannot have a negative time stamp" for a Server Component that calls `notFound()` or throws (`next dev` only; a production build logs nothing).
- ESLint (`eslint-config-next` + `eslint-config-prettier`), Prettier (defaults), and `next typegen && tsc --noEmit`. The generated `lib/api/schema.d.ts` is excluded from ESLint and Prettier.

## Toasty

Toasty (`=0.11.0`, features `postgresql`, `migration`, `jiff`) is the ORM. It is pre-1.0 and its minor releases break APIs, so the version is pinned exactly. Upgrade it in a dedicated change and run `tests/toasty_capabilities.rs` first.

`tests/toasty_capabilities.rs` pins down what the API relies on (Phase 0 spike, all verified on PostgreSQL 17):

| Capability | Result | How we use it |
| --- | --- | --- |
| UUID primary keys | `#[key] #[auto] id: toasty::stmt::Uuid` generates UUID v7 in the app (`UUID` column) | All tables |
| Timestamps | `#[auto] created_at` / `updated_at: jiff::Timestamp` become `TIMESTAMPTZ(6)`; `updated_at` is refreshed on every update; jiff serializes RFC 3339 with `Z` | Task / user timestamps |
| String enums | `#[derive(toasty::Embed)]` with `#[column(rename_all = "SCREAMING_SNAKE_CASE", type = varchar(20))]` on the enum stores `TODO` / `IN_PROGRESS` / `DONE` in a `VARCHAR(20)` column, not a PostgreSQL enum type | `Task.status` (and later `User.role`) |
| Composite uniqueness | No struct-level `#[unique(a, b)]` for models; a composite key `#[key(provider, subject)]` gives the same guarantee and a `get_by_provider_and_subject` lookup | `user_identities` |
| Relations | `#[belongs_to(key = owner_id, references = id)]` + `#[has_many(pair = owner)]` when the relation is not named after the model | `Task.owner` |
| Scoped, ordered queries | `Task::filter_by_owner_id(id).order_by(Task::fields().created_at().desc())`, `Task::all()` | `visible_to` |
| Not found | `get_by_*` returns an error with `is_record_not_found()` | 404 mapping |
| Transactions | `db.transaction()`; rolled back on drop, `commit()` to keep | Refresh-token rotation |
| Raw SQL | `toasty::sql::statement(..).bind(..)` returns affected rows; `toasty::sql::query` returns dynamic rows; PostgreSQL placeholders `$1` | Conditional updates, constraints |
| CHECK constraints | Not modeled by Toasty. Added with SQL, they are enforced | Hand-edited migrations |
| Foreign keys, column defaults | **Not generated.** Toasty emits neither `REFERENCES` nor `DEFAULT` | Hand-edited migrations |
| Constraint violations | Unique / CHECK violations surface as a generic driver error (`db error: ERROR: duplicate key ...`); there is no typed "unique violation" | Check for conflicts before inserting, treat the error as a fallback 500 / 409 |

### Migrations

- `api/db/` holds `history.toml`, `migrations/NNNN_<name>.sql`, and `snapshots/NNNN_snapshot.toml`. Commit all three.
- Workflow after changing a model (or adding one to `db::models()`):
  1. `docker compose run --rm api cargo run --bin toasty -- migration generate --name <name>`. It diffs `db::models()` against the latest snapshot (no database changes) and writes the next migration, snapshot, and history entry. It asks interactively when a drop + add could be a rename.
  2. Append what Toasty does not generate (CHECK constraints, foreign keys, extra indexes) to the new SQL file, each statement after a `-- #[toasty::breakpoint]` line. Keep CHECK constraints in sync with `src/tasks/validation.rs`.
  3. Restart the API (`cargo watch` does it): `db::migrate` applies pending migrations on startup.
- Checksums are off (Toasty's default), so editing the generated SQL is allowed. Never edit a migration that has already been applied anywhere; generate a new one.
- `db::MIGRATIONS` embeds the directory at compile time (`toasty::embed_migrations!("db")`). `MigrationSet::apply` records IDs in `__toasty_migrations` and runs each migration in its own transaction.
- `0001_add_users_and_auth.sql` first deletes existing tasks (they have no owner, and the NOT NULL `owner_id` cannot be added otherwise; this sandbox has only development data), then adds `users_role` and `user_identities_provider` CHECK constraints and `ON DELETE CASCADE` foreign keys from `tasks`, `user_identities`, `password_credentials`, and `refresh_tokens` to `users`.
- `0000_create_tasks.sql` adds `tasks_title_length` (1–200 characters), `tasks_description_length` (≤ 2000), `tasks_status`, `tasks_priority`, and `index_tasks_by_created_at` (list order) by hand.
- Reset the development database by removing the `postgres_data` volume (README). Avoid `docker compose down -v`: it also deletes the cargo caches.
- Gotcha: table order in generated SQL is not stable between runs. It does not matter for a migration generated once, but do not diff regenerated output.
- Gotcha: `push_schema` fails when the tables exist. The capability tests drop their own prefixed tables first, because the `postgres-test` container outlives a test run while it is up.

## iOS structure (`ios/`)

- Toolchain: Xcode 27, Swift 6 language mode with complete strict concurrency, iOS 26 deployment target (the app; the TaskKit package still supports iOS 18). `project.yml` (XcodeGen) is the source of truth; `TaskManager.xcodeproj` and `build/` are gitignored. Run `xcodegen generate` after editing `project.yml` or adding files.
- `Config/{Debug,Release}.xcconfig`: `API_BASE_URL` (written `http:/$()/...` because `//` starts an xcconfig comment). It reaches the app as the Info.plist key `APIBaseURL`. `NSAllowsLocalNetworking` permits plain HTTP to local hosts only (localhost, `.local`, IP addresses).
- `Packages/TaskKit/` (iOS 18 / macOS 15, so `swift test` runs on the Mac): everything except views.
  - `TaskItem.swift`: `TaskItem` (the API's task JSON), `TaskStatus` with the shared labels, `CreateTaskRequest`, and `UpdateTaskRequest`, whose `Field<Value>` tells "unchanged" (key omitted) apart from "set to nil" (`description: null` clears it).
  - `JSONCoding.swift`: ISO 8601 dates with milliseconds, as the API sends them.
  - `APIError.swift`: `validation([ValidationIssue])`, `unauthorized(message)`, `notFound`, `http(status:message:)`, `transport`, `decoding`, with `userMessage` for the UI.
  - `HTTPClient.swift`: URLSession JSON requests and the error mapping (400 with issues, 401, 404, others), shared by the API clients.
  - `TaskAPI.swift`: the protocol (`throws(APIError)`, typed throws). `HTTPTaskAPI` sends the access token from an `AccessTokenProvider`; on 401 it asks for a newer token once and retries, and a second 401 ends the session. `InMemoryTaskAPI` (actor) mirrors the server's rules for previews and UI tests (without ownership); its `Failures` make create, update, or delete throw a given `APIError` instead.
  - Authentication: `AuthModels.swift` (`AuthUser`, `TokenResponse`, `StoredSession`), `AuthAPI.swift` (`HTTPAuthAPI`, and `InMemoryAuthAPI` with the development users), `TokenStorage.swift` (`KeychainTokenStorage`: one generic-password item, `AfterFirstUnlockThisDeviceOnly`; `InMemoryTokenStorage`), `TokenVault.swift` (actor: stores the tokens, refreshes 30 s before expiry, one refresh at a time for all callers, ends the session when a refresh gets 401 but keeps it when offline), and `AuthSession.swift` (`@MainActor @Observable` state for the UI: signed in / out, field errors, the "Your session has expired. Please log in again." notice).
  - `TaskValidator.swift`: the same title / description rules and messages as the API, checked before sending. The API stays authoritative: its 400 `issues` are shown per field.
  - View models (`@MainActor @Observable`): `TaskStore` (the shared list, kept in sync after create / update / delete; a 404 on delete counts as deleted), `TaskDetailModel` (load and delete), `TaskFormModel` (create / edit modes for title and description, plus the status when editing (sent only when it changed), texts, trimming, `hasChanges` (compared after trimming, as sent; a new status alone counts), field errors, and `FormError` for other errors).
  - `Tests/TaskKitTests/`: Swift Testing. `HTTPTaskAPITests` stubs `URLProtocol` (serialized, and the only suite using the stub, because it is global; HTTP auth tests live there too). `AuthTests` drives `TokenVault` with a hand-moved clock and `AuthSession` with the in-memory APIs.
- `TaskManager/`: `TaskManagerApp` builds the services (`-ui-testing-in-memory-api` → in-memory auth, task API, and token storage, plus `-ui-testing-fail-create` / `-ui-testing-fail-update` / `-ui-testing-fail-delete` for injected failures; otherwise HTTP and the Keychain) and refreshes the user (role) at launch. `Views/` holds `RootView` (the sign-in screen, or a `NavigationStack` with the task list and a fresh `TaskStore` per user), `SignInView`, `TaskListView`, `TaskDetailSheet`, `TaskEditSheet`, `TaskQuickAddSheet`, `StatusBadge`, and shared error / delete-confirmation views.
- UI texts and flows follow `sandbox-rails-hotwire`: the login page ("Welcome to Task Manager", "Sign in to create and manage your tasks.", "Log in" / "Logging in…"), the account menu ("Logged in as EMAIL (admin)", like the design system and the web app, and "Log out", which is never red: it is not a destructive action), list subtitle, empty state, and the "Delete task?" confirmation (also on swipe-to-delete). Task details follow Todoist's instead of the design system's pushed screen (this app only): a row opens `TaskDetailSheet` from the bottom (`.sheet(item:)`, medium and large detents, opaque `Elevated` background) with × (`Button(role: .close)`) at the top left and a "…" `Menu` ("More") at the top right: a "Added on <date>" section header (`createdAt`), Edit task (Lucide's pencil, the `Pencil` image, like Todoist's Edit Task), and the destructive Delete task. Below the title and description, the status shows as a `StatusBadge` (`task_detail_status`); it changes on the edit sheet (the user's choice, 2026-12-17, replacing the detail sheet's status button). Edit task opens `TaskEditSheet` over the detail sheet, like Todoist's: × (`Button(role: .close)`, `task_cancel`), "Edit task", and ✓ (`Button(role: .confirm)`, `task_submit`), which stays disabled until `hasChanges`; title (single line, so Return can't add a line break), description, and the status as the system's menu picker row in a `Form` ("Status   To do ⌃", `Picker` with `.menu`), saved with the rest by ✓ (a failure shows as the form error). The user chose the standard row over a Todoist-like capsule (2026-12-17), so the sheet stays a plain `Form`. With changes, × asks "Discard changes?" (a popover from ×: Discard changes; Keep editing is hidden on iPhone, a tap outside keeps editing) and a swipe down does nothing (`interactiveDismissDisabled`). The delete confirmation (`deleteConfirmation`) is a `.confirmationDialog`, not an alert: attached to the "…" menu (or the list for swipes), it opens on iPhone as a popover from there, without a Cancel button (a tap outside cancels; the "Cancel" button stays for other sizes and VoiceOver). Creating follows Todoist's quick add: New task (`task_new`) is a tinted Liquid Glass button (`.buttonStyle(.glassProminent)`, a + in the accent color) at the right of the bottom toolbar, as iOS 26 suggests (the user chose it over a floating round button, 2026-12-17). It and the empty state's Create task open `TaskQuickAddSheet`: a sheet as tall as its content (`onGeometryChange` → `.height` detent) that rides above the keyboard, with the title focused, an optional description, and a round ↑ (`task_submit`, labeled "Create task"), faded and disabled while the title is blank. After creating, the sheet closes and the list stays, with the new task first. Actions sit at the bottom of the screen, within reach of the thumb: the list's bottom toolbar holds the account menu (left) and New task (right), and sign-in pins its submit button (`sign_in_submit`) to the bottom with `safeAreaBar`, so it rides above the keyboard. The detail and edit sheets keep their × / "…" / ✓ at the top, as in Todoist. Colors follow the shared iOS design system ("iOSアプリ"), ported from sandbox-kmp-ktor-swift-remix: the accent color is `AccentColor` in `Resources/Assets.xcassets` (blue-600 #07659f, dark sky-blue #26a9ea), and `Brand.gradient` (blue-700 #045486 to sky-blue #26a9ea) fills the sign-in mark. Grounds, surfaces, and text use the app colors in the asset catalog instead of the OS's semantic colors (`AppColor` in `Views/Brand.swift`: `Ground`, `Surface`, `Elevated`, `Fill`, `Separator`, `Ink`, `InkSecondary`, `Danger`, `Status*` / `Status*Fill`, `Gradient*`; dark mode is the design system's neutral grays, not the OS's black). Lists and forms hide the OS background (`appListBackground()`, rows `appListRow()`), the bars use `Ground`, and the form sheet `Elevated`; a screen that misses them shows the OS's black, so check new screens in dark mode. Status badges use the design system's `StatusNeutral` / `StatusAttention` / `StatusPositive` text on the matching `*Fill` colors (the web app's badge values); error text is `Danger` (the system red only as a fill). A screen's main in-content action (Create task in the empty state, Log in) uses `GradientButtonStyle` (`.buttonStyle(.gradient)`: `Brand.buttonGradient`, blue-700 to blue-500 at 60%, white text, the same in both modes), and the quick add's round ↑ uses the same gradient; bottom toolbar buttons keep the OS's look. The mark's symbol is the `AppMark` image (Lucide's "mountain" as an SVG template image, ISC license notice in the file), not an SF Symbol, so it matches the web apps' mark. Lucide icons are added the same way: the SVG as a template image (`preserves-vector-representation`) with the license notice, used by its generated `ImageResource` (`image: .pencil`).
- `Localization.swift`: translations of the English messages from TaskKit and the API (see Localization). `Resources/` holds `Localizable.xcstrings`, `PrivacyInfo.xcprivacy`, and `Assets.xcassets`.
- Accessibility identifiers used by the UI tests: `sign_in_email`, `sign_in_password`, `sign_in_submit`, `sign_in_error`, `sign_in_notice`, `account_menu`, `task_new`, `task_title`, `task_description`, `task_status` (the edit sheet's status button; its value is the status label), `task_detail_status` (the detail sheet's badge), `task_cancel`, `task_<field>_error`, `form_error`, `task_sheet`, `task_close`, `task_more`, `task_detail_title`, `task_detail_description`. Buttons inside a `Menu` don't keep accessibility identifiers, so tests find the "…" menu's items by label ("Edit task", "Delete task"). List rows are buttons labeled "<title>, Status: <label>" (query them with `label BEGINSWITH`). The status badge reads "Status: <label>"; row delete buttons are labeled "Delete <title>".

### Differences from the iOS design system

The task screens follow Todoist instead of the shared iOS design system ("iOSアプリ") where the two disagree. The user chose this first for this app (2026-12-16, a Todoist-like trial), then had every row below written back into the design system (2026-12-17: DetailSheet, EditSheet, QuickAddSheet, the confirmationDialog popover, `.glassProminent` New task, the Lucide pencil), so the table now records where the design system came from. The other iOS sandboxes (sandbox-swift, sandbox-kmp-ktor-swift-remix) still follow its older rules.

| The design system | This app | Why |
| --- | --- | --- |
| The detail is a pushed screen with its actions (delete left, edit right) in the bottom toolbar | A sheet from the bottom with × and a "…" menu (Added on, Edit task, Delete task) at the top | Like Todoist's task sheet; the list stays visible behind it |
| Form submit buttons sit at the bottom (`safeAreaBar`); only Cancel and Back stay at the top | The edit sheet's × and ✓ are at the top; the quick add's ↑ sits under its fields, above the keyboard | Like Todoist's edit sheet and quick add |
| Deleting is confirmed with the system alert | A `.confirmationDialog`, shown on iPhone as a popover from "…" (or the row), with the same texts | Like Todoist's delete confirmation |
| New task is a bottom toolbar button that opens a form | The same bottom toolbar button (tinted Liquid Glass), but it opens the quick add sheet | Like Todoist's quick add |
| Icons are SF Symbols | Edit task uses Lucide's pencil (`Pencil` image) | Like Todoist's Edit Task icon |

Colors, the gradient buttons, status badges, texts, the status as a form field (a standard picker row on the edit sheet; the detail sheet shows a badge), and the bottom toolbar's New task still follow the design system. The user chose the system's controls over Todoist-like custom ones for the status and New task (2026-12-17).

### Accessibility

- `TaskManagerUITests/AccessibilityAuditUITests.swift` runs Xcode's accessibility audit (`performAccessibilityAudit`: contrast, Dynamic Type, clipping, labels, hit areas) on the sign-in, empty list, quick add (empty and with a title), list, detail sheet, "…" menu, delete confirmation, edit sheet (with and without changes), its status menu, and discard confirmation screens. A new screen gets an audit there.
- `isKnownSystemIssue` skips only findings on system UI: "Contrast nearly passed" (the system's secondary label color and default tint), contrast on the gradient buttons (`sign_in_submit`, `task_submit`: white on blue-700 → blue-500 is at least 4.46:1, but the audit measures text on a gradient poorly and reports the wide Log in button as failed), navigation bar titles and toolbar buttons, and clipped placeholders of single-line text fields. Every other finding fails the test: fix the view instead of extending the list.
- Fixes the audit drove: no `.secondary` inside section headers (they are already secondary), no small colored text such as a red asterisk, the "* Required field" note in a non-empty section's footer (an empty section's footer fails Dynamic Type), prominent buttons for the empty-state action and Delete (tinted text on a light button fails contrast), and two-line task titles in the list.
- Dynamic Type: with accessibility sizes, list rows put the status badge under the title (which wraps to 4 lines) instead of beside it, or the title breaks mid-word. The quick add's round ↑ keeps its size, so its symbol stops growing at xxLarge (`.dynamicTypeSize(...DynamicTypeSize.xxLarge)`) and a long press shows its label in the Large Content Viewer. Single-line title fields cut long titles with "…" until edited (the system's behavior).
- VoiceOver: the empty state's icon is hidden (decorative). Text fields carry their own labels ("Email address", "Task name" with the hint "Required"); the visible field labels on the sign-in screen are hidden from VoiceOver to avoid reading them twice. Errors that appear away from the focused control (sign-in errors, form errors) are announced with `AccessibilityNotification.Announcement`. The status badge reads "Status: <label>" and list rows are one combined element.

### Localization

- English is the development language, Japanese (`ja`) the only translation, as in `sandbox-swift`. `SWIFT_EMIT_LOC_STRINGS: YES` on the app target extracts string literals into `TaskManager/Resources/Localizable.xcstrings`; XcodeGen adds `ja` to the project's known regions because the catalog has Japanese strings. `CFBundleDisplayName` stays "Task Manager" in both languages.
- TaskKit and the API produce English messages (the API's wording is shared with the other sandboxes, and TaskKit's tests check it). The app translates them in `TaskManager/Localization.swift`: `Localized.message(_:)` maps each known message to a `String(localized:)` literal, so the catalog extracts it; `TaskStatus.localizedLabel`, `APIError.localizedMessage` (which builds "The request failed (HTTP N)." itself), and `FormError.localizedMessage` build on it. The map covers every message the API can send in a 4xx body or a validation issue, plus TaskKit's own; update it when either changes. An unknown message is shown in English. The API does not read `Accept-Language`.
- TaskKit models keep errors as data, never as finished sentences, so each message reaches the map on its own: `AuthSession.signInError` and `TaskDetailModel.deleteError` are `APIError`s, and `TaskFormModel.formError` is a `FormError` (`.issues` for API issues outside the form's fields, `.request` for a failed request). Their `userMessage` is the English text (tests, previews). `fieldErrors` hold one message per field, translated with `Localized.message`. Views translate errors for display and for VoiceOver announcements.
- In views, only literals are localized: `Text(cond ? "a" : "b")`, `Text(x ?? "a")`, or a `String` parameter are plain strings and show as is. Use one literal per branch (`String(localized:)`), a `LocalizedStringKey` parameter (`SignInView.field`), or separate `Text`s.
- Task titles and descriptions, emails, and display names are user data and never translated. The sample tasks of the `users seed` command and the UI tests stay English.
- `LocalizationUITests` runs the app in Japanese (sign-in errors from the in-memory API, the quick add's texts and validation (a 201-character title), the detail sheet's status badge and "…" menu, account menu, and three failures the in-memory rules never produce: several form issues outside the fields, and a status change on the edit sheet and a delete that fail with 409 and no message), and the accessibility audit runs again in Japanese (`testEveryScreenPassesTheAuditInJapanese`), because Japanese texts wrap and clip differently. Other UI tests stay English.
- After changing visible text, check that every key has a Japanese translation (README, "Localization").

### Privacy Manifest

- `TaskManager/Resources/PrivacyInfo.xcprivacy`: no tracking and no tracking domains. Collected data types, all linked to the user, not used for tracking, purpose App Functionality: email address (sign-in), user ID (the account the API issues), and other user content (tasks). The display name is not declared: the app only receives it and never sends it.
- No required reason APIs: tokens are in the Keychain, and the app does not use `UserDefaults` / `@AppStorage`, file timestamps, disk space, or system boot time. Declare them here when that changes, and update the collected data types when the app sends new data (for example Sign in with Apple's name or a passkey).
- Before a release, the App Store privacy details must match this file.

### iOS gotchas

- A multi-line `TextField(axis: .vertical)` hands its last edits to the binding asynchronously. `TaskQuickAddSheet` and `TaskEditSheet` resign the first responder and yield before submitting, or a quick tap on ↑ / ✓ drops the last typed characters. Resigning also commits Japanese text that is still being converted (underlined), so one tap on ↑ creates the task (the Phase 0 spike, which skipped this, needed the text committed first).
- UI tests launch with `-AppleLanguages (en) -AppleLocale en_US -AppleKeyboards (en_US@sw=QWERTY;hw=Automatic)`: other software keyboards (e.g. Japanese kana) drop or convert typed text. A fresh simulator also shows a "slide to type" tip that swallows keystrokes until dismissed (`dismissKeyboardTip()`).
- Tapping the center of an empty area in the multi-line field does not focus it. The tests tap near the end of the first line, which also puts the cursor after the existing text before deleting it.
- The status badge's accessibility label overrides its text, so query `staticTexts["Status: To do"]`, not `"To do"`.

## Not implemented yet

- Everything after Phase 5 in the roadmap above (Phase 6: Sign in with Apple, passkeys).
- Sign-up, password reset and change, sign-in rate limiting, and cleanup of expired refresh tokens.
- Task ownership in `InMemoryTaskAPI` (UI tests share one task list across users; the API's scoping is tested in Rust).
