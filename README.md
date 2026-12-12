# eOffice — Open-Source Office Suite

[![CI](https://github.com/embeddedos-org/eOffice/actions/workflows/ci.yml/badge.svg)](https://github.com/embeddedos-org/eOffice/actions/workflows/ci.yml)
[![CodeQL](https://github.com/embeddedos-org/eOffice/actions/workflows/codeql.yml/badge.svg)](https://github.com/embeddedos-org/eOffice/actions/workflows/codeql.yml)
[![Scorecard](https://github.com/embeddedos-org/eOffice/actions/workflows/scorecard.yml/badge.svg)](https://github.com/embeddedos-org/eOffice/actions/workflows/scorecard.yml)
[![Release](https://github.com/embeddedos-org/eOffice/actions/workflows/release.yml/badge.svg)](https://github.com/embeddedos-org/eOffice/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

eOffice is an office suite for the [EmbeddedOS (EoS)](https://github.com/embeddedos-org)
ecosystem: eleven React/TypeScript productivity apps (documents, spreadsheets,
slides, notes, mail, planner and more), a launcher, and a Node.js/Express API
server, managed as one pnpm monorepo. It is also bundled into the
[eApps](https://github.com/embeddedos-org/eApps) marketplace.

## Status

**Experimental / under active development.** The apps, shared models and API
server have a real Vitest suite (see [Test](#test)), but feature coverage
varies by app and the status documents in this repo disagree with each other
in places (see [Documentation](#documentation)). Treat it as a working
prototype, not a production office suite.

Versions: the root `package.json` is `1.0.0`; the workspace packages
(`apps/*`, `packages/*`) and [`CHANGELOG.md`](CHANGELOG.md) are at `3.0.1`.

## Where it fits in EoS

eOffice is an optional application in the EoS domain-and-products tier
(alongside eApps and eBrowser). It sits on top of the platform and is not
required by the core OS, kernel or device runtime.

## What it does

### Apps (`apps/`)

Each app is a standalone Vite + React project with its own dev port
(from its `vite.config.ts`). Several apps import models from `@eoffice/core`,
and each app's eBot sidebar calls the API server's `/api/ebot` routes.

| App | Folder | Dev port | Purpose |
|---|---|---|---|
| Launcher | `apps/launcher` | 5170 | Suite shell / app picker |
| eDocs | `apps/edocs` | 5173 | Rich-text documents (`contentEditable` editor, comments panel) |
| eNotes | `apps/enotes` | 5174 | Notes |
| eSheets | `apps/esheets` | 5175 | Spreadsheets with formula bar, sheet tabs and charts |
| eSlides | `apps/eslides` | 5176 | Presentations |
| eMail | `apps/email` | 5177 | Mail client (IMAP/SMTP via the server, folders, contacts, rules, signatures) |
| eDB | `apps/edb` | 5178 | Database front-end |
| eDrive | `apps/edrive` | 5179 | File storage with upload and preview |
| eConnect | `apps/econnect` | 5180 | Messaging / team collaboration |
| eForms | `apps/eforms` | 5181 | Forms and surveys |
| eSway | `apps/esway` | 5182 | Interactive web stories / presentations |
| ePlanner | `apps/eplanner` | 5183 | Task and project planning |

`apps/shared/` holds code reused by the apps (auth, config, login screen,
notifications, sync helpers).

### Shared packages (`packages/`)

- **`@eoffice/core`** — data models for every app (document, spreadsheet,
  presentation, note, email, forms, planner, drive, database, connect, sway,
  versions)
  and file export helpers. The spreadsheet model (`spreadsheet-model.ts`)
  implements its own formula evaluator with 45 function names, including
  `SUM`, `IF`, `IFERROR`, `VLOOKUP`, `HLOOKUP`, `INDEX`/`MATCH`, `SUMIF`,
  `COUNTIF` and text/date functions.
- **`@eoffice/ebot-client`** — TypeScript client for an eBot AI server's
  versioned HTTP API.
- **`@eoffice/server`** — Express API server (default port `3001`) with REST
  routes for auth, documents, notes, spreadsheets, presentations, tasks,
  forms, versions, email, databases, drive, connect, sway, notifications and
  eBot (route files for analytics and backup exist but are not mounted in
  `packages/server/src/index.ts`); JWT auth middleware, rate limiting, input sanitising,
  security headers and audit logging; WebSocket services for collaboration,
  signalling and chat; and SQLite (`better-sqlite3`, the default) or JSON-file
  storage (`STORAGE_BACKEND=file`).

### AI (eBot)

The apps call the server's `/api/ebot` route. The server tries AI providers in
this order, skipping any that are not configured and moving on if one fails:
OpenAI, Anthropic, Ollama, then an EAI server (`EAI_BASE_URL`). If none answers
it falls back to a limited rule-based mode. Provider settings are listed in
[`.env.example`](.env.example).

### Other front-ends and packaging

- **Web shell (`src/`)** — a separate Vite app at the repo root with Writer
  (TipTap editor), Calc, Impress, PDF, Files, Templates and Settings pages, plus
  an installable PWA build (`vite-plugin-pwa`). It uses React 18, Zustand,
  TanStack Query and i18next.
- **Standalone HTML (`browser/`)** — single-file HTML versions of the eleven
  apps plus an index page.
- **Desktop (`desktop/`)** — Electron wrapper with `electron-builder` targets
  for Windows, macOS and Linux. See [`desktop/README.md`](desktop/README.md).
- **Extensions (`extensions/`)** — sources for `browser` (Chrome MV3),
  `safari`, `vscode`, `jetbrains`, `obsidian`, `slack`, `raycast`, `github`,
  `google-workspace` and `office365` integrations, at varying levels of
  completeness. See [`extensions/README.md`](extensions/README.md).
- **Deployment (`Dockerfile`, `docker-compose.yml`, `enterprise/`)** — Docker
  image for the API server, plus Helm chart, nginx and Prometheus/Grafana
  monitoring configs. See
  [`docs/DEPLOYMENT_RUNBOOK.md`](docs/DEPLOYMENT_RUNBOOK.md) and
  [`enterprise/docs/deployment-guide.md`](enterprise/docs/deployment-guide.md).

## Quick start

Requires Node.js and pnpm (the CI uses `pnpm install --frozen-lockfile`).

```bash
pnpm install
pnpm dev          # root web shell (Vite dev server)
pnpm build        # tsc && vite build
pnpm build:pwa    # PWA build
pnpm preview      # preview the production build
```

Run a single suite app or the API server:

```bash
pnpm --filter @eoffice/edocs dev      # any app in apps/, on its own port
pnpm --filter @eoffice/server dev     # API server on http://localhost:3001/api
./start-all.sh                        # server + apps together (see script for flags)
bash build-all-apps.sh                # production build of all 12 apps into apps/*/dist
```

`start-all.sh` falls back to development-only default secrets when
`JWT_SECRET` and `EMAIL_ENCRYPTION_KEY` are not set. Copy
[`.env.example`](.env.example) and set your own values for anything beyond
local experimentation.

Desktop and extension packaging:

```bash
cd desktop && npm install && npm start   # run the Electron app
```

Note: the `build:extension` script in `package.json` points to
`scripts/build-extension.js`, which does not exist in the repo (only
`scripts/build-extension.sh` does), so `pnpm build:extension` will not work
as written. Each extension under `extensions/` has its own build files.

## Test

```bash
pnpm test        # Vitest unit/integration suite (excludes the load test)
pnpm test:load   # load/latency test, run on its own
pnpm --filter @eoffice/ebot-client test
pnpm test:e2e    # Playwright end-to-end tests (e2e/tests, needs a browser)
pnpm lint        # ESLint on src/
pnpm type-check  # tsc --noEmit
```

The main suite covers `src/__tests__`, `packages/core`, `packages/server` and
`tests/unit` (about 70 test files). CI (`.github/workflows/ci.yml`) runs type
check, lint, `pnpm test`, `pnpm test:load`, the `ebot-client` tests and the
build. The load test is kept separate because it asserts wall-clock latency
(p95 < 500 ms); run alongside the rest of the suite it measures CPU contention
instead of the server. Run both before pushing.

`run_all_tests.py` and the Python files under `tests/functional`,
`tests/performance` and `tests/simulation` are placeholders: their tests
check hard-coded values or time trivial Python loops and do not exercise
eOffice code. The runner currently exits
non-zero because its first step discovers no tests.

## Repository layout

| Path | Contents |
|---|---|
| `apps/` | The eleven suite apps, `launcher`, and `shared` |
| `packages/` | `core`, `ebot-client`, `server` |
| `src/` | Root web shell (`App.tsx`, `pages/`, `components/`, `store/`, `i18n/`) and its tests |
| `browser/` | Standalone per-app HTML builds |
| `web/` | PWA manifest and service worker for the standalone builds |
| `desktop/` | Electron wrapper |
| `extensions/` | Browser and editor integrations |
| `e2e/` | Playwright tests |
| `tests/` | Extra Vitest unit tests (`tests/unit`) and placeholder Python tests |
| `enterprise/` | Docker, Helm, nginx and monitoring configs |
| `docs/` | Architecture, deployment, sync and privacy notes, wiki pages, book |

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — stack and port layout
- [`docs/DEPLOYMENT_RUNBOOK.md`](docs/DEPLOYMENT_RUNBOOK.md) — deployment
- [`docs/offline-first-guarantees.md`](docs/offline-first-guarantees.md),
  [`docs/privacy-invariants.md`](docs/privacy-invariants.md),
  [`docs/sync-crdt-vs-ot.md`](docs/sync-crdt-vs-ot.md)
- [`docs/wiki/`](docs/wiki/) — Getting Started, Development, FAQ, Security
- [`APPS_STATUS.md`](APPS_STATUS.md) and
  [`FEATURE_VALIDATION.md`](FEATURE_VALIDATION.md) — per-app feature notes.
  These were written at different times and conflict in places (for example,
  whether eDocs supports tables and PDF export). Check the source before
  relying on either.
- [`CHANGELOG.md`](CHANGELOG.md), [`SECURITY.md`](SECURITY.md)

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) and
[`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). Report security issues as described
in [`SECURITY.md`](SECURITY.md).

## License

Licensed under the [MIT License](LICENSE).
Copyright (c) 2024-2026 EmbeddedOS (EoS) Research Foundation.
