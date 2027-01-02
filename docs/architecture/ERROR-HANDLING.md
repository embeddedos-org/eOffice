# eOffice: Error handling

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Error model and codes

eOffice has no error-code catalogue. It has three error surfaces: HTTP status codes with a JSON `error` string from the API server, typed messages on the WebSocket services, and error values inside spreadsheet cells.

### HTTP

| Status | Raised by | Meaning | Occurrences in `routes/` and `middleware/` |
| --- | --- | --- | --- |
| 400 | Route handlers (for example `text is required` in `packages/server/src/routes/ebot.ts`), `packages/server/src/middleware/validate.ts` | Missing or malformed field or parameter | 85 |
| 401 | `authenticateToken` in `packages/server/src/middleware/auth.ts`; handlers that find no user (`Authentication required`, for example `packages/server/src/routes/notes.ts`) | No credentials presented | 25 |
| 403 | `authenticateToken`, `authorizeRole` in `packages/server/src/middleware/auth.ts`; comment ownership check in `packages/server/src/routes/documents.ts` | Credentials not accepted, role not permitted, or not the author | 3 |
| 404 | Route handlers | Record not found | 67 |
| 409 | `packages/server/src/routes/users.ts` (`User already exists`) | Registration conflict | 1 |
| 429 | `createRateLimiter` in `packages/server/src/middleware/rate-limit.ts` | Rate limit exceeded; `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers set | 1 (shared by five limiters) |
| 500 | Route handlers' `catch` blocks (for example `Failed to get folders` in `packages/server/src/routes/email.ts`, `Summarization failed` in `packages/server/src/routes/ebot.ts`) | Operation failed | 29 |

Counts come from `rg "status\((4|5)[0-9][0-9]\)" packages/server/src/routes packages/server/src/middleware`. The CORS origin check rejects disallowed origins with an `Error('Not allowed by CORS')` passed to Express (`packages/server/src/index.ts`). On the client, `apiClient` in `apps/shared/config.ts` throws an `Error` for non-OK responses; on 401 or 403 it tries one token refresh, and if that fails it clears the session and dispatches an `eoffice-auth-expired` browser event.

### WebSocket

`/ws/collab` and `/ws/signal` reply `{ type: 'error', message: 'Maximum room limit reached' }` when 50 rooms exist and `'Room is full'` at 20 users, and refuse messages over 64 KB through the `ws` `maxPayload` setting (`packages/server/src/services/collaboration.ts`, `packages/server/src/services/signaling.ts`). `/ws/chat` catches malformed messages and logs them with `console.error` without replying (`packages/server/src/services/chat.ts`). Rooms and channels are in memory and are lost on restart.

### Spreadsheet cell errors

`SpreadsheetModel` (`packages/core/src/spreadsheet-model.ts`) reports formula failures as cell values, following spreadsheet convention: `#ERROR!` (unparsable expression), `#REF!` (reference outside the sheet), `#VALUE!` (wrong argument type), `#DIV/0!`, `#N/A` (lookup miss) and `#CIRCULAR!` (dependency cycle). Behaviour is pinned by the 29 `spreadsheet-*.test.ts` files in `packages/core/src/__tests__/`.

## Timeouts and retries

| Operation | Timeout | Retries | Defined in |
| --- | --- | --- | --- |
| OpenAI chat | 30 s | Up to 2 retries per provider, backoff 1 s then 2 s; no retry when the error message carries a 4xx status | `packages/server/src/services/ai-service.ts` |
| Anthropic chat | 30 s | As above | `packages/server/src/services/providers/anthropic.ts` |
| Ollama availability probe and chat | 3 s and 10 s | As above | `packages/server/src/services/providers/ollama.ts` |
| EAI chat | 5 s | As above | `packages/server/src/services/ai-service.ts` |
| Provider chain | Sum of the above | Moves to the next provider after retries; the rule-based provider always answers | `packages/server/src/services/ai-service.ts` |
| Access and refresh tokens | 1 hour and 7 days | One refresh attempt per failed client call | `packages/server/src/middleware/auth.ts`, `apps/shared/config.ts` |
| Rate-limit windows | 1 minute (global, eBot), 15 minutes (login), 1 hour (registration, mail send) | Client waits for `Retry-After` | `packages/server/src/middleware/rate-limit.ts` |
| Analytics buffer | Flush every 60 s or at 100 events | None | `packages/server/src/services/analytics.ts` |
| Graceful shutdown | 10 s, then forced exit with code 1 | None | `packages/server/src/index.ts` |
| SQLite backup command | 30 s, then plain file copy | None | `packages/server/src/services/backup.ts` |
| PM2 process | `kill_timeout` 10 s, `listen_timeout` 8 s | `max_restarts` 10, `restart_delay` 1 s | `ecosystem.config.js` |
| Cluster worker exit | Not applicable | Primary re-forks after 1 s | `packages/server/src/cluster.ts` |
| Container health | 5 s per check, every 30 s | 3 retries | `Dockerfile`, `docker-compose.yml` |

```mermaid
flowchart TD
    req["eBot request"] --> next{"Next configured provider?"}
    next -->|"yes"| prov["chat() with timeout"]
    prov -->|"ok"| okres["Return content (200)"]
    prov -->|"error"| retry{"4xx or retries used?"}
    retry -->|"no"| wait["Back off 1 s, 2 s"] --> prov
    retry -->|"yes"| next
    next -->|"only rule-based left"| rb["Canned rule-based text"] --> okres
```

Caption: current state of the AI provider chain in `packages/server/src/services/ai-service.ts`.

## Pass, fail and not run

ADR-208 decision 3: an unexpected timeout, missing tool, skip, stub or incomplete result is never a pass.

| Check | Today | ADR-208 classification |
| --- | --- | --- |
| `ci.yml` type check, lint, `pnpm test`, `pnpm test:load`, ebot-client tests, build | Real steps; a failing step fails the job | Pass or fail on real execution |
| Load test (p95 below 500 ms) | Runs alone in `pnpm test:load` because it measures wall-clock latency (`vitest.load.config.ts`, comments in `vitest.config.ts`) | Pass or fail |
| `ci.yml` deploy jobs | `echo` statements only | Stub: must be reported as not run, never pass (#147) |
| Playwright suite (`e2e/tests/`) | Not run by any workflow (issue #125) | Not run |
| Python tests (`run_all_tests.py`, `tests/functional/test_functional_e2e.py`) | Placeholders that do not exercise eOffice code; the runner exits non-zero (repository `README.md`, section "Test"); not called by CI | Not run |
| WebSocket services (`/ws/collab`, `/ws/signal`, `/ws/chat`) | No test file references them | Not run |
| Coverage | `codecov.yml` sets 100% project and patch targets; `weekly.yml` computes coverage for three packages with no threshold and no upload | Target not measured (EI28) |
| Container image build | `Dockerfile` continues when `@eoffice/core`, an app or the server fails to build | Skip reported as success (gap in [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md)) |
| AI convenience endpoints with no provider available | Return 200 with rule-based text | Stub result reported as success (#146) |

## Recovery and rollback

- **Data backup.** In production the server snapshots the SQLite file at `EOFFICE_DB_PATH` every `EOFFICE_BACKUP_INTERVAL_HOURS` (default 24) and keeps `EOFFICE_MAX_BACKUPS` (default 7) (`packages/server/src/services/backup.ts`). Route data is written by `FileStore` as JSON files, not to that SQLite file (see [COMPONENT-DESIGN.md](COMPONENT-DESIGN.md)), so backup coverage of route data is **not verified**.
- **Restore.** A restore handler exists in `packages/server/src/routes/backup.ts`, but that router is not mounted in `packages/server/src/index.ts`.
- **Client fallback.** eDocs keeps a `localStorage` copy and uses it when the server is unavailable (`apps/edocs/src/App.tsx`); other apps have no fallback because they either keep data only locally or only on the server ([DATA-FLOW.md](DATA-FLOW.md)).
- **Real-time state.** Collaboration rooms, call rooms and chat history are in memory; a server restart loses them and clients must rejoin (`packages/server/src/services/`).
- **Shutdown.** On SIGTERM or SIGINT the server stops backups, closes the HTTP server and closes WebSocket clients with code 1001 (`packages/server/src/index.ts`).
- **Deployment rollback.** `scripts/canary-deploy.sh` has `start`, `promote`, `rollback` and `status` commands with a separate canary instance (`ecosystem.canary.config.js`, `enterprise/nginx/nginx-canary.conf`). Whether it has been exercised is not verified.
- **Desktop updates.** `desktop/auto-updater.js` sets `autoDownload` to false and installs a downloaded update on quit.

## Logging

- `packages/server/src/services/logger.ts`: levels `trace` to `fatal`, threshold from `LOG_LEVEL` (default `info`); JSON lines when `NODE_ENV` is `production`, coloured text otherwise.
- `packages/server/src/middleware/audit.ts`: audit lines to the console and to `~/.eoffice/logs/audit.log`.
- `packages/server/src/middleware/request-logger.ts`: per-request log and request metrics (`recordRequest`); imported by `packages/server/src/index.ts` but not mounted (`app.use` list in that file).
- `packages/server/src/services/metrics.ts` serves Prometheus text at `/metrics`; `packages/server/src/services/sentry.ts` reports errors only when `SENTRY_DSN` is set; `apps/shared/useSentry.ts` does the same in the browser.
- Several services also log with `console.log` and `console.error` directly (for example `packages/server/src/services/ai-service.ts`, `packages/server/src/services/chat.ts`, `packages/server/src/routes/ebot.ts`), outside the levelled logger.

## Current state

The server returns string errors with HTTP status codes, the WebSocket services return typed `error` messages for room limits, and the spreadsheet engine returns conventional cell error values. Only AI provider calls are retried. Process recovery relies on PM2, cluster re-fork or container restart. Observability exists as a levelled logger, an audit log, Prometheus metrics and optional Sentry, with the request logger not mounted.

## Target state (v10.2.1)

- Results distinguish pass, fail, blocked, not run, unsupported and cancelled; stubs, skips and timeouts are never a pass, in CI, in container builds and in AI responses (ADR-208 decisions 2 and 3; EI28).
- AI failures surface as errors from the eAI path, never as stub success (ADR-207 decision 4, EI20, EI21).
- Health states distinguish process alive, service ready and dependency healthy, as Stage 10 of the end-to-end flow lists for outputs ("health states that distinguish process alive, service ready, stream fresh and workflow healthy").
- Status and error codes are namespaced and stable per EC17 once its schema exists (contract index home is open decision OD-4).
- Storage recovery follows eDB's persistence and power-loss design once storage moves (EI21; adoption map eDB row).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| AI convenience endpoints report canned rule-based text as success | `packages/server/src/services/ai-service.ts`, `packages/server/src/routes/ebot.ts` | [#146](https://github.com/embeddedos-org/eOffice/issues/146) |
| Deploy jobs that only `echo` are reported as successful jobs | `.github/workflows/ci.yml` | [#147](https://github.com/embeddedos-org/eOffice/issues/147) |
| Placeholder Python tests and a runner that exits non-zero remain in the repository without a not-run label | `run_all_tests.py`, `tests/functional/test_functional_e2e.py`, `README.md` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Backup snapshots the SQLite file while route data is stored as JSON files; restore router not mounted | `packages/server/src/services/backup.ts`, `packages/server/src/storage/store.ts`, `packages/server/src/routes/backup.ts`, `packages/server/src/index.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Request logger and request metrics are not mounted | `packages/server/src/middleware/request-logger.ts`, `packages/server/src/index.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| No error-code catalogue; errors are free-text strings, while EC17 (producer: all runtime components) asks for stable namespaced status and error codes; EC17 has no schema yet | `packages/server/src/routes/`, `packages/server/src/middleware/`; `contract-index.csv` EC17 row | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `/api/health` reports a fixed version `2.0.0` and `status: ok` without dependency checks | `packages/server/src/index.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `codecov.yml` coverage targets are not measured by any workflow | `codecov.yml`, `.github/workflows/weekly.yml` | EI28 ([.github#61](https://github.com/embeddedos-org/.github/issues/61)) |
| The container build reports success when component builds are skipped | `Dockerfile` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) (see [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md)) |
