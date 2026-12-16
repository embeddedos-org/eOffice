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
| API server (PM2) | `pm2 start ../../ecosystem.config.js --env production`; `stop:pm2`, `reload:pm2`, `logs:pm2` | `packages/server/package.json`, `ecosystem.config.js` |
| Canary | `scripts/canary-deploy.sh start`, `promote`, `rollback`, `status` | `scripts/canary-deploy.sh`, `ecosystem.canary.config.js`, `enterprise/nginx/nginx-canary.conf` |
| One suite app | `pnpm --filter @eoffice/<app> dev` (Vite dev server on the app's port, 5170 to 5183) | `apps/*/package.json`, `apps/*/vite.config.ts` |
| Everything locally | `./start-all.sh [--server-only] [--no-server]` starts the server and the apps | `start-all.sh` |
| Production build of all apps | `bash build-all-apps.sh` | `build-all-apps.sh` |
| Root web shell | `pnpm dev` (Vite, port 3000), `pnpm build`, `pnpm build:pwa` | `package.json`, `vite.config.ts` |
| Desktop | `cd desktop && npm install && npm start`; window loads packaged app builds or `browser/*.html` from disk | `desktop/package.json`, `desktop/main.js` |
| Extensions | Per package: `extensions/vscode` (`npm run package`, `vsce package`), `extensions/raycast` (`ray build`), `extensions/obsidian` (`node esbuild.config.mjs`, a file not in the tree), Apps Script in `extensions/google-workspace`; the browser package is zipped by `build-extension.yml` | `extensions/*/package.json`, `.github/workflows/build-extension.yml` |
| Tests | `pnpm test`, `pnpm test:load`, `pnpm --filter @eoffice/ebot-client test`, `pnpm test:e2e`, `pnpm test:all` (`pnpm -r test`), `python3 run_all_tests.py` | `package.json`, `vitest.config.ts`, `vitest.load.config.ts`, `e2e/playwright.config.ts`, `run_all_tests.py` |

## Main sequences

Server start-up (`packages/server/src/index.ts`): load `.env`, initialise Sentry if `SENTRY_DSN` is set, build the Express app, install middleware in order (security headers, CORS, JSON body limit, instance header, global rate limit, audit log, body sanitiser), register health, metrics and readiness handlers, mount `/api/auth` and the fourteen authenticated routers, attach the three WebSocket services, listen on `PORT` (default 3001) on `0.0.0.0`, and start scheduled backups when `NODE_ENV` is `production`. Shutdown on SIGTERM or SIGINT stops backups, closes the HTTP server, closes WebSocket clients with code 1001 and forces exit after 10 s.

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

```mermaid
sequenceDiagram
    participant C1 as eConnect peer 1
    participant Chat as /ws/chat
    participant Sig as /ws/signal
    participant C2 as eConnect peer 2
    C1->>Chat: join(channelId)
    Chat-->>C1: joined
    C1->>Chat: message(content)
    Chat-->>C2: message
    C1->>Sig: join-call(room)
    Sig-->>C2: peer-joined
    C1->>Sig: offer (SDP)
    Sig-->>C2: offer
    C2->>Sig: answer, ice-candidate
    Sig-->>C1: answer, ice-candidate
    Note over C1,C2: media then flows peer to peer using public STUN servers
```

Caption: current state of chat and calls (`apps/econnect/src/hooks/useConnect.ts`, `apps/econnect/src/hooks/useVideoCall.ts`, `packages/server/src/services/chat.ts`, `packages/server/src/services/signaling.ts`). The collaborative-editing sequence is in [DATA-FLOW.md](DATA-FLOW.md).

Desktop start (`desktop/main.js`): create the window with renderer isolation, load the launcher, and on `open-app` validate the app ID against `VALID_APP_IDS` and load the packaged `dist/index.html` or the `browser/<app>.html` fallback; `desktop/auto-updater.js` registers `check-for-updates` and `get-update-status` and installs a downloaded update on quit.

## Build, test and release flow

```mermaid
flowchart LR
    pr["Push or pull request"] --> ci["ci.yml: lint-and-type-check, test, build"]
    ci --> art["dist artifact (7 days)"]
    ci --> dep["deploy-preview, deploy-production (echo only)"]
    tag["Tag v*"] --> rel["release.yml: test, build-and-release, create-release, docker"]
    tag --> desk["build-desktop.yml: build (electron-builder --publish always)"]
    tag --> extb["build-extension.yml: build"]
    tag --> sync["sync-release-branch.yml: sync"]
    tag --> book["book-build.yml: attach-to-release"]
    cron["Schedules"] --> nightly["nightly.yml test, weekly.yml full-test"]
    cron --> scan["codeql.yml analyze, scorecard.yml analysis"]
```

Caption: current state of `.github/workflows/`. Four workflows create or update GitHub releases: `release.yml`, `build-desktop.yml` and `book-build.yml` on a `v*` tag, and `video-build.yml` when a release is published.

| Workflow file | Trigger | Jobs and commands | In org allowlist |
| --- | --- | --- | --- |
| `ci.yml` | push and PR to master, main, develop | `lint-and-type-check` (`pnpm exec tsc --noEmit`, `pnpm exec eslint src --ext .ts,.tsx`), `test` (`pnpm test`, `pnpm test:load`, `pnpm --filter @eoffice/ebot-client test`), `build` (`pnpm run build`, upload `dist`), `deploy-preview` and `deploy-production` (`echo` only) | Yes |
| `codeql.yml` | push, PR, weekly | `analyze` (CodeQL init, autobuild, analyze) | Yes |
| `scorecard.yml` | push, weekly | `analysis` (OpenSSF Scorecard, SARIF upload) | Yes |
| `release.yml` | tag `v*` | `test` (`pnpm test` in `packages/core`, `packages/server`, `packages/ebot-client`), `build-and-release` (desktop matrix), `create-release` (SHA-256 sums, CycloneDX and SPDX SBOM, cosign keyless signing, GitHub release), `docker` (multi-arch image to `ghcr.io`) | Yes |
| `auto-assign.yml`, `linked-issue.yml` | PR | `assign` (reviewer assignment); `policy` (organisation linked-issue policy) | No (belongs in `pr-policy.yml`) |
| `nightly.yml`, `weekly.yml` | cron | `test` and `full-test` on Node 18, 20 and 22: package tests, dependency audit, app builds | No (belongs in `scheduled.yml`) |
| `book-build.yml`, `video-build.yml`, `deploy-pages.yml` | push, tag, release | `validate`, `build-pdf`, `attach-to-release`, `dev-release`, `summary`; `render-video`; `deploy` | No (belongs in `docs.yml`) |
| `build-desktop.yml`, `build-extension.yml`, `sync-release-branch.yml` | tag `v*` | `build` (electron-builder per OS), `build` (browser extension zip), `sync` (force-push the tag commit to the `release` branch) | No (belongs in `release.yml`) |

The allowlist is `governance/workflows.json` in embeddedos-org/.github. `ci.yml` does not call the organisation workflow guard or approval gate.

Recorded outcomes (GitHub Actions, read with `gh run list` on 2026-12-15): the latest `ci.yml` run on master at c5e985a concluded `success`; the five most recent `release.yml` runs concluded `failure`, the newest on 2026-10-01. GitHub releases exist up to v1.5.0 (`gh release list`); tags run to v3.0.1. These are external records, not repository evidence.

## Place in the build DAG (diagram 05)

`diagrams/05-build-dag.mmd` is drawn for firmware, OS, model and hardware outputs; eOffice is a web and desktop application and maps onto its later nodes only.

```mermaid
flowchart LR
    RES["RES: resolve project and exact lock (not implemented: no lock pin)"]
    ENV["ENV: pinned host, tools and SDK (partial: pnpm lock, Node major only)"]
    VERIFY["VERIFY: declared test suites and manifests (partial: ci.yml tests, no manifest)"]
    REL["REL: candidate, SBOM, provenance (partial: release.yml SBOM, no provenance record)"]
    APPROVE["APPROVE: independent review and signature (not implemented)"]
    LOCK["LOCK: published release and compatibility record (not implemented: no EC07)"]
    RES --> ENV --> VERIFY --> REL --> APPROVE --> LOCK
```

Caption: target nodes of diagram 05, labelled with eOffice's current status. Evidence: `pnpm-lock.yaml`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`; backlog EI27, EB:B13, #145.

## Place in the update and feedback loop (diagram 07)

| Diagram 07 node | eOffice today | Evidence |
| --- | --- | --- |
| INC (observed incident or requirement) | GitHub issues | issue list (#125, #138, #140 to #150) |
| ISSUE (triage, issue, ADR, impact) | Linked-issue policy on PRs; no repository ADR log | `.github/workflows/linked-issue.yml`; no `decisions/` directory |
| PLAN (immutable plan and lock) | Not implemented | no lock pin in embeddedos-stack |
| TEST (build, tests, evidence in allowlisted workflows) | Partial: tests in `ci.yml`; ten workflow files outside the allowlist | `.github/workflows/` |
| APPROVE (approving review and release signature) | Not implemented: PR CI runs before review; signing inside `release.yml` | #138, EI18, EB:B13 |
| STAGE, COMP, TRIAL, COMMIT, REC | Not applicable to the server; the desktop app updates itself from GitHub or S3 through `electron-updater` outside this loop | `desktop/auto-updater.js`, `desktop/package.json`; EI32 |

## Qualification lanes (diagram 08)

- **E0 (G0).** Truth and claims gates apply now: EI15 (private security track), EI16 (claims), EI35 (licence and version metadata, #142) and EI28 (typed results).
- **E5 (G9, profile expansion).** eOffice enters a profile only at G9: EI21 gates G1, G3 and G9, and roadmap item T25 ("Enterprise connectors, media UX, apps, optional server and cloud", dependency "T21 and need", acceptance "approved scope, tenant/connector/stream isolation, support cost").
- No other lane in diagram 08 names an application.

## Place in the end-to-end flow

eOffice appears only in [Stage 10: Operate](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/end-to-end-flow.md#stage-10-operate-local-control-authority-trust-zones-observability), as one of the optional applications (eApps, eBrowser, eOffice), with "EI21 (eOffice identity to eSec, storage to eDB, AI to eAI)" in its gates and backlog row. Stage 10's evidence lane asks owning repositories' `ci.yml` for negative tests of the forbidden flows F28 to F34 (jobs TBD). The flow's break list item 19 ("Stage 10: application components duplicate core services") and item 28 ("components with no trust zone") name eOffice.

| Stage | eOffice | Evidence |
| --- | --- | --- |
| 4 Native build, 5 Verification | Own CI; not through ebuild or EoSim | `.github/workflows/ci.yml` |
| 6 Composition | Listed by the composer; no lock pin | embeddedos-stack `ecosystem.json` |
| 7 Release | Own release workflow; recent runs failed | `.github/workflows/release.yml`; #148 |
| 9 Deploy | Container, compose, Helm values, PM2; not an EoS device or gateway profile | `Dockerfile`, `docker-compose.yml`, `enterprise/helm/`, `ecosystem.config.js` |
| 10 Operate | Optional application with its own identity, storage and AI | [SYSTEM-OVERVIEW.md](SYSTEM-OVERVIEW.md) |
| 11 Update | Desktop self-update only | `desktop/auto-updater.js`; EI32 |
| 12 Feedback | Issues and linked-issue policy | `.github/workflows/linked-issue.yml` |

## Current state

- Server start, request handling and shutdown follow `packages/server/src/index.ts`; there is no service manager integration beyond PM2, Docker and Helm files.
- CI runs on every push and pull request without an approval gate; ten of fourteen workflow files are outside the organisation allowlist (table above).
- The Playwright suite in `e2e/tests/` is not run by any workflow (open issue [#125](https://github.com/embeddedos-org/eOffice/issues/125)); root `pnpm test:e2e` runs `playwright test` from the root, which has no Playwright config (the config is `e2e/playwright.config.ts`).
- `pnpm build:extension` points at `scripts/build-extension.js`, which does not exist; only `scripts/build-extension.sh` does (the repository `README.md` notes this).
- The release job's test step runs only the package suites (`packages/core`, `packages/server`, `packages/ebot-client`), not the root suite that `ci.yml` runs.
- The container build continues past failed component builds (`Dockerfile`; see [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md)).

## Target state (v10.2.1)

- All jobs live in the seven allowlisted files; `ci.yml` calls the organisation workflow guard; pull-request CI/CD waits for an approving review (EI18; open issue [#138](https://github.com/embeddedos-org/eOffice/issues/138)).
- One tag-triggered release path in `release.yml`, failing when the tag differs from the single version source, attaching checksums, SBOM, provenance and an EC07 manifest (EI27).
- Release signing is performed under the organisation release rules, separate from build (ADR-205 decision 1, flows F24 and F25, EB:B13), and embeddedos-stack pins the result (ADR-203).
- Application packages follow the release, install and update stages defined by EI32.
- In Stage 10 eOffice runs as a Z3 application that obtains identity from eSec, storage from eDB and AI from eAI (EI21), and its `ci.yml` carries the forbidden-flow negative tests that apply to a Z3 application.

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| Ten workflow files outside the allowlist; no workflow guard or approval gate in `ci.yml` | `.github/workflows/` listing; `governance/workflows.json` in embeddedos-org/.github | [#138](https://github.com/embeddedos-org/eOffice/issues/138), EI18 |
| Deploy jobs in `ci.yml` only `echo` and still report success; ADR-208 treats a stub as never a pass | `.github/workflows/ci.yml` (jobs `deploy-preview`, `deploy-production`) | [#147](https://github.com/embeddedos-org/eOffice/issues/147) |
| Playwright end-to-end suite is not run in CI, and the root `test:e2e` script has no config at the root | `e2e/playwright.config.ts`, `package.json`, `.github/workflows/ci.yml` | [#125](https://github.com/embeddedos-org/eOffice/issues/125) |
| The release workflow has no recent successful run, and no published GitHub release carries checksum, SBOM or signature files | `.github/workflows/release.yml`; `gh run list --workflow release.yml` (5 most recent runs failed); `gh release view` over all releases | [#148](https://github.com/embeddedos-org/eOffice/issues/148) |
| Four workflows create or update GitHub releases (three on a `v*` tag, one on a published release); EI27 asks for exactly one tag-triggered release path and no other workflow creating releases | `.github/workflows/release.yml`, `build-desktop.yml`, `book-build.yml`, `video-build.yml` | EI27 ([.github#60](https://github.com/embeddedos-org/.github/issues/60)) |
| `build:extension` script references a missing file | `package.json`, `scripts/build-extension.sh` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Release tests run a smaller suite than CI | `.github/workflows/release.yml` (job `test`), `.github/workflows/ci.yml` (job `test`) | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The container build reports success when component builds are skipped | `Dockerfile` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) (see [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md)) |
