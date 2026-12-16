# eOffice: Dependency graph

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Build and runtime dependencies

Declared ranges live in each `package.json`; exact resolutions live in `pnpm-lock.yaml` (lockfile version 9.0) for the workspace and in `desktop/package-lock.json` for the Electron wrapper. CI installs with `pnpm install --frozen-lockfile` (`.github/workflows/ci.yml`). `packages/core` has no runtime dependency (`packages/core/package.json`). No third-party source is vendored in the tree.

| Dependency | Declared in | Range | Resolved (lockfile) | Role |
| --- | --- | --- | --- | --- |
| pnpm | `package.json` `packageManager`; `Dockerfile` | `pnpm@9.15.9`; `corepack prepare pnpm@latest` in both `Dockerfile` stages | exact in `package.json`; unpinned in `Dockerfile` | Workspace package manager |
| Node.js | `package.json` `engines`; CI `node-version`; `Dockerfile` | `>=18.0.0`; `'20'` (`ci.yml`, `release.yml`, `build-desktop.yml`), matrix 18, 20, 22 (`nightly.yml`, `weekly.yml`); `node:20-alpine` | not pinned to a patch level | Runtime and build |
| TypeScript | `package.json`, `packages/*/package.json` | `^5.5.3`, `^5.3.3` | 5.7.3 | Type check and build |
| Vite | `package.json`, `apps/*/package.json` | `^5.4.8` (root shell), `^5.0.12` (`apps/edocs`, `apps/enotes`), `^6.3.1` (the other ten apps) | 5.4.21 and 6.4.2 | App and shell bundler; two major versions in one workspace |
| React | `package.json`, `apps/*/package.json` | `^18.3.1` (root shell), `^18.2.0` (`apps/edocs`, `apps/enotes`), `^19.1.0` (the other ten apps) | 18.3.1 and 19.2.5 | UI; two React major versions in one workspace |
| react-router-dom, zustand, i18next | `package.json` | `^6.26.0`, `^4.5.5`, `^23.15.1` | 6.30.3, 4.5.7, 23.16.8 | Root shell routing, state and translations |
| TipTap | `package.json` | `^2.7.2` (23 `@tiptap/*` packages) | 2.27.2 (`@tiptap/react`) | Rich-text editor in the root shell |
| vite-plugin-pwa | `package.json` | `^0.20.5` | 0.20.5 | PWA build of the root shell |
| Vitest | `package.json`, `packages/*/package.json` | `^2.1.1` | 2.1.9 | Unit and integration tests |
| jsdom, supertest | `package.json`, `packages/server/package.json` | `^25.0.1`, `^7.2.2` | 25.0.1, 7.2.2 | Test environment and HTTP test client |
| Playwright | `package.json` | `^1.47.2` | 1.60.0 | End-to-end tests (`e2e/`) |
| ESLint | `package.json` | `^9.11.1` | 9.39.4 | Lint (`eslint.config.js`) |
| Express, cors, dotenv | `packages/server/package.json` | `^4.18.2`, `^2.8.5`, `^16.3.1` | 4.22.1, 2.8.6, 16.6.1 | HTTP server |
| ws | `packages/server/package.json` | `^8.16.0` | 8.20.0 (8.20.1 and 6.2.4 also resolved for other packages) | WebSocket services |
| better-sqlite3 | `packages/server/package.json` | `^11.6.0` | 11.10.0 | SQLite store (native build allowed in `pnpm-workspace.yaml` `allowBuilds`) |
| imapflow, nodemailer, mailparser | `packages/server/package.json` | `^1.0.162`, `^6.9.8`, `^3.6.9` | 1.3.2, 6.10.1, 3.9.8 | Mail |
| multer | `packages/server/package.json` | `^1.4.5-lts.1` | 1.4.5-lts.2 | Uploads |
| @sentry/node, @sentry/electron | `packages/server/package.json`, `desktop/package.json` | `^8.40.0`, `^5.7.0` | 8.55.2 (`@sentry/node`) | Optional crash reporting |
| Electron, electron-builder, electron-updater | `desktop/package.json` | `^28.1.0`, `^24.9.1`, `^6.3.0` | Electron 28.3.3, electron-builder 24.13.3 (`desktop/package-lock.json`) | Desktop wrapper and updates |
| tsx | `packages/server/package.json` | `^4.7.0` | 4.21.0; `ecosystem.config.js` points at `tsx@4.21.0` inside `node_modules/.pnpm` | Server dev runner and PM2 interpreter |
| Manim and Python | `.github/workflows/video-build.yml` | `python-version: '3.11'`, `manim==0.18.1` | exact (pip) | Promo video (`promo/`) |

### Workflow action pins

All actions are pinned by major tag except the organisation reusable workflow, which is pinned by commit (`.github/workflows/*.yml`).

| Action | Pin | Used in |
| --- | --- | --- |
| `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`, `actions/download-artifact`, `pnpm/action-setup` | `@v4` | most workflows |
| `softprops/action-gh-release` | `@v2` | `release.yml`, `book-build.yml`, `video-build.yml` |
| `anchore/sbom-action`, `sigstore/cosign-installer` | `@v0`, `@v3` | `release.yml` |
| `docker/setup-qemu-action`, `docker/setup-buildx-action`, `docker/login-action`, `docker/build-push-action` | `@v3`, `@v3`, `@v3`, `@v6` | `release.yml` (job `docker`) |
| `github/codeql-action/*` | `@v3` | `codeql.yml`, `scorecard.yml` |
| `ossf/scorecard-action` | `@v2.4.0` | `scorecard.yml` |
| `embeddedos-org/.github/.github/workflows/linked-issue-policy.yml` | `@9c70a2440f2cfca5551523fc0a18d7e77bf31ab3` | `linked-issue.yml` |

### External services

Runtime services, not packages: OpenAI and Anthropic HTTP APIs, an Ollama server (`OLLAMA_URL`), an EAI server (`EAI_BASE_URL`), IMAP and SMTP servers, optional Sentry and Prometheus, public STUN servers for calls (`apps/econnect/src/hooks/useVideoCall.ts`) and a web-font host referenced by `index.html`. They are configured by environment variables listed in `.env.example` or by constants in the cited files; no version is pinned for any of them.

### Version sources

| Version string | Where |
| --- | --- |
| 1.0.0 | `package.json`, `enterprise/helm/Chart.yaml` (`version`, `appVersion`) |
| 3.0.1 | `packages/*/package.json`, `apps/*/package.json`, `desktop/package.json`, `extensions/vscode/package.json`; latest git tag `v3.0.1` |
| 3.0.0 | `CITATION.cff` |
| 2.0.0 | `/api/health` and the start-up log line in `packages/server/src/index.ts`; `extensions/browser/manifest.json`; title of `docs/DEPLOYMENT_RUNBOOK.md` |
| 0.1.0 | `build.yaml`; `VERSION` and every `APP_REGISTRY` entry in `packages/core/src/constants.ts` |

## Organisation repositories consumed and consuming

| Repository | Direction | How | Pinned? |
| --- | --- | --- | --- |
| eAI | Consumed at runtime (optional) | HTTP to `EAI_BASE_URL` using an OpenAI-compatible chat path (`packages/server/src/services/ai-service.ts`) | No version or contract |
| `.github` | Consumed in CI | Reusable `linked-issue-policy.yml` (`.github/workflows/linked-issue.yml`) | Yes, by commit SHA `9c70a24` |
| eApps | Consumes eOffice | Vendored copy, per [architecture.md §2](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/architecture.md#2-repository-and-artifact-ownership); `extensions/README.md` says the extensions were merged into eApps | No (plain copy, EI21) |
| embeddedos-stack | Lists eOffice | `ecosystem.json` entry with path `apps/eOffice`, npm commands and release targets | No commit or digest pin for eOffice in a lock file was found |
| eSec, eDB | Target providers (EI21) | None today | Not applicable |
| eFlow, eSyncBridge-Agents | Target peers for the Enterprise cluster (flow F26) | None today | Not applicable |
| eVera | Catalog owner of Agent/MCP, which eOffice duplicates | None | Not applicable |
| EoSim | Named by a page bundled in the browser extension (`extensions/browser/apps/eosim-play.html`) | Static page; no code dependency | Not applicable |

## Dependency diagram

```mermaid
graph LR
    apps["apps/* (12 packages)"] --> core["@eoffice/core"]
    apps -.->|"declared, not imported"| ebc["@eoffice/ebot-client"]
    ebc -->|"agents import apps/shared/config.ts"| shared["apps/shared"]
    apps --> shared
    server["@eoffice/server"] --> core
    server --> express["express 4.22"]
    server --> sqlite["better-sqlite3 11.10"]
    server --> mail["imapflow, nodemailer, mailparser"]
    server --> wslib["ws 8.20"]
    shell["root web shell (src/)"] --> react18["react 18.3, tiptap 2.27, zustand 4.5, vite 5.4"]
    apps --> react19["react 19.2 and vite 6.4 (10 apps); react 18.3 and vite 5.4 (2 apps)"]
    desktop["desktop/"] --> electron["electron 28.3"]
    server -.->|"HTTP, optional"| eai["eAI (EAI_BASE_URL)"]
    eapps["eApps"] -.->|"vendored copy"| apps
    target_esec["eSec (target)"] -.-> server
    target_edb["eDB (target)"] -.-> server
```

Caption: current state, except the two nodes labelled "target" (EI21).

## Licence notes

- `LICENSE` and `NOTICE` state the MIT License; `desktop/package.json` and `CITATION.cff` declare `MIT`.
- The root `package.json` declares `"license": "Apache-2.0"`, which disagrees with `LICENSE`.
- The workspace packages (`packages/*/package.json`, `apps/*/package.json`) declare no `license` field.
- No third-party licence inventory is committed. The release job generates CycloneDX and SPDX SBOMs at tag time (`.github/workflows/release.yml`); their content is not reviewed here.

## Current state

- Several root dependencies have no import in source; they appear only as `manualChunks` entries in `vite.config.ts` or not at all: `yjs`, `y-websocket`, `socket.io-client`, `hyperformula`, `xlsx`, `pdfjs-dist`, `mammoth`, `katex`, `mermaid`, `openai` (checked with `rg` for quoted imports across `*.ts`, `*.tsx` and `*.js`, excluding `node_modules`).
- Eleven apps declare `@eoffice/ebot-client` but call the server through `apps/shared/config.ts` instead; the package's agent module depends back on `apps/shared/config.ts`, so a library package imports application code.
- The workspace resolves two React and two Vite major versions (table above).
- `ecosystem.config.js` hard-codes a developer's absolute working directory and Node path, so the PM2 configuration is not portable as committed.
- The root `Dockerfile` installs the latest pnpm through corepack instead of the `packageManager` pin, and the enterprise image installs pnpm with `npm install -g pnpm` (`enterprise/docker/Dockerfile`).

## Target state (v10.2.1)

- eOffice publishes an EC07 component manifest (`components.embeddedos.org/v1`, schema in embeddedos-stack `schemas/component-v1.md`) with artifact digests, dependency and licence data and a single version source (EI27, EI35).
- embeddedos-stack pins eOffice by commit and digest; eApps consumes it by pinned ref with digest, signature and compatibility fields (ADR-203, EI21, EI32).
- Runtime dependencies on eSec (identity), eDB (storage) and eAI (AI) replace the in-repository implementations (EI21), each through a contract row in the index (ADR-203 decision 2).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| No EC07 component manifest; no single version source (five different version strings, table above) | No `components.embeddedos.org` manifest in the repository; version sources table | [#145](https://github.com/embeddedos-org/eOffice/issues/145), EI35 [#142](https://github.com/embeddedos-org/eOffice/issues/142) |
| eApps holds a vendored copy instead of a pinned ref | architecture.md §2, eApps row | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| Licence declared as Apache-2.0 in root `package.json` but MIT in `LICENSE` and `NOTICE` | `package.json`, `LICENSE`, `NOTICE` | [#149](https://github.com/embeddedos-org/eOffice/issues/149) |
| Declared but unused root dependencies widen the install and SBOM surface | `package.json`, `vite.config.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The composer's eOffice entry uses npm commands and a `dist` script the repository does not define | `ecosystem.json` in embeddedos-stack, `package.json` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| PM2 configuration hard-codes a developer's absolute paths | `ecosystem.config.js` (`cwd`, `PATH`) | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The container build does not use the pinned pnpm version and continues when a component build or the frozen install fails (`pnpm --filter @eoffice/core build \|\| true`, per-app `\|\| echo "WARN: $app build skipped"`, server `pnpm build \|\| true`, `pnpm install --prod --frozen-lockfile \|\| pnpm install --prod`); ADR-208 decision 3 treats a skipped step as never a pass | `Dockerfile` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
