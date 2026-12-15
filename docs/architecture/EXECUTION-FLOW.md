# eOffice: Execution flow

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Entry points

| Entry point | Command or file | Defined in |
| --- | --- | --- |
| API server (development) | `pnpm --filter @eoffice/server dev` runs `tsx watch src/index.ts` | `packages/server/package.json` |
| API server (built) | `node dist/index.js`; container `CMD ["node", "packages/server/dist/index.js"]` | `packages/server/package.json`, `Dockerfile` |
| API server (cluster) | `tsx src/cluster.ts`; primary forks `CLUSTER_WORKERS` or one worker per CPU | `packages/server/src/cluster.ts` |
| API server (PM2) | `pm2 start ../../ecosystem.config.js --env production` | `packages/server/package.json`, `ecosystem.config.js` |
| One suite app | `pnpm --filter @eoffice/<app> dev` (Vite dev server on the app's port) | `apps/*/package.json`, `apps/*/vite.config.ts` |
| Everything locally | `./start-all.sh` starts the server and the apps | `start-all.sh` |
| Production build of all apps | `bash build-all-apps.sh` | `build-all-apps.sh` |
| Root web shell | `pnpm dev` (Vite, port 3000), `pnpm build`, `pnpm build:pwa` | `package.json`, `vite.config.ts` |
| Desktop | `cd desktop && npm install && npm start`; window loads built pages from disk | `desktop/package.json`, `desktop/main.js` |
| Tests | `pnpm test`, `pnpm test:load`, `pnpm --filter @eoffice/ebot-client test`, `pnpm test:e2e` | `package.json`, `vitest.config.ts`, `vitest.load.config.ts`, `e2e/playwright.config.ts` |

## Main sequences

Server start-up (`packages/server/src/index.ts`): load `.env`, initialise Sentry if `SENTRY_DSN` is set, build the Express app, install middleware in order (security headers, CORS, JSON body limit, instance header, global rate limit, audit log, body sanitiser), register health, metrics and readiness handlers, mount `/api/auth` and the fourteen authenticated routers, attach the three WebSocket services, listen on `PORT` (default 3001), and start scheduled backups when `NODE_ENV` is `production`.

```mermaid
sequenceDiagram
    participant App as Suite app
    participant Client as apps/shared API client
    participant MW as Middleware chain
    participant Ebot as eBot router
    participant AI as AIService chain
    participant P as Provider
    App->>Client: request summary of selected text
    Client->>MW: POST /api/ebot/summarize with bearer token
    MW->>MW: rate limit, audit, sanitise, authenticate
    MW->>Ebot: authenticated request
    Ebot->>AI: summarize(text)
    loop each configured provider in order
        AI->>P: chat(messages) with timeout
        P-->>AI: content or error
    end
    AI-->>Ebot: first successful content
    Ebot-->>Client: 200 with summary
    Client-->>App: render result
```

Caption: current state of an eBot call (`apps/edocs/src/hooks/useEBot.ts`, `apps/shared/config.ts`, `packages/server/src/routes/ebot.ts`, `packages/server/src/services/ai-service.ts`). Order: OpenAI, Anthropic, Ollama, EAI, rule-based fallback.

```mermaid
sequenceDiagram
    participant App as Suite app
    participant Client as apps/shared API client
    participant Auth as /api/auth router
    participant API as Resource router
    participant Store as FileStore
    App->>Client: login(username, password)
    Client->>Auth: POST /api/auth/login
    Auth-->>Client: access token and refresh token
    App->>Client: save document
    Client->>API: PUT or POST /api/documents with bearer token
    API->>Store: set(key, record)
    Store-->>API: ok
    API-->>Client: 200 with record
    Note over Client,API: on 401 or 403 the client calls /api/auth/refresh once and retries
```

Caption: current state of login and a document save (`packages/server/src/routes/users.ts`, `packages/server/src/routes/documents.ts`, `apps/shared/config.ts`).

## Build, test and release flow

```mermaid
flowchart LR
    pr["Push or pull request"] --> ci["ci.yml: lint and type check, test, build"]
    ci --> art["dist artifact (7 days)"]
    ci --> dep["deploy jobs (echo only)"]
    tag["Tag v*"] --> rel["release.yml: package tests, desktop builds, checksums, SBOM, cosign, GitHub release, GHCR image"]
    tag --> desk["build-desktop.yml"]
    tag --> extb["build-extension.yml"]
    tag --> sync["sync-release-branch.yml"]
    cron["Schedules"] --> nightly["nightly.yml and weekly.yml"]
    cron --> scan["codeql.yml and scorecard.yml"]
```

Caption: current state of `.github/workflows/`.

| Workflow file | Trigger | What it does | In org allowlist |
| --- | --- | --- | --- |
| `ci.yml` | push and PR to master, main, develop | `tsc --noEmit`, ESLint on `src/`, `pnpm test`, `pnpm test:load`, ebot-client tests, `pnpm run build`; preview and production deploy jobs that only `echo` | Yes |
| `codeql.yml` | push, PR, weekly | CodeQL analysis | Yes |
| `scorecard.yml` | push, weekly | OpenSSF Scorecard | Yes |
| `release.yml` | tag `v*` | Package tests, desktop builds, SHA-256 sums, CycloneDX and SPDX SBOM, cosign keyless signing, GitHub release, multi-arch GHCR image | Yes |
| `auto-assign.yml`, `linked-issue.yml` | PR | Reviewer assignment; organisation linked-issue policy | No (belongs in `pr-policy.yml`) |
| `nightly.yml`, `weekly.yml` | cron | Package tests, dependency audit, app builds | No (belongs in `scheduled.yml`) |
| `book-build.yml`, `video-build.yml`, `deploy-pages.yml` | push, tag, release | Book PDF, promo video, product page | No (belongs in `docs.yml`) |
| `build-desktop.yml`, `build-extension.yml`, `sync-release-branch.yml` | tag `v*` | Desktop and extension packages, release branch sync | No (belongs in `release.yml`) |

The allowlist is `governance/workflows.json` in embeddedos-org/.github. `ci.yml` does not call the organisation workflow guard or approval gate.

Recorded outcomes (GitHub Actions, read with `gh run list` on 2026-12-15): the latest `ci.yml` run on master at c5e985a concluded `success`; the five most recent `release.yml` runs concluded `failure`, the newest on 2026-10-01. GitHub releases exist up to v1.5.0 (`gh release list`); tags run to v3.0.1. These are external records, not repository evidence.

## Place in the end-to-end flow

eOffice appears only in [Stage 10: Operate](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/end-to-end-flow.md#stage-10-operate-local-control-authority-trust-zones-observability), as one of the optional applications (eApps, eBrowser, eOffice), with "EI21 (eOffice identity to eSec, storage to eDB, AI to eAI)" in its gates and backlog row. The flow's break list item 19 ("Stage 10: application components duplicate core services") names eOffice. eOffice is not named in Stages 1 to 9 or 11 to 12; its build and release run in its own workflows and do not pass through ebuild, EoSim or the composer today.

## Current state

- Server start, request handling and shutdown follow `packages/server/src/index.ts`; there is no service manager integration beyond PM2, Docker and Helm files.
- CI runs on every push and pull request without an approval gate; ten of fourteen workflow files are outside the organisation allowlist (table above).
- The Playwright suite in `e2e/tests/` is not run by any workflow (open issue [#125](https://github.com/embeddedos-org/eOffice/issues/125)); root `pnpm test:e2e` runs `playwright test` from the root, which has no Playwright config (the config is `e2e/playwright.config.ts`).
- `pnpm build:extension` points at `scripts/build-extension.js`, which does not exist; only `scripts/build-extension.sh` does (the repository `README.md` notes this).
- The release job's test step runs only the package suites (`packages/core`, `packages/server`, `packages/ebot-client`), not the root suite that `ci.yml` runs.

## Target state (v10.2.1)

- All jobs live in the seven allowlisted files; `ci.yml` calls the organisation workflow guard; pull-request CI/CD waits for an approving review (EI18; open issue [#138](https://github.com/embeddedos-org/eOffice/issues/138)).
- Release signing is performed under the organisation release rules, separate from build (ADR-205 decision 1, "Release signing ... never ebuild itself"), and the release publishes an EC07 record that embeddedos-stack can pin (ADR-203).
- In Stage 10 eOffice runs as a Z3 application that obtains identity from eSec, storage from eDB and AI from eAI (EI21).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| Ten workflow files outside the allowlist; no workflow guard or approval gate in `ci.yml` | `.github/workflows/` listing; `governance/workflows.json` in embeddedos-org/.github | [#138](https://github.com/embeddedos-org/eOffice/issues/138), EI18 |
| Deploy jobs in `ci.yml` only `echo` and still report success; ADR-208 treats a stub as never a pass | `.github/workflows/ci.yml` (jobs `deploy-preview`, `deploy-production`) | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Playwright end-to-end suite is not run in CI, and the root `test:e2e` script has no config at the root | `e2e/playwright.config.ts`, `package.json`, `.github/workflows/ci.yml` | [#125](https://github.com/embeddedos-org/eOffice/issues/125) |
| The release workflow has no recent successful run, and no published GitHub release carries checksum, SBOM or signature files | `.github/workflows/release.yml`; `gh run list --workflow release.yml` (5 most recent runs failed); `gh release view` over all releases | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `build:extension` script references a missing file | `package.json`, `scripts/build-extension.sh` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Release tests run a smaller suite than CI | `.github/workflows/release.yml` (job `test`), `.github/workflows/ci.yml` (job `test`) | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
