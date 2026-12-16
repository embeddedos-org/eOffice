# eOffice: Data flow

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

## Data objects and formats

No eOffice data object is a cross-repository format in the [contract index](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/contracts/contract-index.csv); all formats below are repository-local. The interfaces EI21 needs (application-to-AI requests, identity, application storage) have no contract row yet (#143, #144).

| Object | Format | Defined in | Moves between |
| --- | --- | --- | --- |
| Office documents (document, spreadsheet, presentation, note, form, planner board, sway, drive entry, database table, connect channel and message, version) | TypeScript types in `packages/core/src/types.ts` (43 exported types); JSON over HTTP; JSON files at rest | `packages/core/src/*-model.ts`, `packages/server/src/routes/` | Apps (where wired), API server |
| Spreadsheet workbook | `SpreadsheetModel.toJSON()` object; CSV through `exportCSV` and `importCSV` | `packages/core/src/spreadsheet-model.ts` | eSheets component state; server `/api/spreadsheets` (no client) |
| Uploaded files | Multipart upload (multer, field `file`), stored as files with a `DriveFile` record | `packages/server/src/routes/drive.ts` | eDrive app and API server |
| Mail | IMAP messages parsed by `mailparser` into `EmailMessage` (`packages/server/src/services/email-service.ts`); SMTP messages built by `nodemailer` with up to 10 attachments; contacts, signatures and calendar events as JSON | `packages/server/src/routes/email.ts` | API server and external mail servers |
| Mail account settings | JSON file with `aes-256-gcm`-encrypted credential fields | `packages/server/src/services/email-config.ts` | API server only |
| User accounts and sessions | User records (JSON); signed bearer tokens (1 hour) and refresh tokens (7 days) | `packages/server/src/middleware/auth.ts`, `packages/server/src/routes/users.ts`, `apps/shared/config.ts` | Apps and API server |
| AI requests and responses | `ChatMessage` arrays (`role`, `content`) in OpenAI-compatible JSON; `ChatResponse` carries `content`, `model` and optional `usage` | `packages/server/src/services/ai-service.ts`, `packages/server/src/routes/ebot.ts` | Apps, API server, AI providers and EAI |
| Retrieval index and user memory | `DocumentIndex` entries with TF-IDF maps; `UserMemory` records (preferences, actions, writing style, recipients, searches) as JSON files | `packages/server/src/services/rag.ts`, `packages/server/src/services/user-memory.ts` | API server only |
| Collaboration messages | JSON over `/ws/collab`: `join`, `edit` (whole `content`, `position`), `cursor`, `selection`; server replies `init` (content, version, users), `user-joined`, `user-left`, `error` | `packages/server/src/services/collaboration.ts` | eDocs, eSheets, eSlides through the API server |
| Call signalling | JSON over `/ws/signal`: `join-call`, `offer`, `answer`, `ice-candidate`, media-state events; media itself is peer to peer | `packages/server/src/services/signaling.ts`, `apps/econnect/src/hooks/useVideoCall.ts` | eConnect peers |
| Chat messages | JSON over `/ws/chat` (`ChatMessage` with `type`, `channelId`, `content`, `replyTo`, `reaction`, `timestamp`) | `packages/server/src/services/chat.ts` | eConnect through the API server |
| Exports | Built in the browser with the Blob API: HTML (`.html`), Markdown (`.md`), Word 2003 XML (`.doc`, `application/msword`), print window for PDF, CSV (`.csv`), SpreadsheetML 2003 (`.xls`), flat XML presentation package (`.ppt`). The function names say DOCX, XLSX and PPTX; the files are not Office Open XML ZIP packages | `packages/core/src/file-export.ts` | Browser download |
| Sync state (prototype) | `LWWMapSnapshot` (entries with `ts` and `nodeId`) in memory and JSON | `apps/shared/sync/lww-map.ts`, `apps/shared/sync/types.ts`, `docs/sync-crdt-vs-ot.md` | Not wired to a transport (the file says so) |
| Operations data | Audit log lines, request logs, Prometheus text metrics (`eoffice_*` series), optional Sentry events, analytics events and crash reports | `packages/server/src/middleware/audit.ts`, `packages/server/src/services/metrics.ts`, `packages/server/src/services/sentry.ts`, `packages/server/src/services/analytics.ts` | API server, local disk, Prometheus, Sentry (if `SENTRY_DSN` is set) |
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
    ls[("Browser localStorage")]
    app --> client -->|"JSON over HTTP"| mw --> route
    app --> ls
    route --> fstore
    route --> up
    mw --> ebot --> chain
    chain --> ext
    chain --> eai
    chain --> rb
    mw --> mailr --> imap
```

Caption: current state of the main request flows through the API server. The root web shell (`src/`) is not shown; its AI panel calls an external provider directly (`src/components/ai/AIPanel.tsx`) and it persists through Zustand `persist`.

```mermaid
sequenceDiagram
    participant A as Editor in app A
    participant S as /ws/collab (collaboration.ts)
    participant B as Editor in app B
    A->>S: join(docId, userName)
    S-->>A: init(content, version, users)
    S-->>B: user-joined
    A->>S: edit(content, position)
    S->>S: replace room content and increment version
    S-->>B: edit(content, version)
    B->>S: edit(content, position)
    S->>S: replace room content and increment version
    S-->>A: edit(content, version)
```

Caption: current state. Each edit carries the whole document and replaces the server copy; there is no merge (`packages/server/src/services/collaboration.ts`).

## Client-side persistence per app

| App | Where data lives | Evidence |
| --- | --- | --- |
| eDocs | Server `/api/documents`, with a `localStorage` copy (`edocs-documents`) as fallback | `apps/edocs/src/App.tsx` |
| eDrive | Server `/api/drive` and uploads | `apps/edrive/src/hooks/useDrive.ts` |
| eMail | Messages on the server `/api/email`; contacts, signatures (`eoffice-email-signatures`) and rules (`eoffice-email-rules`) in `localStorage` | `apps/email/src/hooks/useMailbox.ts`, `apps/email/src/App.tsx`, `apps/email/src/components/SignatureEditor.tsx`, `apps/email/src/components/RulesEditor.tsx` |
| eNotes | `localStorage` (`enotes-data`, `enotes-notebooks`) | `apps/enotes/src/App.tsx` |
| ePlanner | `localStorage` (`eplanner-data`) | `apps/eplanner/src/hooks/usePlanner.ts` |
| eSheets, eSlides, eDB app, eForms, eSway | React component state only; lost on reload | `apps/esheets/src/hooks/useSpreadsheet.ts`, `apps/eslides/src/hooks/usePresentation.ts`, `apps/edb/src/hooks/useDatabase.ts`, `apps/eforms/src/hooks/useFormBuilder.ts`, `apps/esway/src/hooks/useSway.ts` |
| eConnect | Server memory (`messageHistory` in `packages/server/src/services/chat.ts`) | `apps/econnect/src/hooks/useConnect.ts` |
| Root web shell | Zustand `persist` stores `eoffice-documents`, `eoffice-theme` | `src/store/documentStore.ts`, `src/store/themeStore.ts` |
| Standalone pages | `localStorage` in each `browser/*.html` | `browser/edocs.html`, `browser/enotes.html` |

## Persistence

| Store | Location | Defined in |
| --- | --- | --- |
| Resource data | One JSON file per key under `~/.eoffice/data/<resource>/` (directories `documents`, `doc-comments`, `notes`, `spreadsheets`, `presentations`, `boards`, `forms`, `form-submissions`, `versions`, `databases`, `drive`, `channels`, `channel-messages`, `sway`, `notifications`, `contacts`, `signatures`, `events`) | `FileStore` in `packages/server/src/storage/store.ts`, constructed in each router |
| User records | `~/.eoffice/data/users/` | `packages/server/src/middleware/auth.ts` |
| Uploads | `~/.eoffice/uploads/` | `packages/server/src/routes/drive.ts` |
| Mail account settings | `~/.eoffice/email-accounts.json` | `packages/server/src/services/email-config.ts` |
| Retrieval index, user memory, analytics | `~/.eoffice/data/embeddings/`, `~/.eoffice/data/user-memory/`, `~/.eoffice/data/analytics/{events,crashes,...}` | `rag.ts`, `user-memory.ts`, `analytics.ts` in `packages/server/src/services/` |
| SQLite database (when used) | `EOFFICE_DB_PATH`, default `~/.eoffice/eoffice.db` | `packages/server/src/storage/sqlite-store.ts` |
| Backups | `EOFFICE_BACKUP_DIR`, default `~/.eoffice/backups`, seven kept by default | `packages/server/src/services/backup.ts` |
| Audit log | `~/.eoffice/logs/audit.log` | `packages/server/src/middleware/audit.ts` |
| In-memory state | Collaboration rooms, call rooms, chat channels and history; lost on restart | `packages/server/src/services/collaboration.ts`, `signaling.ts`, `chat.ts` |
| Container volume | `/data/.eoffice` mounted as `eoffice-data` | `docker-compose.yml` |
| Service-worker caches | `eoffice-cache-v2`, `eoffice-api-cache-v1` | `web/service-worker.js` |

## Flow-matrix participation

The baseline [flow matrix](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/baseline/flow-matrix.csv) rows that name a role eOffice holds or must deny. The authority and negative-acceptance columns are copied from the matrix.

| Flow | Source -> destination | eOffice role | Required authority or constraint | Negative acceptance | Status |
| --- | --- | --- | --- | --- | --- |
| flow F26 | Z3 enterprise connector -> Z2 workflowd (proposal/data, scoped adapter) | Producer, as catalog Enterprise home | specific user rights and connector consent, no device commands | unapproved recipient/channel or data scope | Not implemented: no workflow client |
| flow F12 | Z2 state/context -> Z3 agent (bounded authorized view) | Consumer for AI context | data scope, access check at retrieval, redaction | cross-tenant, stale or revoked source denied | Not implemented: context from local stores (`rag.ts`, `user-memory.ts`) |
| flow F13 | Z3 agent/MCP adapter -> Z2 workflowd (typed restricted tool API) | Applies if the agent layer acts | task, tool schema, budgets and caller identity | injection, undeclared tool, cancel/restart | Not implemented: agents only call `/api/ebot/chat` |
| flow F28 | Z3 any -> Z0 output/driver | Must deny | DENY | direct access negative test | No path exists; no negative test |
| flow F29 | Z3 any -> Z1 key export/audit delete | Must deny | DENY | no raw keys or audit deletion | No Z1 interface exists; no negative test |
| flow F30 | Z3 any -> Z4 activation/slot write | Must deny | DENY | no maintenance access without separate role | No Z4 interface exists; no negative test |
| flow F24, flow F25 | Z5 CI -> Z5 independent signer -> Z6 artifact service | Producer of release candidates | source digest, tests, role separation; signed manifest and actual artifact digest | unapproved candidate rejected; consumer verification failure | Not implemented: build, signing and publication in one workflow (`.github/workflows/release.yml`) |
| flow F31 | Z5 coding agent/CI identity -> Z5 production signing key | Must deny | DENY | attempt self-sign/self-approve rejected | Required control; see [SECURITY-ARCHITECTURE.md](SECURITY-ARCHITECTURE.md) |

eOffice data flows with no matrix row: application inference requests to eAI and to external AI providers, identity verification against eSec, application storage through eDB, Z3 application audit records, and outbound IMAP and SMTP traffic (gap below).

## Provenance and evidence records

- **Release provenance (ADR-205 context).** The tag-triggered release job produces SHA-256 checksums, CycloneDX and SPDX SBOMs and cosign keyless signature bundles for desktop artifacts (`.github/workflows/release.yml`, job `create-release`). The job's success on any tag is not verified in this document.
- **Typed evidence (ADR-208).** eOffice produces no EC06 receipt or other typed evidence record. CI results exist only as GitHub Actions run status.
- **AI provenance.** The `/api/ebot/chat` response includes the `model` field of the provider that answered (`packages/server/src/routes/ebot.ts`); the convenience endpoints (for example `/api/ebot/summarize`) return only text, so the answering provider, including the rule-based fallback, is not recorded in their responses.
- **Data provenance.** Stored records carry no provenance fields defined by the organisation design (architecture.md §5.4 context fabric). Collaboration keeps only a version counter, not an edit history.

## Current state

- Three apps (eDocs, eDrive, eMail) and the shared notification centre send data to the API server, which persists it to JSON files under the user's home directory; eNotes and ePlanner persist only in the browser; five apps hold data in component state only (table above).
- The server sends AI prompts, including document text and optional context, to whichever provider in the chain answers first (`packages/server/src/services/ai-service.ts`). External providers are reached only when their configuration is present (`.env.example` lists the variables).
- `docs/offline-first-guarantees.md` states that documents, spreadsheets, presentations and mail "are stored on-device in the app's local store" and that "the network is never in the read path". Storage differs per app (table above) and the document cites no test, so the guarantee is **not verified** against the code.

## Target state (v10.2.1)

- Host storage goes through eDB (EI21); stored records gain provenance, freshness and ownership fields where the context fabric applies (architecture.md §5.4).
- AI requests go through eAI, which owns model admission with digest and signature checks; an unbuilt or unavailable backend returns an error, never stub success (ADR-207 decision 4, EI20, EI21).
- Identity claims in requests come from eSec (EI21).
- Enterprise data reaches workflows only through flow F26 with user rights and connector consent (component catalog Enterprise row).
- Release records follow EC07 (component manifest, SBOM and provenance with a single version source) so embeddedos-stack can compose eOffice by reference (ADR-203).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| No contract row defines the application-to-AI request interface eOffice uses; EC11 covers model bundles, not inference requests from applications | `packages/server/src/services/ai-service.ts` (EAI provider posts to `/v1/chat/completions`); `contract-index.csv` EC11 row | [#143](https://github.com/embeddedos-org/eOffice/issues/143) |
| No contract row defines how applications obtain identity from eSec or storage from eDB, which EI21 requires | `contract-index.csv` (no identity or application-storage row naming eOffice); EI21 acceptance criterion 1 | [#144](https://github.com/embeddedos-org/eOffice/issues/144) |
| When every provider fails, the chain answers with canned rule-based text and the convenience endpoints return it as a normal result without saying which provider answered; ADR-208 treats a stub as never a pass | `packages/server/src/services/ai-service.ts` (`RuleBasedProvider`), `packages/server/src/routes/ebot.ts` (`/summarize`) | [#146](https://github.com/embeddedos-org/eOffice/issues/146) |
| The offline-first document states that documents are stored on-device with no network in the read path; storage differs per app and the document cites no test | `docs/offline-first-guarantees.md`, per-app table above | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| No typed evidence records (ADR-208) for builds or tests | `.github/workflows/ci.yml` uploads only the `dist` build artifact | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The flow matrix has no row for Z3 application flows (inference to eAI, identity from eSec, storage through eDB, Z3 audit, outbound AI and mail traffic), so these flows have no required authority or negative acceptance to test against | `baseline/flow-matrix.csv`; `packages/server/src/services/ai-service.ts`, `packages/server/src/services/email-service.ts` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| flow F26 (Z3 enterprise connector to Z2 workflowd) is assigned to eOffice through the catalog Enterprise cluster but has no mechanism and no backlog item | `baseline/component-catalog.md` Enterprise row; no workflow client in `packages/server/src/` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Collaboration replaces the whole server copy on every edit, while `docs/sync-crdt-vs-ot.md` rules out last-writer-wins and a central ordering server | `packages/server/src/services/collaboration.ts`, `docs/sync-crdt-vs-ot.md` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Five apps keep user data in component state only and two only in `localStorage`, so there is no server path for EI21 to move to eDB for most apps | per-app table above | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
