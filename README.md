# sandbox-axum-swift-nextjs

Task management app with the same CRUD features and a similar UI as
`sandbox-nextjs`, `sandbox-bun-hono-react-router`, `sandbox-rails-hotwire`, and
`sandbox-rails-vuejs-inertia`, built as an iOS app (Swift, SwiftUI) and a web
app (Next.js) backed by a Rust API (axum, Toasty, PostgreSQL) in one repository.

| Directory | What |
| --- | --- |
| `api/` | Rust API (axum + Toasty + PostgreSQL) |
| `ios/` | iOS app (SwiftUI, XcodeGen, local `TaskKit` package) |
| `web/` | Web app (Next.js App Router, a server-side client of the API) |
| `openapi/openapi.yaml` | API contract, served by Swagger UI |
| `scripts/` | Icon rendering (`render-icons.sh`) |

## Requirements

- Docker Desktop (or another Docker Compose-compatible engine). The host needs no Rust toolchain or Node.js.
- Xcode 27 or later with an iOS simulator, and [XcodeGen](https://github.com/yonaskolb/XcodeGen) (`brew install xcodegen`), for the iOS app.

## Getting started

Start the API (with PostgreSQL), the web app, and Swagger UI:

```sh
docker compose up
```

| URL | What |
| --- | --- |
| <http://localhost:3004/api/health> | API health check |
| <http://localhost:3004/api/auth/password> | Sign in (`POST`; also `/api/auth/refresh`, `/api/auth/logout`, `GET /api/auth/me`) |
| <http://localhost:3004/api/tasks> | Task API (`GET`/`POST` `/api/tasks`, `GET`/`PUT`/`DELETE` `/api/tasks/{id}`), with `Authorization: Bearer <accessToken>` |
| <http://localhost:3005/> | Web app: log in as a development user (see Users) |
| <http://localhost:8082/> | Swagger UI for `openapi/openapi.yaml` (proxies `/api/` to the API) |

Host ports are chosen so this sandbox can run next to the others: API 3004,
web 3005, PostgreSQL 5436, Swagger UI 8082. The API restarts on source changes
(`cargo watch`); the web app reloads them (`next dev`).

## Users

There is no sign-up. Create the development users (alice@example.com and
bob@example.com, both with the password `password`, local development only)
and sample tasks:

```sh
docker compose run --rm api cargo run --bin users -- seed
```

Create a user, or grant and revoke the admin role (admins see every task):

```sh
docker compose run --rm api cargo run --bin users -- create carol@example.com 'a long password' Carol
```

```sh
docker compose run --rm api cargo run --bin users -- grant-admin alice@example.com
```

```sh
docker compose run --rm api cargo run --bin users -- revoke-admin alice@example.com
```

Sign in with curl:

```sh
curl -s -X POST localhost:3004/api/auth/password -H 'content-type: application/json' -d '{"email":"alice@example.com","password":"password"}'
```

Access tokens are signed with `JWT_SECRET`. Compose sets a development-only
value; set your own in the environment for anything else.

## API commands

Run cargo inside the `api` container:

```sh
docker compose run --rm --no-deps api cargo fmt
```

```sh
docker compose run --rm --no-deps api cargo clippy --all-targets -- -D warnings
```

Run the tests (starts the throwaway `postgres-test` database):

```sh
docker compose --profile test run --rm test
```

Pass cargo test arguments after `test`, for example only the Toasty capability checks with their output:

```sh
docker compose --profile test run --rm test --test toasty_capabilities -- --nocapture
```

## Web commands

The web app runs in the `web` container (Node 26, pnpm); the host needs no Node.js.
Run one-off commands with `docker compose run --rm --no-deps web <command>`:

```sh
docker compose run --rm --no-deps web pnpm test
```

```sh
docker compose run --rm --no-deps web pnpm run lint
```

```sh
docker compose run --rm --no-deps web pnpm run type-check
```

```sh
docker compose run --rm --no-deps web pnpm run format
```

After editing `openapi/openapi.yaml`, regenerate the API types (`web/lib/api/schema.d.ts`):

```sh
docker compose run --rm --no-deps web pnpm run api:types
```

After editing `web/package.json`, install the dependencies again (they live in the
`web_node_modules` volume):

```sh
docker compose run --rm --no-deps web pnpm install
```

## iOS app

Generate the Xcode project (it is not committed), then open it:

```sh
cd ios && xcodegen generate
```

```sh
open ios/TaskManager.xcodeproj
```

Run the `TaskManager` scheme on an iOS simulator. The app calls
`http://localhost:3004/api` (set in `ios/Config/*.xcconfig`), so start the API
with `docker compose up` first, seed the users (see Users), and sign in as
alice@example.com / `password`. The session is kept in the Keychain.

Run all iOS tests (TaskKit unit tests and UI tests) from the command line. Pick
a simulator from `xcrun simctl list devices available`:

```sh
cd ios && xcodebuild test -project TaskManager.xcodeproj -scheme TaskManager -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -derivedDataPath build/DerivedData
```

Run only the TaskKit unit tests (fast, on macOS, no simulator):

```sh
cd ios/Packages/TaskKit && swift test
```

The UI tests launch the app with `-ui-testing-in-memory-api`, so they need no API server (the in-memory sign-in knows the development users).

### App icons

The iOS app icon and the web app's PNG icons are rendered from SVG
(`ios/AppIcon.svg`, `web/app/icon.svg`) with AppKit, so no image tool is
needed. After changing either SVG, render them again (on a Mac with Xcode):

```sh
scripts/render-icons.sh
```

### Localization

Texts are in `ios/TaskManager/Resources/Localizable.xcstrings` (English
source, Japanese translation). To see the app in Japanese, run it with the
launch arguments `-AppleLanguages (ja) -AppleLocale ja_JP` (Xcode: Edit Scheme
→ Run → Arguments, or App Language "Japanese" under Options). To list strings
that lack a Japanese translation, export the localizations and look for units
without a `<target>` in `build/Localizations/ja.xcloc/Localized Contents/ja.xliff`
(`CFBundleDisplayName` / `CFBundleName` stay English on purpose):

```sh
cd ios && xcodebuild -exportLocalizations -project TaskManager.xcodeproj -scheme TaskManager -localizationPath build/Localizations -exportLanguage ja -derivedDataPath build/DerivedData
```

## Code checks

CI (`.github/workflows/ci.yml`) runs only when started from the Actions tab
("Run workflow"); its automatic triggers are commented out. It checks Rust formatting, Clippy, and tests; OpenAPI validation; the web app's
dependency audit (production dependencies, high and critical advisories), generated API types, type check, ESLint, Prettier, tests, and production build;
Swift formatting, the TaskKit tests, and the app's unit, UI, and accessibility
tests on a simulator.

Enable the pre-commit hook once per clone. It checks the formatting of staged
Rust files (in the `api` container, so Docker must be running) and Swift files,
and runs Prettier and ESLint on staged web files (in the `web` container):

```sh
git config core.hooksPath .githooks
```

Fix Rust formatting:

```sh
docker compose run --rm --no-deps api cargo fmt
```

Fix web formatting (ESLint findings: fix them by hand, or try `pnpm run lint:fix`):

```sh
docker compose run --rm --no-deps web pnpm run format
```

Fix Swift formatting (config: `ios/.swift-format`):

```sh
cd ios && xcrun swift format format -i -r TaskManager TaskManagerUITests Packages/TaskKit/Sources Packages/TaskKit/Tests Packages/TaskKit/Package.swift
```

## Database

The API applies pending migrations from `api/db/` on startup. After changing a
Toasty model, generate the next migration (then add constraints by hand, see
`AGENTS.md`):

```sh
docker compose run --rm api cargo run --bin toasty -- migration generate --name <name>
```

Open `psql` on the development database:

```sh
docker compose exec postgres psql -U postgres -d sandbox_axum_swift_nextjs_development
```

Delete the development data (the `postgres_data` volume) and start over:

```sh
docker compose down
docker volume rm sandbox-axum-swift-nextjs_postgres_data
```

After editing `api/Dockerfile.dev`, rebuild the image:

```sh
docker compose build api
```

## Production builds

There is no production Dockerfile or deployment. To try production mode locally:

- API: build the release binary in the `api` container (it lands in the
  `api_target` volume as `target/release/api`, a Linux binary for the
  container's Debian glibc):

  ```sh
  docker compose run --rm --no-deps api cargo build --release --locked --bin api
  ```

  It needs `DATABASE_URL` and `JWT_SECRET` (at least 32 bytes, random, for
  example `openssl rand -base64 48`; it refuses to start with a shorter one), and
  reads `PORT` (default 3000) and `LOG_LEVEL` (default `info`). It applies pending
  migrations on startup and shuts down gracefully on SIGTERM. To run it next to
  the development API, on host port 3104 against the development database:

  ```sh
  docker compose run --rm --no-deps -p 3104:3000 -e LOG_LEVEL=info -e JWT_SECRET="$(openssl rand -base64 48)" --entrypoint ./target/release/api api
  ```

- Web: `pnpm build && pnpm start` with `NODE_ENV=production`. It needs
  `API_BASE_URL` (the API root including `/api`) and `APP_URL` (the public URL;
  with `https://` the token cookies get `Secure` and the `__Host-` prefix), and
  reads `PORT` and `LOG_LEVEL`. Run only one web process: refreshes of the
  single-use refresh tokens are coordinated in memory (AGENTS.md, "Tokens and
  sessions"). To run it next to the development server on host port 3105, with
  its own `.next` (an anonymous volume, so the dev server's build stays as it is):

  ```sh
  docker compose run --rm --no-deps -p 3105:3000 -v /app/web/.next -e NODE_ENV=production -e APP_URL=http://localhost:3105 web sh -c 'pnpm build && pnpm start'
  ```

  Cookies on `localhost` are shared across ports, so a session from the
  development server works there too.
