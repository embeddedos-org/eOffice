# eOffice: Error handling

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Error model and codes

eOffice has no error-code catalogue. The API server reports errors as HTTP status codes with a JSON body whose `error` field is a human-readable string.

| Status | Raised by | Meaning |
| --- | --- | --- |
| 400 | Route handlers (for example `packages/server/src/routes/ebot.ts`), `packages/server/src/middleware/validate.ts` | Missing or malformed field or parameter |
| 401 | `authenticateToken` in `packages/server/src/middleware/auth.ts` | No credentials presented |
| 403 | `authenticateToken`, `authorizeRole` in `packages/server/src/middleware/auth.ts` | Credentials not accepted, or role not permitted |
| 404 | Route handlers | Record not found |
| 429 | `packages/server/src/middleware/rate-limit.ts` | Rate limit exceeded; `Retry-After` header set |
| 500 | Route handlers' `catch` blocks | Operation failed |

The CORS origin check rejects disallowed origins with an error passed to Express (`packages/server/src/index.ts`). On the client, `apiClient` in `apps/shared/config.ts` throws an `Error` for non-OK responses; on 401 or 403 it tries one token refresh, and if that fails it clears the session and dispatches an `eoffice-auth-expired` browser event.

## Timeouts and retries

| Operation | Timeout | Retries | Defined in |
| --- | --- | --- | --- |
| OpenAI chat | 30 s | Up to 2 retries per provider, backoff 1 s then 2 s; no retry when the error message carries a 4xx status | `packages/server/src/services/ai-service.ts` |
| Anthropic chat | 30 s | As above | `packages/server/src/services/providers/anthropic.ts` |
| Ollama availability probe and chat | 3 s and 10 s | As above | `packages/server/src/services/providers/ollama.ts` |
| EAI chat | 5 s | As above | `packages/server/src/services/ai-service.ts` |
| Provider chain | Sum of the above | Moves to the next provider after retries; the rule-based provider always answers | `packages/server/src/services/ai-service.ts` |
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
| Load test (p95 below 500 ms) | Runs alone in `pnpm test:load` because it measures wall-clock latency (`vitest.load.config.ts`, comments in `.github/workflows/ci.yml`) | Pass or fail |
| `ci.yml` deploy jobs | `echo` statements only | Stub: must be reported as not run, never pass |
| Playwright suite (`e2e/tests/`) | Not run by any workflow (issue #125) | Not run |
| Python tests (`run_all_tests.py`, `tests/functional/test_functional_e2e.py`) | Placeholders that do not exercise eOffice code; the runner exits non-zero (repository `README.md`, section "Test"); not called by CI | Not run |
| AI convenience endpoints with no provider available | Return 200 with rule-based text | Stub result reported as success |

## Recovery and rollback

- **Data backup.** In production the server snapshots the SQLite file at `EOFFICE_DB_PATH` every `EOFFICE_BACKUP_INTERVAL_HOURS` (default 24) and keeps `EOFFICE_MAX_BACKUPS` (default 7) (`packages/server/src/services/backup.ts`). Route data is written by `FileStore` as JSON files, not to that SQLite file (see [COMPONENT-DESIGN.md](COMPONENT-DESIGN.md)), so backup coverage of route data is **not verified**.
- **Restore.** A restore handler exists in `packages/server/src/routes/backup.ts`, but that router is not mounted in `packages/server/src/index.ts`.
- **Shutdown.** On SIGTERM or SIGINT the server stops backups, closes the HTTP server and closes WebSocket clients with code 1001 (`packages/server/src/index.ts`).
- **Deployment rollback.** `scripts/canary-deploy.sh` has `start`, `promote`, `rollback` and `status` commands with a separate canary instance (`ecosystem.canary.config.js`, `enterprise/nginx/nginx-canary.conf`). Whether it has been exercised is not verified.
- **Desktop updates.** `desktop/auto-updater.js` sets `autoDownload` to false and installs a downloaded update on quit.

## Logging

- `packages/server/src/services/logger.ts`: levels `trace` to `fatal`, threshold from `LOG_LEVEL` (default `info`); JSON lines when `NODE_ENV` is `production`, coloured text otherwise.
- `packages/server/src/middleware/audit.ts`: audit lines to the console and to `~/.eoffice/logs/audit.log`.
- `packages/server/src/middleware/request-logger.ts`: per-request log and request metrics; imported by `packages/server/src/index.ts` but not mounted (`app.use` list in that file).
- `packages/server/src/services/metrics.ts` serves Prometheus text at `/metrics`; `packages/server/src/services/sentry.ts` reports errors only when `SENTRY_DSN` is set.
- Several services also log with `console.log` and `console.error` directly (for example `packages/server/src/services/ai-service.ts`, `packages/server/src/routes/ebot.ts`), outside the levelled logger.

## Current state

The server returns string errors with HTTP status codes, retries only AI provider calls, and relies on PM2, cluster re-fork or container restart for process recovery. Observability exists as a levelled logger, an audit log, Prometheus metrics and optional Sentry, with the request logger not mounted.

## Target state (v10.2.1)

- Results distinguish pass, fail, blocked, not run, unsupported and cancelled; stubs, skips and timeouts are never a pass, in CI and in AI responses (ADR-208 decisions 2 and 3).
- AI failures surface as errors from the eAI path, never as stub success (ADR-207 decision 4, EI20, EI21).
- Health states distinguish process alive, service ready and dependency healthy, as Stage 10 of the end-to-end flow lists for outputs ("health states that distinguish process alive, service ready, stream fresh and workflow healthy").
- Status and error codes are namespaced and stable per EC17 once its schema exists (contract index home is open decision OD-4).
- Storage recovery follows eDB's persistence and power-loss design once storage moves (EI21; adoption map eDB row).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| AI convenience endpoints report canned rule-based text as success | `packages/server/src/services/ai-service.ts`, `packages/server/src/routes/ebot.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Deploy jobs that only `echo` are reported as successful jobs | `.github/workflows/ci.yml` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Placeholder Python tests and a runner that exits non-zero remain in the repository without a not-run label | `run_all_tests.py`, `tests/functional/test_functional_e2e.py`, `README.md` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Backup snapshots the SQLite file while route data is stored as JSON files; restore router not mounted | `packages/server/src/services/backup.ts`, `packages/server/src/storage/store.ts`, `packages/server/src/routes/backup.ts`, `packages/server/src/index.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Request logger and request metrics are not mounted | `packages/server/src/middleware/request-logger.ts`, `packages/server/src/index.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| No error-code catalogue; errors are free-text strings, while EC17 (producer: all runtime components) asks for stable namespaced status and error codes; EC17 has no schema yet | `packages/server/src/routes/`, `packages/server/src/middleware/`; `contract-index.csv` EC17 row | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `/api/health` reports a fixed version `2.0.0` and `status: ok` without dependency checks | `packages/server/src/index.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
