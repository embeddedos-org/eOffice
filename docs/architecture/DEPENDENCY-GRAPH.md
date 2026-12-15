# eOffice: Dependency graph

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Build and runtime dependencies

Declared ranges live in each `package.json`; exact resolutions live in `pnpm-lock.yaml` (lockfile version 9.0) for the workspace and in `desktop/package-lock.json` for the Electron wrapper. CI installs with `pnpm install --frozen-lockfile` (`.github/workflows/ci.yml`).

| Dependency | Declared in | Range | Resolved (lockfile) | Role |
| --- | --- | --- | --- | --- |
| pnpm | `package.json` `packageManager` | `pnpm@9.15.9` | exact | Workspace package manager |
| Node.js | `package.json` `engines`; CI `node-version`; `Dockerfile` | `>=18.0.0`; `'20'`; `node:20-alpine` | not pinned to a patch level | Runtime and build |
| TypeScript | `package.json` | `^5.5.3` | 5.7.3 | Type check and build |
| Vite | `package.json` | `^5.4.8` | 5.4.21 | App and shell bundler |
| React | `package.json`, `apps/*/package.json` | `^18.3.1` (root shell), `^18.2.0` (`apps/edocs`, `apps/enotes`), `^19.1.0` (the other ten apps) | 18.3.1 and 19.2.5 | UI; two React major versions in one workspace |
| TipTap | `package.json` | `^2.7.2` | see lockfile | Rich-text editor in the root shell |
| Vitest | `package.json`, `packages/server/package.json` | `^2.1.1` | 2.1.9 | Unit and integration tests |
| Playwright | `package.json` | `^1.47.2` | see lockfile | End-to-end tests (`e2e/`) |
| Express | `packages/server/package.json` | `^4.18.2` | 4.22.1 | HTTP server |
| ws | `packages/server/package.json` | `^8.16.0` | 8.20.0 | WebSocket services |
| better-sqlite3 | `packages/server/package.json` | `^11.6.0` | 11.10.0 | SQLite store (native build allowed in `pnpm-workspace.yaml`) |
| imapflow, nodemailer, mailparser | `packages/server/package.json` | `^1.0.162`, `^6.9.8`, `^3.6.9` | imapflow 1.3.2, nodemailer 6.10.1 | Mail |
| multer | `packages/server/package.json` | `^1.4.5-lts.1` | 1.4.5-lts.2 | Uploads |
| @sentry/node, @sentry/electron | `packages/server/package.json`, `desktop/package.json` | `^8.40.0`, `^5.7.0` | see lockfiles | Optional crash reporting |
| Electron, electron-builder, electron-updater | `desktop/package.json` | `^28.1.0`, `^24.9.1`, `^6.3.0` | Electron 28.3.3 | Desktop wrapper and updates |
| tsx | `packages/server/package.json` | `^4.7.0` | see lockfile; `ecosystem.config.js` points at `tsx@4.21.0` inside `node_modules/.pnpm` | Server dev runner and PM2 interpreter |

External services (runtime, not packages): OpenAI and Anthropic HTTP APIs, an Ollama server (`OLLAMA_URL`), an EAI server (`EAI_BASE_URL`), IMAP and SMTP servers, optional Sentry and Prometheus. They are configured by environment variables listed in `.env.example`; no version is pinned for any of them.

## Organisation repositories consumed and consuming

| Repository | Direction | How | Pinned? |
| --- | --- | --- | --- |
| eAI | Consumed at runtime (optional) | HTTP to `EAI_BASE_URL` using an OpenAI-compatible chat path (`packages/server/src/services/ai-service.ts`) | No version or contract |
| `.github` | Consumed in CI | Reusable `linked-issue-policy.yml` (`.github/workflows/linked-issue.yml`) | Yes, by commit SHA `9c70a24` |
| eApps | Consumes eOffice | Vendored copy, per [architecture.md §2](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/architecture.md#2-repository-and-artifact-ownership) | No (plain copy, EI21) |
| embeddedos-stack | Lists eOffice | `ecosystem.json` entry with path `apps/eOffice`, npm commands and release targets | No commit or digest pin for eOffice in a lock file was found |
| eSec, eDB | Target providers (EI21) | None today | Not applicable |

## Dependency diagram

```mermaid
graph LR
    apps["apps/* (12 packages)"] --> core["@eoffice/core"]
    apps -.->|"declared, not imported"| ebc["@eoffice/ebot-client"]
    ebc --> core
    server["@eoffice/server"] --> core
    server --> express["express 4"]
    server --> sqlite["better-sqlite3 11"]
    server --> mail["imapflow, nodemailer, mailparser"]
    server --> wslib["ws 8"]
    shell["root web shell (src/)"] --> react["react 18, tiptap 2, zustand"]
    apps --> react19["react 19 (10 apps), react 18 (2 apps)"]
    desktop["desktop/"] --> electron["electron 28"]
    server -.->|"HTTP, optional"| eai["eAI (EAI_BASE_URL)"]
    eapps["eApps"] -.->|"vendored copy"| apps
    target_esec["eSec (target)"] -.-> server
    target_edb["eDB (target)"] -.-> server
```

Caption: current state, except the two nodes labelled "target" (EI21).

## Licence notes

- `LICENSE` and `NOTICE` state the MIT License; `desktop/package.json` declares `MIT`.
- The root `package.json` declares `"license": "Apache-2.0"`, which disagrees with `LICENSE`.
- The workspace packages (`packages/*/package.json`, `apps/*/package.json`) declare no `license` field.
- No third-party licence inventory is committed. The release job generates CycloneDX and SPDX SBOMs at tag time (`.github/workflows/release.yml`); their content is not reviewed here.

## Current state

- Several root dependencies have no import in source; they appear only as `manualChunks` entries in `vite.config.ts` or not at all: `yjs`, `y-websocket`, `socket.io-client`, `hyperformula`, `xlsx`, `pdfjs-dist`, `mammoth`, `katex`, `mermaid`, `openai` (checked with `rg` for quoted imports across `*.ts`, `*.tsx` and `*.js`, excluding `node_modules`).
- Eleven apps declare `@eoffice/ebot-client` but call the server through `apps/shared/config.ts` instead.
- `ecosystem.config.js` hard-codes a developer's absolute working directory and Node path, so the PM2 configuration is not portable as committed.

## Target state (v10.2.1)

- eOffice publishes an EC07 component manifest (`components.embeddedos.org/v1`, schema in embeddedos-stack `schemas/component-v1.md`) with artifact digests, dependency and licence data and a single version source.
- embeddedos-stack pins eOffice by commit and digest; eApps consumes it by pinned ref with digest, signature and compatibility fields (ADR-203, EI21).
- Runtime dependencies on eSec (identity), eDB (storage) and eAI (AI) replace the in-repository implementations (EI21), each through a contract row in the index (ADR-203 decision 2).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| No EC07 component manifest; no single version source | No `components.embeddedos.org` manifest in the repository; versions differ in `package.json`, `packages/server/package.json`, `build.yaml` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| eApps holds a vendored copy instead of a pinned ref | architecture.md §2, eApps row | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| Licence declared as Apache-2.0 in root `package.json` but MIT in `LICENSE` and `NOTICE` | `package.json`, `LICENSE`, `NOTICE` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Declared but unused root dependencies widen the install and SBOM surface | `package.json`, `vite.config.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The composer's eOffice entry uses npm commands and a `dist` script the repository does not define | `ecosystem.json` in embeddedos-stack, `package.json` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| PM2 configuration hard-codes a developer's absolute paths | `ecosystem.config.js` (`cwd`, `PATH`) | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
