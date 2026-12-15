# eOffice: Data flow

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Data objects and formats

No eOffice data object is a cross-repository format in the [contract index](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/contracts/contract-index.csv); all formats below are repository-local.

| Object | Format | Defined in | Moves between |
| --- | --- | --- | --- |
| Office documents (document, spreadsheet, presentation, note, form, planner board, sway, drive entry, database table, connect channel and message, version) | TypeScript models; JSON over HTTP; JSON files at rest | `packages/core/src/*-model.ts`, `packages/core/src/types.ts`, `packages/server/src/routes/` | Suite apps and API server |
| Uploaded files | Multipart upload (multer), stored as files | `packages/server/src/routes/drive.ts` | eDrive app and API server |
| Mail | IMAP messages parsed by `mailparser`; SMTP messages built by `nodemailer`; contacts, signatures and calendar events as JSON | `packages/server/src/services/email-service.ts`, `packages/server/src/routes/email.ts` | API server and external mail servers |
| Mail account settings | JSON file with encrypted credential fields | `packages/server/src/services/email-config.ts` | API server only |
| User accounts and sessions | User records (JSON); signed bearer tokens and refresh tokens | `packages/server/src/middleware/auth.ts`, `packages/server/src/routes/users.ts`, `apps/shared/config.ts` | Apps and API server |
| AI requests and responses | Chat message arrays (`role`, `content`) in OpenAI-compatible JSON; responses carry `content`, `model` and optional `usage` | `packages/server/src/services/ai-service.ts`, `packages/server/src/routes/ebot.ts` | Apps, API server, AI providers and EAI |
| Retrieval index and user memory | TF-IDF entries and memory records as JSON files | `packages/server/src/services/rag.ts`, `packages/server/src/services/user-memory.ts` | API server only |
| Real-time messages | JSON over WebSocket (`/ws/collab`, `/ws/signal`, `/ws/chat`) | `packages/server/src/services/collaboration.ts`, `signaling.ts`, `chat.ts` | Apps through the API server |
| Exports | Helpers named for HTML, Markdown, DOCX, PDF, CSV, XLSX and PPTX; output fidelity not verified | `packages/core/src/file-export.ts` | Browser download |
| Sync state (prototype) | Last-writer-wins map snapshot, in memory and JSON | `apps/shared/sync/lww-map.ts`, `apps/shared/sync/types.ts`, `docs/sync-crdt-vs-ot.md` | Not wired to a transport (the file says so) |
| Operations data | Audit log lines, request logs, Prometheus text metrics, optional Sentry events, analytics events | `packages/server/src/middleware/audit.ts`, `packages/server/src/services/metrics.ts`, `packages/server/src/services/sentry.ts`, `packages/server/src/services/analytics.ts` | API server, local disk, Prometheus, Sentry (if `SENTRY_DSN` is set) |
| Release artifacts | Desktop installers, `SHA256SUMS.txt`, CycloneDX and SPDX SBOMs, cosign bundles, container image | `.github/workflows/release.yml` | CI, GitHub Releases, GHCR |

## Flow diagram

```mermaid
flowchart LR
    app["Suite app (apps/*)"]
    client["apps/shared/config.ts API client"]
    mw["Middleware: auth, rate limit, sanitize, audit"]
    route["Resource router"]
    fstore[("FileStore JSON (~/.eoffice/data)")]
    up[("Uploads (~/.eoffice/uploads)")]
    ebot["/api/ebot router"]
    chain["AIService provider chain"]
    ext["OpenAI, Anthropic, Ollama"]
    eai["EAI server"]
    rb["Rule-based fallback"]
    mailr["Email router and service"]
    imap["IMAP and SMTP servers"]
    app --> client -->|"JSON over HTTP"| mw --> route
    route --> fstore
    route --> up
    mw --> ebot --> chain
    chain --> ext
    chain --> eai
    chain --> rb
    mw --> mailr --> imap
```

Caption: current state of the main request flows through the API server. The root web shell (`src/`) is not shown; its AI panel calls an external provider directly (`src/components/ai/AIPanel.tsx`).

## Persistence

| Store | Location | Defined in |
| --- | --- | --- |
| Resource data | One JSON file per key under `~/.eoffice/data/<resource>/` | `FileStore` in `packages/server/src/storage/store.ts`, constructed in each router |
| User records | `~/.eoffice/data/users/` | `packages/server/src/middleware/auth.ts` |
| Uploads | `~/.eoffice/uploads/` | `packages/server/src/routes/drive.ts` |
| Mail account settings | `~/.eoffice/email-accounts.json` | `packages/server/src/services/email-config.ts` |
| Retrieval index, user memory, analytics | `~/.eoffice/data/embeddings/`, `~/.eoffice/data/user-memory/`, `~/.eoffice/data/analytics/` | `rag.ts`, `user-memory.ts`, `analytics.ts` in `packages/server/src/services/` |
| SQLite database (when used) | `EOFFICE_DB_PATH`, default `~/.eoffice/eoffice.db` | `packages/server/src/storage/sqlite-store.ts` |
| Backups | `EOFFICE_BACKUP_DIR`, default `~/.eoffice/backups`, seven kept by default | `packages/server/src/services/backup.ts` |
| Audit log | `~/.eoffice/logs/audit.log` | `packages/server/src/middleware/audit.ts` |
| Container volume | `/data/.eoffice` mounted as `eoffice-data` | `docker-compose.yml` |
| Browser-side state | App settings and session state in the browser; Zustand stores in the root shell | `apps/shared/config.ts`, `src/store/documentStore.ts` |

## Provenance and evidence records

- **Release provenance (ADR-205 context).** The tag-triggered release job produces SHA-256 checksums, CycloneDX and SPDX SBOMs and cosign keyless signature bundles for desktop artifacts (`.github/workflows/release.yml`, job `create-release`). The job's success on any tag is not verified in this document.
- **Typed evidence (ADR-208).** eOffice produces no EC06 receipt or other typed evidence record. CI results exist only as GitHub Actions run status.
- **AI provenance.** The `/api/ebot/chat` response includes the `model` field of the provider that answered (`packages/server/src/routes/ebot.ts`); the convenience endpoints (for example `/api/ebot/summarize`) return only text, so the answering provider, including the rule-based fallback, is not recorded in their responses.
- **Data provenance.** Stored records carry no provenance fields defined by the organisation design (architecture.md §5.4 context fabric).

## Current state

- Every app talks to one API server over JSON/HTTP and WebSocket; the server persists to JSON files under the user's home directory (paths above).
- The server sends AI prompts, including document text and optional context, to whichever provider in the chain answers first (`packages/server/src/services/ai-service.ts`). External providers are reached only when their configuration is present (`.env.example` lists the variables).
- `docs/offline-first-guarantees.md` states that documents "are stored on-device in the app's local store" and that "the network is never in the read path". The suite apps load and save through the API client (`apps/shared/config.ts`), so the documented guarantee is **not verified** against the code.

## Target state (v10.2.1)

- Host storage goes through eDB (EI21); stored records gain provenance, freshness and ownership fields where the context fabric applies (architecture.md §5.4).
- AI requests go through eAI, which owns model admission with digest and signature checks; an unbuilt or unavailable backend returns an error, never stub success (ADR-207 decision 4, EI20, EI21).
- Identity claims in requests come from eSec (EI21).
- Release records follow EC07 (component manifest, SBOM and provenance with a single version source) so embeddedos-stack can compose eOffice by reference (ADR-203).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| No contract row defines the application-to-AI request interface eOffice uses; EC11 covers model bundles, not inference requests from applications | `packages/server/src/services/ai-service.ts` (EAI provider posts to `/v1/chat/completions`); `contract-index.csv` EC11 row | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| No contract row defines how applications obtain identity from eSec or storage from eDB, which EI21 requires | `contract-index.csv` (no identity or application-storage row naming eOffice); EI21 acceptance criterion 1 | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| When every provider fails, the chain answers with canned rule-based text and the convenience endpoints return it as a normal result without saying which provider answered; ADR-208 treats a stub as never a pass | `packages/server/src/services/ai-service.ts` (`RuleBasedProvider`), `packages/server/src/routes/ebot.ts` (`/summarize`) | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The offline-first document states that documents are stored on-device with no network in the read path; the suite apps load and save through the API server, and the document cites no test | `docs/offline-first-guarantees.md`, `apps/shared/config.ts` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| No typed evidence records (ADR-208) for builds or tests | `.github/workflows/ci.yml` uploads only the `dist` build artifact | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
