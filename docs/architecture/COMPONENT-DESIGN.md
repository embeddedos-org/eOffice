# eOffice: Component design

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Component table

Owner: every path is covered by the single `*` rule in `CODEOWNERS` (repository administrators). No component has a separate named owner.

| Component | Path | Responsibility |
| --- | --- | --- |
| Suite apps | `apps/edocs`, `apps/esheets`, `apps/eslides`, `apps/enotes`, `apps/email`, `apps/edb`, `apps/edrive`, `apps/econnect`, `apps/eforms`, `apps/esway`, `apps/eplanner` | One Vite + React app per office function, each with its own dev port in its `vite.config.ts` |
| Launcher | `apps/launcher` | Suite shell and app picker |
| Shared client code | `apps/shared/` | API client and token refresh (`apps/shared/config.ts`), login and auth hook (`apps/shared/LoginScreen.tsx`, `apps/shared/useAuth.ts`), notifications, analytics and Sentry hooks, last-writer-wins map (`apps/shared/sync/lww-map.ts`) |
| Core models | `packages/core/src/` | Data models per app (for example `document-model.ts`, `spreadsheet-model.ts` with its own formula evaluator, `presentation-model.ts`), file export helpers (`file-export.ts`), shared types and constants |
| eBot client | `packages/ebot-client/src/` | `EBotClient` HTTP client for a versioned eBot API (`ebot-client.ts`), office helpers (`ebot-office.ts`), agent definitions (`agents/index.ts`) |
| API server | `packages/server/src/index.ts` | Express app: middleware chain, route mounting, health, readiness and metrics endpoints, WebSocket setup, graceful shutdown |
| Middleware | `packages/server/src/middleware/` | Authentication and roles (`auth.ts`), rate limits (`rate-limit.ts`), body sanitising (`sanitize.ts`), parameter validation (`validate.ts`), security headers (`security-headers.ts`), audit and request logs (`audit.ts`, `request-logger.ts`) |
| REST routes | `packages/server/src/routes/` | One router per resource: documents, notes, spreadsheets, presentations, tasks, forms, versions, email, databases, drive, connect, sway, notifications, eBot, users (auth); analytics and backup routers are present but not mounted |
| AI service | `packages/server/src/services/ai-service.ts`, `packages/server/src/services/providers/` | Provider chain OpenAI, Anthropic, Ollama, EAI, then a rule-based fallback; convenience operations (summarise, rewrite, translate, formula, slides) |
| Retrieval and memory | `packages/server/src/services/rag.ts`, `packages/server/src/services/user-memory.ts` | TF-IDF document index and per-user memory, both file-backed |
| Mail | `packages/server/src/services/email-service.ts`, `packages/server/src/services/email-config.ts` | IMAP fetch, SMTP send and mail parsing; mail account settings store |
| Real-time services | `packages/server/src/services/collaboration.ts`, `signaling.ts`, `chat.ts` | WebSocket endpoints `/ws/collab`, `/ws/signal` and `/ws/chat` |
| Operations services | `packages/server/src/services/logger.ts`, `metrics.ts`, `sentry.ts`, `backup.ts`, `analytics.ts` | Levelled logging, Prometheus text metrics, optional Sentry, scheduled SQLite backup, file-backed analytics |
| Storage | `packages/server/src/storage/store.ts`, `packages/server/src/storage/sqlite-store.ts` | `DataStore` interface with `MemoryStore`, `FileStore` (one JSON file per key) and `SQLiteStore`; `createStore` selects by `STORAGE_BACKEND` |
| Root web shell | `src/` | Separate React app (`src/App.tsx`) with TipTap editor pages, Zustand stores (`src/store/`), i18next (`src/i18n/config.ts`) and an AI panel (`src/components/ai/AIPanel.tsx`) |
| Standalone HTML and PWA assets | `browser/`, `web/`, `public/` | Single-file app pages, service workers and manifests |
| Desktop wrapper | `desktop/` | Electron main process (`desktop/main.js`), preload (`desktop/preload.js`), auto-updater (`desktop/auto-updater.js`) |
| Extensions | `extensions/` | Browser (MV3), Safari, VS Code, JetBrains, Obsidian, Slack, Raycast, GitHub, Google Workspace and Office 365 integrations |
| Deployment | `Dockerfile`, `docker-compose.yml`, `enterprise/`, `ecosystem.config.js`, `scripts/canary-deploy.sh` | Container image, compose stack, Helm chart, nginx, monitoring, PM2 and canary scripts |

## Public interfaces

| Interface | Defined in | Consumers |
| --- | --- | --- |
| REST API under `/api` on port 3001 (default) | `packages/server/src/index.ts`, `packages/server/src/routes/` | Suite apps through `apps/shared/config.ts` |
| Auth endpoints `/api/auth/register`, `/login`, `/refresh`, `/profile` | `packages/server/src/routes/users.ts` | `apps/shared/useAuth.ts` |
| eBot endpoints `/api/ebot/*` (chat, complete, summarize, rewrite, grammar, translate, formula, slides, analyze, task extraction, search, index, status, models, reset) | `packages/server/src/routes/ebot.ts` | `useEBot` hooks, for example `apps/edocs/src/hooks/useEBot.ts` |
| WebSocket `/ws/collab`, `/ws/signal`, `/ws/chat` | `packages/server/src/services/` | `apps/edocs/src/hooks/useCollab.ts`, `apps/econnect/src/hooks/useVideoCall.ts`, `apps/econnect/src/hooks/useConnect.ts` |
| Operations endpoints `/api/health`, `/api/ready`, `/metrics` | `packages/server/src/index.ts` | `Dockerfile` HEALTHCHECK, `enterprise/monitoring/prometheus.yml` |
| `@eoffice/core` TypeScript exports | `packages/core/src/index.ts` | Suite apps (declared by all twelve `apps/*/package.json`), `packages/server` |
| `@eoffice/ebot-client` TypeScript exports | `packages/ebot-client/src/index.ts` | Declared by eleven `apps/*/package.json`; no import outside the package was found (`rg EBotClient` matches only `packages/ebot-client` and documents) |
| AI provider interface `AIProvider` (`name`, `isAvailable`, `chat`) | `packages/server/src/services/ai-service.ts` | `AIService` chain and the providers in `packages/server/src/services/providers/` |

## Component diagram

```mermaid
flowchart TB
    subgraph client["Client side"]
        apps["Suite apps (apps/*)"]
        shared["apps/shared (API client, auth, sync)"]
        core["@eoffice/core (packages/core)"]
        shell["Root web shell (src/)"]
        desk["Electron wrapper (desktop/)"]
        ext["Extensions (extensions/)"]
    end
    subgraph srv["API server (packages/server/src)"]
        mw["Middleware chain"]
        routes["REST routers"]
        ws["WebSocket services"]
        aisvc["AI service and providers"]
        mailsvc["Mail service"]
        store["Storage (FileStore, SQLiteStore)"]
        ops["Logger, metrics, Sentry, backup"]
    end
    apps --> shared
    apps --> core
    desk -->|"loads"| apps
    desk -->|"loads"| shell
    shared -->|"HTTP /api"| mw
    apps -->|"WebSocket /ws"| ws
    mw --> routes
    routes --> store
    routes --> aisvc
    routes --> mailsvc
    routes --> core
    routes --> ops
```

Caption: current state.

## Extension points

- **AI providers.** A new provider implements `AIProvider` and is added to the chain in the `AIService` constructor (`packages/server/src/services/ai-service.ts`). The EAI provider (`EAI_BASE_URL`) is the existing hook toward eAI.
- **Storage backends.** `DataStore<T>` in `packages/server/src/storage/store.ts` is the seam for EI21's move to eDB; `createStore` in `packages/server/src/storage/sqlite-store.ts` already selects a backend by environment, but no route calls it (see Gaps).
- **Routes and middleware.** Each resource is an Express `Router` mounted in `packages/server/src/index.ts`.
- **Front-ends.** New suite apps follow the `apps/<name>` pattern and join the workspace through `pnpm-workspace.yaml`.

## Current state

- Every REST router constructs its own `FileStore` with a directory under the user's home directory, for example `packages/server/src/routes/documents.ts` and `packages/server/src/routes/spreadsheets.ts` (checked with `rg "new FileStore" packages/server/src`). `createStore` and `SQLiteStore` have no caller outside `packages/server/src/storage/`.
- The repository `README.md` describes SQLite as the default storage backend. The route code above does not show that; the claim is **not verified**.
- AI is reached from two places: the server chain (`packages/server/src/services/ai-service.ts`) and the root web shell, which calls an external provider directly (`src/components/ai/AIPanel.tsx`). `packages/ebot-client` is a third client implementation with no in-repository caller.
- Two model families overlap: open issue [#93](https://github.com/embeddedos-org/eOffice/issues/93) records that `DriveModel` and `PresentationModel` have no callers.
- An app named "eDB" (`apps/edb`, a database front-end backed by `/api/databases`) shares its name with the organisation storage repository eDB.

## Target state (v10.2.1)

- The `DataStore` seam is backed by eDB in library mode; no eOffice route keeps a separate persistence path (EI21; adoption map row for eDB: "library mode only; identity delegated to eSec").
- Authentication and roles come from eSec; `packages/server/src/middleware/auth.ts` becomes a verifier for eSec-issued identity, not an authority (ADR-207 decision 8, EI21).
- All AI calls go through one adapter toward eAI, which owns model admission (EI20, EI21). The root web shell and the server use the same path.
- Each component has a named owner once open decision OD-7 (named owners, backups and release reviewer) is settled.

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| Storage is per-route `FileStore`; the storage seam is not backed by eDB | `rg "new FileStore" packages/server/src` (24 call sites in routes, services and middleware outside `storage/` and `__tests__/`) | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| README claim "SQLite (`better-sqlite3`, the default)" is not verified: `createStore` is never called by a route | `README.md`, `packages/server/src/storage/sqlite-store.ts`, `packages/server/src/storage/store.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Three AI client paths (server chain, root shell direct call, unused `ebot-client`) instead of one path to eAI | `packages/server/src/services/ai-service.ts`, `src/components/ai/AIPanel.tsx`, `packages/ebot-client/src/ebot-client.ts` | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| The app name "eDB" collides with the organisation eDB repository that EI21 names as the storage owner | `apps/edb/package.json` (`@eoffice/edb`), adoption map eDB row | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Duplicate, uncalled core models | `packages/core/src/drive-model.ts`, `packages/core/src/presentation-model.ts` | [#93](https://github.com/embeddedos-org/eOffice/issues/93) |
| Analytics and backup routers are implemented but not mounted, so their interfaces are not reachable | `packages/server/src/routes/analytics.ts`, `packages/server/src/routes/backup.ts`, `packages/server/src/index.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `extensions/README.md` lists Chrome and Firefox sources at `browser/chrome/` and `browser/firefox/`, which do not exist; the browser extension is a single MV3 tree, and store publication is not verified | `extensions/README.md`, `extensions/browser/manifest.json` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
