# eOffice: Component design

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Component table

Owner: every path is covered by the single `*` rule in `CODEOWNERS` (repository administrators). No component has a separate named owner. The [coverage table](README.md#subsystem-coverage) in the README lists all 44 subsystems; this table groups them, and the [subsystem detail](#subsystem-detail) section gives each one its own subsection.

| Component | Path | Responsibility |
| --- | --- | --- |
| Suite apps | `apps/edocs`, `apps/esheets`, `apps/eslides`, `apps/enotes`, `apps/email`, `apps/edb`, `apps/edrive`, `apps/econnect`, `apps/eforms`, `apps/esway`, `apps/eplanner` | One Vite + React app per office function, each with its own dev port in its `vite.config.ts` (5173 to 5183) |
| Launcher | `apps/launcher` | Suite home page and app picker on port 5170, built from `APP_REGISTRY` in `packages/core/src/constants.ts` |
| Shared client code | `apps/shared/` | API client and token refresh (`apps/shared/config.ts`), login and auth hook (`apps/shared/LoginScreen.tsx`, `apps/shared/useAuth.ts`), notifications, analytics and Sentry hooks, dialogs, last-writer-wins map prototype (`apps/shared/sync/lww-map.ts`) |
| Core models | `packages/core/src/` | Data models per app (for example `document-model.ts`, `spreadsheet-model.ts` with its own formula evaluator, `presentation-model.ts`), browser-side file export (`file-export.ts`), shared types and constants |
| eBot client | `packages/ebot-client/src/` | `EBotClient` HTTP client for a versioned eBot API (`ebot-client.ts`), office helpers (`ebot-office.ts`), agent definitions (`agents/index.ts`) |
| API server | `packages/server/src/index.ts` | Express app: middleware chain, route mounting, health, readiness and metrics endpoints, WebSocket setup, graceful shutdown |
| Middleware | `packages/server/src/middleware/` | Authentication and roles (`auth.ts`), rate limits (`rate-limit.ts`), body sanitising (`sanitize.ts`), parameter validation (`validate.ts`), security headers (`security-headers.ts`), audit and request logs (`audit.ts`, `request-logger.ts`), analytics tracker (`analytics-tracker.ts`) |
| REST routes | `packages/server/src/routes/` | One router per resource: documents, notes, spreadsheets, presentations, tasks, forms, versions, email, databases, drive, connect, sway, notifications, eBot, users (auth); analytics and backup routers are present but not mounted |
| AI service | `packages/server/src/services/ai-service.ts`, `packages/server/src/services/providers/` | Provider chain OpenAI, Anthropic, Ollama, EAI, then a rule-based fallback; convenience operations (summarise, rewrite, translate, formula, slides, analyse, compose) |
| Retrieval and memory | `packages/server/src/services/rag.ts`, `packages/server/src/services/user-memory.ts` | TF-IDF document index and per-user memory, both file-backed |
| Mail | `packages/server/src/services/email-service.ts`, `packages/server/src/services/email-config.ts` | IMAP fetch, SMTP send and mail parsing; mail account settings store |
| Real-time services | `packages/server/src/services/collaboration.ts`, `signaling.ts`, `chat.ts` | WebSocket endpoints `/ws/collab`, `/ws/signal` and `/ws/chat` |
| Operations services | `packages/server/src/services/logger.ts`, `metrics.ts`, `sentry.ts`, `backup.ts`, `analytics.ts` | Levelled logging, Prometheus text metrics, optional Sentry, scheduled SQLite backup, file-backed analytics |
| Storage | `packages/server/src/storage/store.ts`, `packages/server/src/storage/sqlite-store.ts` | `DataStore` interface with `MemoryStore`, `FileStore` (one JSON file per key) and `SQLiteStore`; `createStore` selects by `STORAGE_BACKEND` |
| Root web shell | `src/` | Separate React app (`src/App.tsx`) with TipTap editor pages, Zustand stores (`src/store/`), i18next (`src/i18n/config.ts`) and an AI panel (`src/components/ai/AIPanel.tsx`) |
| Standalone HTML and PWA assets | `browser/`, `web/`, `public/` | Single-file app pages, service workers, manifests and 20 locale folders |
| Desktop wrapper | `desktop/` | Electron main process (`desktop/main.js`), preload (`desktop/preload.js`), auto-updater (`desktop/auto-updater.js`) |
| Extensions | `extensions/` | Ten integration packages: browser (MV3), Safari, VS Code, JetBrains, Obsidian, Raycast, Slack, GitHub, Google Workspace and Office 365 |
| Deployment | `Dockerfile`, `docker-compose.yml`, `enterprise/`, `ecosystem.config.js`, `ecosystem.canary.config.js`, `scripts/canary-deploy.sh` | Container image, compose stack, enterprise image and Helm values, nginx, monitoring, PM2 and canary scripts |
| Build orchestration | `build-all-apps.sh`, `start-all.sh`, `build.yaml`, `scripts/build-extension.sh`, `vite.config.ts`, `vitest.config.ts`, `vitest.load.config.ts`, `eslint.config.js`, `tsconfig.json` | Local build and start scripts, test and lint configuration |
| Tests | `packages/core/src/__tests__/`, `packages/server/src/__tests__/`, `packages/ebot-client/src/__tests__/`, `src/__tests__/`, `tests/`, `e2e/`, `run_all_tests.py` | Vitest unit and integration suites, a load test, Playwright specs, Python placeholders |
| CI | `.github/workflows/` | Fourteen workflow files; see [EXECUTION-FLOW.md](EXECUTION-FLOW.md) |
| Document collections | `docs/`, `.ai/`, `promo/`, root `*.md` | Design notes, runbook, book, wiki, product page, agent role prompts, promo video scripts, status and process documents |

## Public interfaces

| Interface | Defined in | Consumers |
| --- | --- | --- |
| REST API under `/api` on port 3001 (default): 128 route handlers in 15 mounted routers | `packages/server/src/index.ts`, `packages/server/src/routes/` | `apps/shared/config.ts` (`apiClient`, `apiUpload`), `apps/email/src/hooks/useMailbox.ts`, browser pages, extensions |
| Auth endpoints `/api/auth/register`, `/login`, `/refresh`, `/profile` | `packages/server/src/routes/users.ts` | `apps/shared/useAuth.ts`, `e2e/helpers/auth.ts` |
| eBot endpoints `/api/ebot/*` (chat, complete, summarize, rewrite, grammar, translate, formula, slides, analyze, task-extract, search, index, status, models, reset) | `packages/server/src/routes/ebot.ts` | `useEBot` hooks in all eleven suite apps (for example `apps/edocs/src/hooks/useEBot.ts`), `browser/*.html`, six extensions |
| WebSocket `/ws/collab`, `/ws/signal`, `/ws/chat` | `packages/server/src/services/` | `useCollab` in `apps/edocs`, `apps/esheets`, `apps/eslides`; `apps/econnect/src/hooks/useVideoCall.ts`, `apps/econnect/src/hooks/useConnect.ts` |
| Operations endpoints `/api/health`, `/api/ready`, `/metrics` | `packages/server/src/index.ts` | `Dockerfile` HEALTHCHECK, `enterprise/monitoring/prometheus.yml`, `enterprise/nginx/nginx.conf` |
| `@eoffice/core` TypeScript exports: 12 model classes, utilities and seven `exportTo*` functions | `packages/core/src/index.ts` | `apps/launcher`, `apps/esheets`, `apps/eslides`, `apps/edocs`, `apps/enotes`, `apps/email`, `apps/edb` (imports found with `rg "from '@eoffice/core'" apps`) |
| `@eoffice/ebot-client` TypeScript exports (`EBotClient`, `EBotOffice`, constants) | `packages/ebot-client/src/index.ts` | Declared by eleven `apps/*/package.json`; no import outside the package was found (`rg EBotClient` matches only `packages/ebot-client` and documents) |
| AI provider interface `AIProvider` (`name`, `isAvailable`, `chat`) | `packages/server/src/services/ai-service.ts` | `AIService` chain and the providers in `packages/server/src/services/providers/` |
| `DataStore<T>` (`get`, `set`, `delete`, `list`, `has`) | `packages/server/src/storage/store.ts` | 24 `FileStore` instances in routes, services and middleware |
| Electron preload bridge `window.eoffice` (`openExternal`, `getVersion`, `openApp`, `goHome`, `checkForUpdates`, `getUpdateStatus`, update-status listener) | `desktop/preload.js`, IPC handlers in `desktop/main.js` and `desktop/auto-updater.js` | Pages loaded by the desktop window |

## Component diagram

```mermaid
flowchart TB
    subgraph client["Client side"]
        apps["Suite apps (apps/*)"]
        shared["apps/shared (API client, auth, sync)"]
        core["@eoffice/core (packages/core)"]
        shell["Root web shell (src/)"]
        html["Standalone pages (browser/)"]
        desk["Electron wrapper (desktop/)"]
        ext["Extensions (extensions/)"]
    end
    subgraph srv["API server (packages/server/src)"]
        mw["Middleware chain"]
        routes["REST routers"]
        ws["WebSocket services"]
        aisvc["AI service and providers"]
        mailsvc["Mail service"]
        store["Storage (FileStore)"]
        ops["Logger, metrics, Sentry, backup"]
    end
    apps --> shared
    apps --> core
    desk -->|"loads dist or HTML"| apps
    desk -->|"loads"| html
    shared -->|"HTTP /api"| mw
    html -->|"HTTP /api/ebot"| mw
    ext -->|"HTTP /api"| mw
    apps -->|"WebSocket /ws"| ws
    mw --> routes
    routes --> store
    routes --> aisvc
    routes --> mailsvc
    routes --> ops
```

Caption: current state. The root web shell (`shell`) has no server link; it keeps documents in browser storage and calls an external AI provider directly (`src/components/ai/AIPanel.tsx`).

## Subsystem detail

### API server (`packages/server`)

- **Responsibility.** The only server process in the repository: REST API, WebSocket relays, AI provider access, mail access and file-backed persistence.
- **Entry.** `packages/server/src/index.ts` (single process) and `packages/server/src/cluster.ts` (primary forks `CLUSTER_WORKERS` or one worker per CPU and re-forks on exit). Scripts in `packages/server/package.json`: `dev` (`tsx watch src/index.ts`), `build` (`tsc`), `start` (`node dist/index.js`), `start:cluster`, `start:pm2`.
- **Middleware order** (`packages/server/src/index.ts`): `securityHeaders`, CORS with an origin list from `CORS_ORIGINS` (default `http://localhost:5170` to `5183`), `express.json` with a 10 MB limit, an `X-Instance` header from `EOFFICE_INSTANCE`, `globalLimiter`, `auditLog`, `sanitizeBody`. Per router: `authenticateToken` on the fourteen resource routers and `ebotLimiter` on `/api/ebot`. `requestLogger` and `analyticsTracker` are imported but not passed to `app.use`.
- **Tests.** Sixteen Vitest files in `packages/server/src/__tests__/`, including per-resource suites (`notes.test.ts`, `forms.test.ts`, `tasks.test.ts`, `spreadsheets.test.ts`, `presentations.test.ts`, `drive-connect-sway.test.ts`, `databases-analytics-versions.test.ts`, `email.test.ts`), `auth.test.ts`, `security.test.ts`, `all-routes.test.ts`, `integration/all-apps-e2e.test.ts` and the latency test `integration/load-test.test.ts`. No test file references the three WebSocket services (`rg -il "ws/chat|setupChat|ws/collab|setupCollaboration"` over the test trees: no match).

```mermaid
flowchart LR
    req["HTTP request"] --> sh["securityHeaders"] --> cors["CORS allowlist"] --> json["express.json 10 MB"] --> lim["globalLimiter"] --> aud["auditLog"] --> san["sanitizeBody"]
    san --> open["/api/health, /api/ready, /metrics, /api/auth"]
    san --> authn["authenticateToken"]
    authn --> res["14 resource routers"]
    authn --> elim["ebotLimiter"] --> ebot["ebotRouter"]
    res --> fs[("FileStore JSON")]
    ebot --> chain["aiService"]
    up["HTTP upgrade"] --> wsc["/ws/collab"]
    up --> wss["/ws/signal"]
    up --> wch["/ws/chat"]
```

Caption: current state of `packages/server/src/index.ts`.

#### REST routers

| Router | Mount | Handlers | Store directory under `~/.eoffice/data/` | Defined in |
| --- | --- | --- | --- | --- |
| `usersRouter` | `/api/auth` | `POST /register`, `POST /login`, `POST /refresh`, `GET /profile` | `users` (in `middleware/auth.ts`) | `packages/server/src/routes/users.ts` |
| `documentsRouter` | `/api/documents` | CRUD on `/` and `/:id`; comments `GET/POST /:id/comments`, `POST .../reply`, `PUT .../resolve`, `DELETE /:id/comments/:commentId` | `documents`, `doc-comments` | `packages/server/src/routes/documents.ts` |
| `notesRouter` | `/api/notes` | CRUD on `/` and `/:id` | `notes` | `packages/server/src/routes/notes.ts` |
| `spreadsheetsRouter` | `/api/spreadsheets` | CRUD; `PUT /:id/cells`; `POST /:id/sheets`; `DELETE /:id/sheets/:sheetId` | `spreadsheets` | `packages/server/src/routes/spreadsheets.ts` |
| `presentationsRouter` | `/api/presentations` | CRUD; slides add, update, delete; `PUT /:id/slides/reorder` | `presentations` | `packages/server/src/routes/presentations.ts` |
| `tasksRouter` | `/api/tasks` | `/boards` CRUD; `/boards/:id/tasks` add, update, delete | `boards` | `packages/server/src/routes/tasks.ts` |
| `formsRouter` | `/api/forms` | CRUD; `POST /:id/submit`; `GET /:id/submissions` | `forms`, `form-submissions` | `packages/server/src/routes/forms.ts` |
| `versionsRouter` | `/api/versions` | `GET/POST /:resourceType/:resourceId`; `GET .../:versionId` | `versions` | `packages/server/src/routes/versions.ts` |
| `emailRouter` | `/api/email` | 23 handlers: accounts (add, list, remove, test), folders, messages (list, send with up to 10 attachments, move, read, star, delete), search, contacts, signatures, calendar events | `contacts`, `signatures`, `events`; accounts in `~/.eoffice/email-accounts.json` | `packages/server/src/routes/email.ts` |
| `databasesRouter` | `/api/databases` | `/tables` CRUD; rows add, update, delete by index | `databases` | `packages/server/src/routes/databases.ts` |
| `driveRouter` | `/api/drive` | 13 handlers: list, trash, search, stats, upload (multer, single file), download, folder listing, CRUD, restore, permanent delete | `drive`; file bytes in `~/.eoffice/uploads` | `packages/server/src/routes/drive.ts` |
| `connectRouter` | `/api/connect` | `/channels` CRUD; `GET/POST /channels/:id/messages` | `channels`, `channel-messages` | `packages/server/src/routes/connect.ts` |
| `swayRouter` | `/api/sway` | CRUD; slides add, delete; `POST /:id/slides/:slideId/respond` | `sway` | `packages/server/src/routes/sway.ts` |
| `notificationsRouter` | `/api/notifications` | list, create, `PUT /:id/read`, `PUT /read-all` | `notifications` | `packages/server/src/routes/notifications.ts` |
| `ebotRouter` | `/api/ebot` | 15 handlers (see Public interfaces) | `embeddings`, `user-memory` (through services) | `packages/server/src/routes/ebot.ts` |
| `analyticsRouter` (not mounted) | none | `POST /event`, `POST /crash`, `GET /dashboard`, `GET /stats`, `GET /crashes` | `analytics/*` | `packages/server/src/routes/analytics.ts` |
| `backupRouter` (not mounted) | none | `GET /`, `POST /`, `POST /restore`, each behind `authorizeRole('admin')` | backup directory | `packages/server/src/routes/backup.ts` |

Nine of the mounted resource routers (notes, spreadsheets, presentations, tasks, forms, versions, databases, connect, sway) have no caller in `apps/`, `src/` or `browser/`: every `apiClient` path in `apps/` is under `/api/documents`, `/api/drive`, `/api/ebot`, `/api/notifications` or `/api/analytics`, and `apps/email` calls `/api/email` with `fetch` (`rg "apiClient(<[^>]*>)?\(" apps`). They are exercised by the server test suites listed above.

#### AI service

`AIService` (`packages/server/src/services/ai-service.ts`) holds an ordered list of `AIProvider` objects and returns the first successful `ChatResponse` (`content`, `model`, optional `usage`). Each provider is tried up to three times (two retries, backoff 1 s then 2 s) unless the error text carries a 4xx status.

| Provider | Class and file | Endpoint | Configuration (defaults) |
| --- | --- | --- | --- |
| OpenAI | `OpenAIProvider`, `ai-service.ts` | OpenAI chat completions | `OPENAI_API_KEY`, `OPENAI_MODEL` (`gpt-4o-mini`) |
| Anthropic | `AnthropicProvider`, `providers/anthropic.ts` | `https://api.anthropic.com/v1/messages`, `anthropic-version: 2023-06-01` | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (`claude-3-haiku-20240307`) |
| Ollama | `OllamaProvider`, `providers/ollama.ts` | `${OLLAMA_URL}/api/tags` probe, then chat | `OLLAMA_URL` (`http://localhost:11434`), `OLLAMA_MODEL` (`llama3.2`) |
| EAI | `EAIProvider`, `ai-service.ts` | `${EAI_BASE_URL}/v1/chat/completions` | `EAI_BASE_URL` (`http://localhost:8420`); reports model `eai-local` when none is returned |
| Rule-based | `RuleBasedProvider`, `ai-service.ts` | none | Always available; returns model `rule-based` |

Convenience methods `summarize`, `rewrite`, `grammarCheck`, `translate`, `generateFormula`, `generateSlides`, `analyzeData` and `smartCompose` wrap `chat` with fixed prompts and return text only. `getActiveProvider` reports the first available provider for `/api/ebot/status`.

#### Retrieval, memory and mail

- `RAGService` (`packages/server/src/services/rag.ts`): `indexDocument`, `removeDocument`, `search` (TF-IDF with a stop-word list), `indexFromStore`; entries stored by `FileStore` in `~/.eoffice/data/embeddings`. Used by `/api/ebot/search` and `/api/ebot/index`.
- `UserMemoryService` (`packages/server/src/services/user-memory.ts`): `getMemory`, `updatePreferences`, `recordAction`, `analyzeWritingStyle`, `addRecipient`, `addSearch`; stored in `~/.eoffice/data/user-memory`.
- `EmailService` (`packages/server/src/services/email-service.ts`): `connect`, `disconnect`, `getFolders`, `createFolder`, `deleteFolder`, `renameFolder`, `searchMessages`, `moveMessage`, `markRead`, `toggleStar`, `deleteMessage`, `moveToTrash`; `PROVIDER_PRESETS` holds IMAP and SMTP host presets. Account settings: `addAccount`, `getAccounts`, `getAccountWithPassword`, `removeAccount` in `packages/server/src/services/email-config.ts` (credential fields encrypted with `aes-256-gcm`).
- Tests: `packages/server/src/__tests__/email.test.ts`, `email-config.test.ts`, `email-service.test.ts`.

#### Real-time services

| Service | Path | Message types | State |
| --- | --- | --- | --- |
| `setupCollaboration` (`collaboration.ts`) | `/ws/collab` | in: `join`, `edit`, `cursor`, `selection`; out: `init`, `user-joined`, `edit`, `cursor`, `selection`, `user-left`, `error` | In-memory `CollabRoom` with whole-document `content` and a `version` counter; each `edit` replaces `content` and increments `version` |
| `setupSignaling` (`signaling.ts`) | `/ws/signal` | `join-call`, `offer`, `answer`, `ice-candidate`, `mute`, `unmute`, `camera-on`, `camera-off`, `screen-share`, `screen-stop`, `leave-call`; out adds `joined`, `peer-joined`, `peer-left`, `error` | In-memory rooms; media flows peer to peer (WebRTC in `apps/econnect/src/hooks/useVideoCall.ts`) |
| `setupChat` (`chat.ts`) | `/ws/chat` | `join`, `message`, `typing`, `stop-typing`, `reaction`, `status`, `switch-channel`, `direct-message` | In-memory `channels` and `messageHistory` maps; the REST `/api/connect` channel store is separate |

#### Operations and storage

- `logger` (`services/logger.ts`): levels `trace` to `fatal`, `child(bindings)`; JSON lines in production.
- `metrics.ts`: `Counter`, `Gauge`, `Histogram` classes; series `eoffice_http_requests_total`, `eoffice_http_request_duration_ms`, `eoffice_http_request_errors_total`, `eoffice_http_request_4xx_total`, `eoffice_active_connections`, `eoffice_ws_connections`, `eoffice_ai_requests_total`, `eoffice_ai_request_errors_total`, `eoffice_documents_total`, `eoffice_db_size_bytes`; `recordRequest` is called from `request-logger.ts`, which is not mounted.
- `backup.ts`: `createBackup`, `restoreBackup`, `listBackups`, `startAutoBackup`, `stopAutoBackup` over `EOFFICE_DB_PATH`.
- `analytics.ts`: `trackEvent`, `trackCrash`, `getStats`, `getCrashes`, `getDashboard`; buffered writes flushed every 60 s or at 100 events.
- Storage: `FileStore<T>` writes one JSON file per sanitised key under its directory; `SQLiteStore<T>` adds `listByOwner`, `search` and `count` over a per-resource table in the database at `EOFFICE_DB_PATH`; `createStore` returns `SQLiteStore` unless `STORAGE_BACKEND` is `file`. No caller of `createStore` or `SQLiteStore` exists outside `packages/server/src/storage/`.

### Core models (`packages/core`)

- **Responsibility.** Framework-free TypeScript models, types and helpers shared by apps and server; no runtime dependencies (`packages/core/package.json`).
- **Public interface** (`packages/core/src/index.ts`): 43 exported types from `types.ts`; classes `DocumentModel`, `NoteBook`, `SpreadsheetModel`, `PresentationModel`, `PlannerModel`, `FormsModel`, `VersionHistory`, `MailboxModel`, `DatabaseModel`, `DriveModel`, `ConnectModel`, `SwayModel`; utilities `generateId`, `formatDate`, `truncateText`, `escapeJson`, `debounce`, `sanitizeString`, `sanitizeHtml`, `isValidUrl`, `validateId`; exports `exportToHtml`, `exportToMarkdown`, `exportToDocx`, `exportToPdf`, `exportToCsv`, `exportToXlsx`, `exportToPptx`. Constants in `constants.ts`: `APP_REGISTRY`, `VERSION`, `PRESENTATION_THEMES`, `EBOT_DEFAULT_HOST`, `EBOT_DEFAULT_PORT`, `EBOT_ENDPOINTS`.
- **Internal structure.** `spreadsheet-model.ts` (1,653 lines) is the largest module: sheets and cells (`addSheet`, `setCell`, `getCell`, `clearCell`), a recursive formula evaluator (`evaluateFormula`, `evalExpression`, `evalCondition`, `evalSimpleExpression`, range resolution, criteria matching), CSV import and export (`importCSV`, `exportCSV`) and `toJSON`. Formula errors are cell values (see [ERROR-HANDLING.md](ERROR-HANDLING.md)). `file-export.ts` builds files in the browser with the Blob API and a download link (formats in [DATA-FLOW.md](DATA-FLOW.md)).
- **Tests.** 48 Vitest files in `packages/core/src/__tests__/`; 29 of them cover the spreadsheet engine (`spreadsheet-*.test.ts`), others cover each model and the export helpers (`file-export.test.ts`, `file-export-docx-entities.test.ts`, `file-export-xls-number-cells.test.ts`).

```mermaid
flowchart LR
    types["types.ts (43 types)"] --> models["12 model classes (*-model.ts)"]
    utils["utils.ts"] --> models
    consts["constants.ts (APP_REGISTRY, VERSION, EBOT_*)"]
    sheet["spreadsheet-model.ts: cells, formula evaluator, CSV"] --> models
    exp["file-export.ts: Blob download"]
    idx["index.ts"] --> models
    idx --> utils
    idx --> exp
    idx --> consts
    idx --> types
```

Caption: current state of `packages/core/src/`.

### eBot client (`packages/ebot-client`)

- **Responsibility.** A client for an eBot or EAI server and an agent layer.
- **Public interface.** `EBotClient` (`chat`, `complete`, `summarize`, `taskExtract`, `search`, `getModels`, `getTools`, `getStatus`, `resetSession`) calling `http://<host>:<port>/v1` with defaults `EBOT_DEFAULT_HOST` `192.168.1.100` and `EBOT_DEFAULT_PORT` 8420 (`ebot-client.ts`); `EBotOffice` (`summarizeText`, `rewriteText`, `grammarCheck`, `translateText`, `suggestFormula`, `explainFormula`, `generateSlideContent`, `generateTalkingPoints`, `autoTagNote`, `linkRelatedNotes`, `extractTasks`, `semanticSearch`) in `ebot-office.ts`.
- **Agents.** `agents/index.ts` defines `BaseAgent` and six agents (`OrchestratorAgent`, `WritingAgent`, `DataAgent`, `DesignAgent`, `SearchAgent`, `AutomationAgent`) with tool descriptors such as `insert_text`, `create_chart`, `format_range`, `search_documents`, `create_task` and `send_email`. The file imports `apiClient` from `apps/shared/config.ts` and calls `/api/ebot/chat`; it is not exported from `index.ts` and has no importer (`rg OrchestratorAgent`).
- **Tests.** `packages/ebot-client/src/__tests__/ebot-client.test.ts` and `ebot-office.test.ts`, run in CI by `pnpm --filter @eoffice/ebot-client test`.

### Suite apps (`apps/*`)

All eleven suite apps share one layout: `src/App.tsx`, `src/main.tsx`, `src/components/*` (a `TopBar`, `StatusBar` and `EBotSidebar` or `EBotPanel` in each), `src/hooks/useEBot.ts`, and the shared `LoginScreen`. They differ in what they persist and where.

```mermaid
flowchart LR
    subgraph serverbacked["Server-backed"]
        edocs["eDocs"]
        edrive["eDrive"]
        email["eMail"]
    end
    subgraph browserbacked["Browser storage only"]
        enotes["eNotes"]
        eplanner["ePlanner"]
    end
    subgraph memonly["Component state only"]
        esheets["eSheets"]
        eslides["eSlides"]
        edb["eDB app"]
        eforms["eForms"]
        esway["eSway"]
    end
    econnect["eConnect"]
    api["API server /api"]
    wsrv["WebSocket /ws"]
    ls[("localStorage")]
    edocs -->|"/api/documents"| api
    edocs --> ls
    edrive -->|"/api/drive"| api
    email -->|"/api/email"| api
    email --> ls
    enotes --> ls
    eplanner --> ls
    econnect -->|"/ws/chat, /ws/signal"| wsrv
    edocs -->|"/ws/collab"| wsrv
    esheets -->|"/ws/collab"| wsrv
    eslides -->|"/ws/collab"| wsrv
```

Caption: current state. Every app also calls `/api/ebot/*` and the shared notification and analytics paths; those edges are omitted. Evidence per app below.

#### eDocs (`apps/edocs`)

- Word processor, port 5173, React `^18.2.0`, Vite `^5.0.12` (`apps/edocs/package.json`).
- Components: `Editor`, `Toolbar`, `DocumentSidebar`, `CommentsPanel`, `EBotSidebar`. Hooks: `useCollab` (`/ws/collab`), `useEBot`.
- Persistence: loads from `/api/documents` on mount and keeps a `localStorage` copy as the fallback when the server is unavailable (`apps/edocs/src/App.tsx`). Uses `sanitizeHtml` from `@eoffice/core`.
- Tests: `e2e/tests/edocs.spec.ts` (not run in CI, issue #125).

#### eSheets (`apps/esheets`)

- Spreadsheet, port 5175, React `^19.1.0`, Vite `^6.3.1`.
- Components: `SpreadsheetGrid`, `FormulaBar`, `SheetTabs`, `Chart`, `Toolbar`. Hooks: `useSpreadsheet` (wraps `SpreadsheetModel` from `@eoffice/core`), `useCollab`, `useEBot`.
- Persistence: component state only; `rg -l "apiClient|fetch\(|localStorage" apps/esheets/src` matches only `useEBot.ts`.
- Tests: engine tests in `packages/core/src/__tests__/spreadsheet-*.test.ts`; `e2e/tests/esheets.spec.ts`.

#### eSlides (`apps/eslides`)

- Presentations, port 5176, React `^19.1.0`. Components: `SlideCanvas`, `SlideList`, `PresenterView`, `Toolbar`. Hooks: `usePresentation`, `useCollab`, `useEBot`. Uses `exportToPptx`.
- Persistence: component state only (`apps/eslides/src/hooks/usePresentation.ts`).

#### eNotes (`apps/enotes`)

- Notebooks, port 5174, React `^18.2.0`. Components: `NoteEditor`, `NoteList`, `DrawingCanvas`, `EBotPanel`.
- Persistence: notes and notebooks in `localStorage` (`apps/enotes/src/App.tsx`); no `/api/notes` call.
- Tests: `tests/unit/browser/enotes-tags.test.ts` covers the standalone `browser/enotes.html`, not this app.

#### eMail (`apps/email`)

- Mail and calendar, port 5177, React `^19.1.0`. Components: `InboxList`, `EmailViewer`, `EmailComposer`, `FolderTree`, `AccountSetup`, `ContactsPanel`, `SignatureEditor`, `RulesEditor`, `SearchBar`.
- Persistence: messages through `/api/email/*` with `fetch` (`apps/email/src/hooks/useMailbox.ts`); contacts, signatures and rules in `localStorage` (`apps/email/src/App.tsx`, `apps/email/src/components/SignatureEditor.tsx`, `apps/email/src/components/RulesEditor.tsx`), although the server also has contacts and signatures endpoints.
- Tests: `e2e/tests/email.spec.ts`; server side `packages/server/src/__tests__/email.test.ts`.

#### eDB app (`apps/edb`)

- Table and query front-end, port 5178. Components: `TableList`, `TableView`, `QueryEditor`, `ERDView`, `FormEntry`. Hook: `useDatabase`.
- Persistence: component state only (`apps/edb/src/hooks/useDatabase.ts`); `/api/databases` is not called. The package name `@eoffice/edb` shares its name with the organisation eDB repository (gap tracked in #150).

#### eDrive (`apps/edrive`)

- File storage front-end, port 5179. Components: `FileExplorer`, `FilePreview`, `UploadZone`. Hook: `useDrive` calls `/api/drive`, `/api/drive/search`, `/api/drive/stats` and uploads through `apiUpload` (`apps/edrive/src/hooks/useDrive.ts`).
- Persistence: server (`~/.eoffice/data/drive` and `~/.eoffice/uploads`).

#### eConnect (`apps/econnect`)

- Team chat and calls, port 5180. Components: `ChannelList`, `MessageThread`, `MessageComposer`, `VideoCall`. Hooks: `useConnect` opens `${WS_URL}/ws/chat`; `useVideoCall` uses `/ws/signal`, `RTCPeerConnection` and `getUserMedia` with public STUN servers configured in the hook.
- Persistence: chat history lives in the server's in-memory `messageHistory`; `/api/connect` is not called by the app.
- Tests: `e2e/tests/econnect.spec.ts`; `tests/unit/browser/econnect-render.test.ts` covers `browser/econnect.html`.
- Design mapping: register entries S2-41 (eChat) and S2-42 (eMeet); see the [README traceability table](README.md#design-flow-traceability).

#### eForms (`apps/eforms`), eSway (`apps/esway`) and ePlanner (`apps/eplanner`)

- eForms, port 5181: `FormBuilder`, `FieldEditor`, `FormPreview`, `ResponsesView`; hook `useFormBuilder`; component state only.
- eSway, port 5182: `InteractiveCanvas`, `PresenterMode`, `ResponseView`, `TemplateGallery`; hook `useSway`; component state only. Test: `tests/unit/apps/esway-presenter.test.ts`.
- ePlanner, port 5183: `BoardView`, `CalendarView`, `GanttView`, `TaskCard`, `TaskDetail`; hook `usePlanner` persists tasks and columns to `localStorage` (`apps/eplanner/src/hooks/usePlanner.ts`). Test: `e2e/tests/eplanner.spec.ts`.

#### Launcher (`apps/launcher`)

Port 5170. `apps/launcher/src/App.tsx` renders `APP_REGISTRY` and `VERSION` from `@eoffice/core` with category filters and links to each app. No server call.

#### Shared client code (`apps/shared`)

- `config.ts`: `API_URL` (`VITE_API_URL`, default `http://localhost:3001`), `WS_URL`, token helpers (`getToken`, `getRefreshToken`, `getUser`, `setAuth`, `clearAuth`, `isAuthenticated`), `apiClient` with one refresh attempt on 401 or 403 and the `eoffice-auth-expired` event, `apiUpload`.
- `useAuth.ts`, `LoginScreen.tsx`: login and registration against `/api/auth`.
- `NotificationCenter.tsx`: `useNotifications` over `/api/notifications`.
- `useAnalytics.ts`: `trackPageView`, `trackFeature`, `trackError`, `reportCrash` posting to `/api/analytics/event` and `/api/analytics/crash`, which are not mounted on the server.
- `useSentry.ts`: `initFrontendSentry`, `setSentryUser`, `captureError`, `SentryErrorBoundary`.
- `InputDialog.tsx` (`InputDialog`, `ConfirmDialog`), `responsive.css`.
- `sync/lww-map.ts`, `sync/types.ts`: `LWWMap` prototype (in-memory, JSON snapshot, no transport); test `tests/unit/lww-map.test.ts`.

### Root web shell (`src/`)

- **Responsibility.** A second, separate front-end (Writer, Calc, Impress, PDF, Files, Templates, Settings, Help, About pages) built by the root `package.json` with Vite 5 and the PWA plugin (`vite.config.ts`, `VitePWA` with `registerType: 'autoUpdate'`).
- **Routes** (`src/App.tsx`): `/`, `/writer[/:id]`, `/calc[/:id]`, `/impress[/:id]`, `/pdf[/:id]`, `/files`, `/templates`, `/settings`, `/help`, `/about`, `/404`.
- **State.** Zustand stores with the `persist` middleware: `useDocumentStore` (`eoffice-documents`) in `src/store/documentStore.ts` and `useThemeStore` (`eoffice-theme`) in `src/store/themeStore.ts`. i18next with an HTTP backend loading `/locales/{{lng}}/{{ns}}.json` (`src/i18n/config.ts`, 20 locales in `public/locales/`).
- **AI.** `src/components/ai/AIPanel.tsx` posts to the OpenAI chat completions endpoint directly; it does not use the API server.
- **Tests.** `src/__tests__/` (`cn.test.ts`, `documentStore.test.ts`, `themeStore.test.ts`, `shared-config.test.ts`, `integration/api-integration.test.ts`, `performance/frontend-performance.test.ts`), run by `pnpm test`.

### Standalone pages, PWA assets (`browser/`, `web/`, `public/`)

- `browser/`: one HTML file per app plus `browser/index.html`; all eleven app pages call `/api/ebot`, and `browser/email.html` also calls `/api/email` and `/api/health`. `browser/SECURITY.md` records the trust-boundary conventions for these pages. The desktop build bundles this directory as a fallback (`desktop/package.json` `extraResources`).
- `web/`: `index.html`, `manifest.json` and `service-worker.js` (caches `eoffice-cache-v2` and `eoffice-api-cache-v1`).
- `public/`: `manifest.json`, `sw.js`, `robots.txt` and `locales/` used by the root shell.

### Desktop wrapper (`desktop/`)

- `desktop/main.js` creates one window with `contextIsolation`, no Node integration and `sandbox`; `loadApp(appId)` checks the ID against `VALID_APP_IDS`, then loads the app's packaged `dist/index.html` if present, otherwise `browser/<app>.html`.
- `desktop/package.json`: `electron-builder` targets `zip` (macOS), `nsis` and `portable` (Windows), `AppImage` and `deb` (Linux); `extraResources` copies `../browser` and every `../apps/*/dist`; publish providers S3 (bucket from `EOFFICE_S3_BUCKET`) and GitHub.
- The API server is not packaged, so server-backed apps in the desktop build need a server at `API_URL`.
- Tests: none in `desktop/`.

### Extensions (`extensions/`)

| Package | Path | Kind and entry | Server paths called | Notes |
| --- | --- | --- | --- | --- |
| Browser | `extensions/browser` | Chrome MV3 (`manifest.json` version 2.0.0, `background.js`, `popup.html`, `options.html`) | `/api/ebot/chat`, `/api/health` | Also bundles `apps/edocs.html`, `apps/enotes.html` and `apps/eosim-play.html` ("EoSim Play — 3D Simulation Games") |
| Safari | `extensions/safari` | `manifest.json`, `Info.plist`, `popup.html` | none found | |
| VS Code | `extensions/vscode` | `src/extension.ts`, `apps-provider.ts`, `csv-editor.ts`, `recent-provider.ts` (package 3.0.1) | `/api/ebot/chat` | |
| JetBrains | `extensions/jetbrains` | Kotlin `EOfficePlugin.kt`, `EBotAction.kt`, `EOfficeToolWindow.kt` | `/api/ebot/chat` | |
| Obsidian | `extensions/obsidian` | `main.ts`; build scripts run `esbuild.config.mjs` | `/api/ebot/chat`, `/api/enotes`, `/api/enotes/sync` | `esbuild.config.mjs` is not in the tree |
| Raycast | `extensions/raycast` | `src/api.ts` and five commands | `/api/health`, `/api/edocs/search`, `/api/enotes`, `/api/ebot`, `/api/files/recent` | |
| Slack | `extensions/slack` | `manifest.yaml` (slash commands `/edocs`, `/enotes`, `/ebot`, `/esheets`, `/eplanner`); `package.json` main `app.js` | none in tree | `app.js` is not in the tree |
| GitHub | `extensions/github` | `app.yml` (webhook `/api/github/webhook`); `package.json` main `src/index.js` | `/api/github/*` (declared) | `src/index.js` is not in the tree |
| Google Workspace | `extensions/google-workspace` | Apps Script `Code.gs`, `CardService.gs` | `/api/edocs/import`, `/api/esheets/sync`, `/api/ebot`, `/api/health` | |
| Office 365 | `extensions/office365` | `manifest.xml`, `src/taskpane/taskpane.html`; `package.json` main `src/taskpane/taskpane.js` | none in tree | `taskpane.js` is not in the tree |

The server mounts none of `/api/enotes`, `/api/edocs`, `/api/esheets`, `/api/files` or `/api/github` (`packages/server/src/index.ts`). `.github/workflows/build-extension.yml` packages the browser extension only. Tests: none in `extensions/`.

### Enterprise deployment (`enterprise/`)

- `enterprise/docker/Dockerfile` and `enterprise/docker/docker-compose.yml`: an image that runs `node server.js` on port 8080 with a `/health` probe and an `EOS_LICENSE_KEY` variable. No `server.js` exists at the repository root and no code reads `EOS_LICENSE_KEY` (`rg EOS_LICENSE_KEY`: only this compose file and `enterprise/docs/deployment-guide.md`).
- `enterprise/helm/`: `Chart.yaml` (chart `eos-eoffice` 1.0.0) and `values.yaml` (image `embeddedos/eoffice:enterprise-latest`, service port 8080, autoscaling 2 to 10); there is no `templates/` directory.
- `enterprise/nginx/`: `nginx.conf` (TLS on 443, proxies `/api/`, `/api/auth/`, `/ws/` and `/api/health` to upstream `eoffice_api`), `nginx-canary.conf`, `Dockerfile`, `generate-self-signed-cert.sh`.
- `enterprise/monitoring/`: `prometheus.yml` (jobs `eoffice-api` at `eoffice:3001` and `node-exporter`), two Grafana dashboards, datasource and provider files, `docker-compose.monitoring.yml`.
- `enterprise/docs/deployment-guide.md`: reconciled in the [README](README.md#in-repository-design-documents-and-adrs).

### Root deployment and process configuration

- `Dockerfile`: two-stage `node:20-alpine` build that copies every app manifest, installs with `pnpm install --frozen-lockfile`, builds `@eoffice/core`, each app and the server, then runs `node packages/server/dist/index.js` on port 3001.
- `docker-compose.yml`: the API server (internal port 3001) behind nginx on 80 and 443, volume `eoffice-data` at `/data/.eoffice`.
- `ecosystem.config.js` (app `eoffice-api`) and `ecosystem.canary.config.js`; `scripts/canary-deploy.sh` (`start`, `promote`, `rollback`, `status`).

### Build orchestration

- `build-all-apps.sh` runs a type check and `npx vite build` per app; `start-all.sh` starts the server and the apps (`--server-only`, `--no-server`).
- `build.yaml` (name `eoffice`, version 0.1.0) lists npm steps and platforms; no workflow reads it.
- `scripts/build-extension.sh` exists; the root script `build:extension` points at `scripts/build-extension.js`, which does not (gap tracked in #150).
- Configuration: `vite.config.ts`, `vitest.config.ts` (jsdom; includes `src`, `packages/core`, `packages/server` and `tests/unit` suites; excludes the load test), `vitest.load.config.ts`, `eslint.config.js`, `tsconfig.json`, `tailwind.config.js`, `postcss.config.js`, `codecov.yml`, `.coveragerc`.

### Tests (`tests/`, `e2e/`, `run_all_tests.py`)

- `tests/unit/`: four Vitest files (`lww-map.test.ts`, `apps/esway-presenter.test.ts`, `browser/econnect-render.test.ts`, `browser/enotes-tags.test.ts`), included in `pnpm test`.
- `tests/functional/`, `tests/performance/`, `tests/simulation/`: Python files that do not import eOffice code, with committed `__pycache__` files; `run_all_tests.py` runs them with `unittest` (see [ERROR-HANDLING.md](ERROR-HANDLING.md)).
- `e2e/`: Playwright config (`testDir: ./tests`, `baseURL` default `http://localhost:5173`, a `webServer` that starts the API server when `CI` is set) and seven specs (`auth`, `econnect`, `edocs`, `email`, `eplanner`, `esheets`, `integration`).

### Document collections and agent files

- `docs/`: design notes (`docs/architecture.md`, `docs/sync-crdt-vs-ot.md`, `docs/offline-first-guarantees.md`, `docs/privacy-invariants.md`), `docs/DEPLOYMENT_RUNBOOK.md`, the book sources in `docs/book/` (built by `book-build.yml`), the wiki pages in `docs/wiki/` and the product page in `docs/site/` (deployed by `deploy-pages.yml`). Each design note is reconciled in the [README](README.md#in-repository-design-documents-and-adrs).
- `.ai/`: ten role prompts (`architect.md`, `backend.md`, `frontend.md`, `security.md`, `testing.md` and others) marked `generated: eos-ai-scaffold`.
- `promo/`: `promo_scene.py` (Manim) and `generate_audio.py`, used by `video-build.yml`.
- Root documents: `README.md`, status files (`APPS_STATUS.md`, `FEATURE_VALIDATION.md`), process files (`AGENTS.md`, `CLAUDE.md`, `MEMORY.md`, `MODES.md`, `ORCHESTRATION.md`, `HANDOFF.md`, `TASKS.md`, `QUALITY.md`, `VERIFY.md`, `TESTING.md`), `SECURITY.md`, `SECURITY-STANDARDS.md`, `CITATION.cff`, `llms.txt`, `llms-full.txt`.

## Extension points

- **AI providers.** A new provider implements `AIProvider` and is added to the chain in the `AIService` constructor (`packages/server/src/services/ai-service.ts`). The EAI provider (`EAI_BASE_URL`) is the existing hook toward eAI.
- **Storage backends.** `DataStore<T>` in `packages/server/src/storage/store.ts` is the seam for EI21's move to eDB; `createStore` in `packages/server/src/storage/sqlite-store.ts` already selects a backend by environment, but no route calls it (see Gaps).
- **Routes and middleware.** Each resource is an Express `Router` mounted in `packages/server/src/index.ts`.
- **Front-ends.** New suite apps follow the `apps/<name>` pattern and join the workspace through `pnpm-workspace.yaml`; `APP_REGISTRY` in `packages/core/src/constants.ts` lists them for the launcher, and `VALID_APP_IDS` in `desktop/main.js` lists them for the desktop window.
- **Agents.** `BaseAgent.registerTool` in `packages/ebot-client/src/agents/index.ts`; no runtime registers or invokes these tools today.

## Current state

- Every REST router constructs its own `FileStore` with a directory under the user's home directory, for example `packages/server/src/routes/documents.ts` and `packages/server/src/routes/spreadsheets.ts` (checked with `rg "new FileStore" packages/server/src`). `createStore` and `SQLiteStore` have no caller outside `packages/server/src/storage/`.
- The repository `README.md` describes SQLite as the default storage backend, and `/api/ready` reports `storage: sqlite` unless `STORAGE_BACKEND` is set (`packages/server/src/index.ts`). The route code above does not show that; the claim is **not verified**.
- Only three suite apps (eDocs, eDrive, eMail) and the shared notification centre use the server for their data; two apps keep data in `localStorage` and five keep it in component state only (subsystem detail above). Nine mounted resource routers have no in-repository client.
- AI is reached from two places: the server chain (`packages/server/src/services/ai-service.ts`) and the root web shell, which calls an external provider directly (`src/components/ai/AIPanel.tsx`). `packages/ebot-client` is a third client implementation with no in-repository caller, and its agent module imports application code from `apps/shared/config.ts`.
- Two model families overlap: open issue [#93](https://github.com/embeddedos-org/eOffice/issues/93) records that `DriveModel` and `PresentationModel` have no callers.
- An app named "eDB" (`apps/edb`, a database front-end) shares its name with the organisation storage repository eDB.

## Target state (v10.2.1)

- The `DataStore` seam is backed by eDB in library mode; no eOffice route keeps a separate persistence path (EI21; adoption map row for eDB: "library mode only; identity delegated to eSec").
- Authentication and roles come from eSec; `packages/server/src/middleware/auth.ts` becomes a verifier for eSec-issued identity, not an authority (ADR-207 decision 8, EI21).
- All AI calls go through one adapter toward eAI, which owns model admission (EI20, EI21). The root web shell and the server use the same path.
- Agent, context and connector functions follow the catalog owners (Agent/MCP: eVera and eFlow; Context fabric: eDB, eSec and eFlow; Enterprise: eSyncBridge-Agents and eOffice) and the EC14 agent and context contract; no backlog item scopes this for eOffice yet (see Gaps).
- Each component has a named owner once open decision OD-7 (named owners, backups and release reviewer) is settled.

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| Storage is per-route `FileStore`; the storage seam is not backed by eDB | `rg "new FileStore" packages/server/src` (24 instances in routes, services and middleware outside `storage/` and `__tests__/`) | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| README claim "SQLite (`better-sqlite3`, the default)" is not verified: `createStore` is never called by a route | `README.md`, `packages/server/src/storage/sqlite-store.ts`, `packages/server/src/storage/store.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Three AI client paths (server chain, root shell direct call, unused `ebot-client`) instead of one path to eAI | `packages/server/src/services/ai-service.ts`, `src/components/ai/AIPanel.tsx`, `packages/ebot-client/src/ebot-client.ts` | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| The app name "eDB" collides with the organisation eDB repository that EI21 names as the storage owner | `apps/edb/package.json` (`@eoffice/edb`), adoption map eDB row | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Duplicate, uncalled core models | `packages/core/src/drive-model.ts`, `packages/core/src/presentation-model.ts` | [#93](https://github.com/embeddedos-org/eOffice/issues/93) |
| Analytics and backup routers, the request logger and the analytics tracker are implemented but not mounted; `apps/shared/useAnalytics.ts` posts to the unmounted analytics paths | `packages/server/src/routes/analytics.ts`, `packages/server/src/routes/backup.ts`, `packages/server/src/middleware/analytics-tracker.ts`, `packages/server/src/index.ts`, `apps/shared/useAnalytics.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `extensions/README.md` lists Chrome and Firefox sources at `browser/chrome/` and `browser/firefox/`, which do not exist; store publication is not verified | `extensions/README.md`, `extensions/browser/manifest.json` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Nine server resource APIs have no client in the repository; eSheets, eSlides, the eDB app, eForms and eSway keep data in component state only and eNotes and ePlanner in `localStorage`, so the EI21 storage migration has no defined client path for most apps | `rg "apiClient(<[^>]*>)?\(" apps`; `apps/esheets/src/hooks/useSpreadsheet.ts`, `apps/enotes/src/App.tsx`, `apps/eplanner/src/hooks/usePlanner.ts`; routers in `packages/server/src/routes/` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Extensions call server paths the server does not mount (`/api/enotes`, `/api/enotes/sync`, `/api/edocs/import`, `/api/edocs/search`, `/api/esheets/sync`, `/api/files/recent`, `/api/github/*`), and the Slack, GitHub, Office 365 and Obsidian packages name entry or build files that are not in the tree | `extensions/obsidian/main.ts`, `extensions/obsidian/package.json`, `extensions/raycast/src/api.ts`, `extensions/google-workspace/Code.gs`, `extensions/github/app.yml`, `extensions/slack/package.json`, `extensions/github/package.json`, `extensions/office365/package.json`; `packages/server/src/index.ts` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The design places neither `extensions/` nor the EoSim simulation page it bundles; `extensions/README.md` says the tree was merged into eApps | `extensions/browser/apps/eosim-play.html`, `extensions/README.md`; component catalog and adoption map (no extension entry) | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Agent and context functions (six agents with tool descriptors, TF-IDF retrieval, per-user memory) sit in eOffice, while the catalog gives Agent/MCP to eVera and eFlow and Context fabric to eDB, eSec and eFlow, and EC14 does not list eOffice; EI21 scopes only identity, storage and AI providers | `packages/ebot-client/src/agents/index.ts`, `packages/server/src/services/rag.ts`, `packages/server/src/services/user-memory.ts`; component catalog rows Agent/MCP and Context fabric; contract index EC14 row; EI21 acceptance criteria | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `enterprise/` deployment files do not match the server: the image runs a missing `server.js` on port 8080 with a `/health` probe, the Helm chart has no templates and names an image no workflow publishes, and the guide documents `EOS_LICENSE_KEY` and `SSO_ENABLED`, which no code reads, and paths under `enterprise/eoffice/` that do not exist | `enterprise/docker/Dockerfile`, `enterprise/docker/docker-compose.yml`, `enterprise/helm/values.yaml`, `enterprise/docs/deployment-guide.md`; `.github/workflows/release.yml` (job `docker` pushes to `ghcr.io`) | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
