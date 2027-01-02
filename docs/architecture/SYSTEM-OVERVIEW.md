# eOffice: System overview

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Purpose and scope

eOffice is a pnpm monorepo of browser-based office applications and the Node.js API server they call (`package.json`, `pnpm-workspace.yaml`). It contains:

- Eleven Vite + React suite apps and a launcher under `apps/` (`apps/edocs`, `apps/esheets`, `apps/eslides`, `apps/enotes`, `apps/email`, `apps/edb`, `apps/edrive`, `apps/econnect`, `apps/eforms`, `apps/esway`, `apps/eplanner`, `apps/launcher`), with shared client code in `apps/shared/`.
- Three workspace packages: `packages/core` (data models and file export), `packages/ebot-client` (HTTP client for an eBot or EAI server) and `packages/server` (Express REST API and WebSocket services).
- A separate root web shell in `src/` (Writer, Calc, Impress, PDF, Files, Templates and Settings pages under `src/pages/`) with a PWA build configured in `vite.config.ts`.
- Packaging around these: standalone HTML pages in `browser/`, an Electron wrapper in `desktop/`, editor and browser extensions in `extensions/`, and container and deployment files (`Dockerfile`, `docker-compose.yml`, `enterprise/`).

In the organisation design eOffice is an optional L9 application (adoption map) and a Z3 component (architecture.md §5.3 lists third-party apps and enterprise connectors in Z3). The design gives it four responsibilities; the [README traceability table](README.md#design-flow-traceability) gives the status of each:

| Design source | Responsibility | Status at c5e985a |
| --- | --- | --- |
| Component catalog, Enterprise row | With eSyncBridge-Agents: "approved connector auth -> scoped workflow/data" (flow F26), with allowlist, consent and no physical command path | Partial: integration packages and mail exist; no workflow path |
| Capability register S2-41 eChat | With eApps: integrate an approved messaging service with identities, retention, scoped channels and loop prevention | Partial: own chat service (`packages/server/src/services/chat.ts`) |
| Capability register S2-42 eMeet | With eApps: test consent, identity, media permissions and network loss | Partial: own signalling relay (`packages/server/src/services/signaling.ts`); no tests |
| End-to-end flow Stage 10, EI21 | Optional application with identity from eSec, storage from eDB and AI from eAI | Not implemented (own identity, storage and AI) |

Functions the design gives to other owners also exist here: an agent layer (`packages/ebot-client/src/agents/index.ts`; catalog Agent/MCP is eVera and eFlow) and retrieval and memory services (`packages/server/src/services/rag.ts`, `user-memory.ts`; catalog Context fabric is eDB, eSec and eFlow).

## Out of scope

- Device runtime, HAL, drivers, boot and firmware update: owned by eos, eBoot and eFirmware. eOffice has no embedded or device code.
- Physical control: ADR-207 forbids any application path to HAL or actuators; eOffice has none.
- Model admission and tensor runtime (eAI), host storage and provenance (eDB), identity and policy (eSec). eOffice implements its own versions of identity, storage and AI provider access today; EI21 moves them to these owners.
- Composition and pinning of eOffice into a stack: owned by embeddedos-stack (ADR-203).
- Durable workflow and agent runtime (eFlow, eVera) and enterprise connector bridging beyond eOffice's own integrations (eSyncBridge-Agents).

## Context diagram

```mermaid
flowchart LR
    user(["Office user (browser, desktop or extension)"])
    subgraph eoffice["eOffice repository"]
        apps["Suite apps and launcher (apps/)"]
        shell["Root web shell (src/)"]
        server["API server (packages/server)"]
        ext["Extensions (extensions/)"]
    end
    hosts["Host products: VS Code, JetBrains, Obsidian, Raycast, Slack, GitHub, Google Workspace, Microsoft 365"]
    eflow["eFlow and eSyncBridge-Agents (target, flow F26)"]
    ai["External AI providers: OpenAI, Anthropic, Ollama"]
    eai["EAI server (EAI_BASE_URL)"]
    mail["IMAP and SMTP servers"]
    fs[("Local filesystem (~/.eoffice)")]
    eapps["eApps (vendored copy)"]
    stack["embeddedos-stack (ecosystem.json entry)"]
    user --> apps
    user --> shell
    apps -->|"REST and WebSocket"| server
    shell -->|"HTTPS"| ai
    server -->|"HTTPS"| ai
    server -->|"HTTP"| eai
    server -->|"IMAP and SMTP"| mail
    server --> fs
    eapps -.->|"copies"| eoffice
    stack -.->|"lists"| eoffice
    hosts --> ext
    ext -->|"HTTP /api"| server
    server -.->|"target"| eflow
```

Caption: current state, except the eFlow and eSyncBridge-Agents node (target). The eApps copy is stated in [architecture.md §2](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/architecture.md#2-repository-and-artifact-ownership) ("Vendors plain copies of eDB, eBrowser and eOffice"); the composer lists eOffice in its `ecosystem.json` with path `apps/eOffice`.

## Deployment and build targets

| Target | How it is built or run | Evidence |
| --- | --- | --- |
| Suite apps (web) | `vite build` per app; `build-all-apps.sh` builds all twelve | `apps/*/vite.config.ts`, `build-all-apps.sh` |
| Root web shell and PWA | `pnpm build`, `pnpm build:pwa` | `package.json`, `vite.config.ts` |
| API server (Node.js) | `pnpm --filter @eoffice/server dev` (tsx) or `node dist/index.js` | `packages/server/package.json` |
| Server, cluster mode | `packages/server/src/cluster.ts` forks workers | `packages/server/src/cluster.ts` |
| Server, PM2 | `ecosystem.config.js`, canary `ecosystem.canary.config.js` | both files |
| Container image | Two-stage `node:20-alpine` image exposing port 3001; pushed to GHCR on `v*` tags | `Dockerfile`, `.github/workflows/release.yml` (job `docker`) |
| Compose and Helm | API server behind nginx; monitoring configs; Helm `Chart.yaml` and `values.yaml` only (no `templates/`), for an enterprise image that does not match the server (see [COMPONENT-DESIGN.md](COMPONENT-DESIGN.md#enterprise-deployment-enterprise)) | `docker-compose.yml`, `enterprise/helm/Chart.yaml`, `enterprise/nginx/nginx.conf`, `enterprise/monitoring/prometheus.yml` |
| Desktop | Electron with `electron-builder` for Windows, macOS and Linux | `desktop/package.json`, `.github/workflows/build-desktop.yml` |
| Browser and editor extensions | Per-extension builds; only the browser package is built in CI; Chrome MV3 manifest in `extensions/browser/manifest.json` | `extensions/README.md`, `.github/workflows/build-extension.yml` |
| Standalone HTML | One HTML file per app | `browser/index.html`, `browser/edocs.html` |

`build.yaml` declares platforms `linux-x64`, `windows-x64`, `darwin-arm64` and `web`; no CI job reads `build.yaml` at this commit (checked with `rg build.yaml .github/workflows`, no match).

## Current state

- Status: the repository `README.md` labels itself "Experimental / under active development" and "a working prototype, not a production office suite". The audited maturity is Experimental.
- Versions disagree: root `package.json` is `1.0.0`, workspace packages are `3.0.1` (`packages/server/package.json`), `build.yaml` and `VERSION` in `packages/core/src/constants.ts` are `0.1.0`, `CITATION.cff` is `3.0.0`, and the server's `/api/health` handler reports `2.0.0` (`packages/server/src/index.ts`). Git tags run up to `v3.0.1`. The full list is in [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md#version-sources).
- The server mounts fourteen authenticated routers plus `/api/auth` (`packages/server/src/index.ts`); the analytics and backup routers exist (`packages/server/src/routes/analytics.ts`, `packages/server/src/routes/backup.ts`) but are not mounted.
- Only eDocs, eDrive and eMail use the API server for their data; eNotes and ePlanner use browser storage and five apps keep data in component state only ([DATA-FLOW.md](DATA-FLOW.md#client-side-persistence-per-app)).
- Identity, storage and AI provider access are implemented inside the repository: the user store in `packages/server/src/middleware/auth.ts`, file and SQLite stores in `packages/server/src/storage/`, and the AI provider chain in `packages/server/src/services/ai-service.ts`. This matches the end-to-end flow statement for Stage 10: "eOffice: it runs its own identity and user store, storage and AI providers (EI21)".
- Status documents conflict, as the repository `README.md` itself warns (`APPS_STATUS.md`, `FEATURE_VALIDATION.md`).

## Target state (v10.2.1)

- eOffice stays an optional L9 application and a Z3 component; it never becomes a dependency of the device runtime (ADR-207, architecture.md §1.2).
- Identity comes from eSec, storage from eDB and AI from eAI; no repository-local identity authority is used in an EoS profile (ADR-207 decision 8, EI21 acceptance criterion 1).
- eOffice is composed by reference from embeddedos-stack and consumed by eApps through pinned refs with digest, signature and compatibility fields instead of a vendored copy (ADR-203, EI21 acceptance criterion 2, EC07).
- Public status uses the organisation maturity scale and links evidence (EI16).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| Identity, storage and AI provider access live in eOffice instead of eSec, eDB and eAI | `packages/server/src/middleware/auth.ts`, `packages/server/src/storage/store.ts`, `packages/server/src/services/ai-service.ts` | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| Five different version strings for one product; EC07 asks for a single version source | `package.json` (1.0.0), `packages/server/package.json` (3.0.1), `CITATION.cff` (3.0.0), `/api/health` in `packages/server/src/index.ts` (2.0.0), `build.yaml` and `packages/core/src/constants.ts` (0.1.0) | [#145](https://github.com/embeddedos-org/eOffice/issues/145), EI35 [#142](https://github.com/embeddedos-org/eOffice/issues/142) |
| Superlative product claims without evidence ("world's most advanced", "Better than MS Office") and a GitHub release titled "v1.4.0 — Production Ready" while audited maturity is Experimental | `package.json` description, `public/manifest.json`, `src/pages/HomePage.tsx`, `index.html`; release list via `gh release list` | EI16 |
| The composer's entry for eOffice uses npm commands (`npm test`, `npm run build && npm run dist`) and `build.yaml` uses `npm ci`, but the repository is a pnpm workspace with no `dist` script | `ecosystem.json` in embeddedos-stack (eOffice entry), `build.yaml`, `package.json`, `pnpm-workspace.yaml` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The design is silent on whether an optional L9/Z3 office suite with outbound AI and mail connections needs EI14 Z3 admission; EI14 does not list eOffice | architecture.md §5.3 (Z3 admission, EI14); EI14 `owner_repo` list | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The design gives eOffice the Enterprise cluster (flow F26) and joint ownership of S2-41 and S2-42, but no backlog item allocates these and the code implements its own chat and signalling instead of adapters to approved services | `baseline/component-catalog.md`, `baseline/capability-register.md`, `crosswalk.md` T25; `packages/server/src/services/chat.ts`, `packages/server/src/services/signaling.ts` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) (see [README.md](README.md#gaps)) |
