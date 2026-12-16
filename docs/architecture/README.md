# eOffice: Architecture document set

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

This directory holds the eOffice architecture set required by the organisation [architecture template](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/architecture-template.md). The adoption map assigns eOffice the **standard set**: all eight files, written from this repository's own code and scaled to its size. Nothing in this set is ratified; every target-state statement is a proposal taken from the organisation design package.

## Role in the ecosystem

eOffice is the optional office application suite at runtime layer **L9** (operator experience), per the [adoption map](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/adoption-map.md) row "Optional office applications (L9)" and [architecture.md §1.2](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/architecture.md#12-stable-runtime-layers). It is not required by the core OS, kernel or device runtime (`README.md`, section "Where it fits in EoS"). The [component catalog](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/baseline/component-catalog.md) names eOffice, with eSyncBridge-Agents, as the implementation home of the **Enterprise** cluster, and the capability register names "eOffice/eApps" as owner of S2-41 (eChat) and S2-42 (eMeet). Architecture.md §5.3 puts third-party apps and enterprise connectors in trust zone Z3; ADR-207 and EI30 have not yet placed eOffice explicitly (end-to-end flow break item 28).

```mermaid
flowchart TB
    L10["L10 Domain applications (eApps)"]
    L9["L9 Operator experience: eOffice, eBrowser (optional)"]
    L8["L8 Workflow and agents (eFlow, eVera)"]
    L7["L7 Intelligence (eAI, eLLM)"]
    L6["L6 Context and data (eDB)"]
    L4["L4 Trust (eSec)"]
    L10 -->|"vendors a copy of eOffice today"| L9
    L9 -.->|"target: AI via eAI (EI21)"| L7
    L9 -.->|"target: storage via eDB (EI21)"| L6
    L9 -.->|"target: identity via eSec (EI21)"| L4
    L9 -.->|"catalog Enterprise cluster: flow F26 (not implemented)"| L8
```

Caption: solid arrow is current state; dotted arrows are target (v10.2.1).

## Audited maturity

**Experimental** (Phase 1 audit of 2026-12-15, as printed in the adoption map). The repository's own `README.md` also says "Experimental / under active development". No document in this set claims a higher maturity.

## Document index

| File | Content |
| --- | --- |
| [SYSTEM-OVERVIEW.md](SYSTEM-OVERVIEW.md) | Purpose, scope, context diagram, build and deployment targets |
| [COMPONENT-DESIGN.md](COMPONENT-DESIGN.md) | One subsection per subsystem: server, core, eBot client, each suite app, shared code, shell, pages, desktop, extensions, deployment, build, tests, documents |
| [DATA-FLOW.md](DATA-FLOW.md) | Data objects and formats, per-app persistence, WebSocket messages, flow-matrix participation, evidence records |
| [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md) | Toolchain, library and action pins with their locations, organisation repositories, licences |
| [EXECUTION-FLOW.md](EXECUTION-FLOW.md) | Entry points, request and collaboration sequences, CI jobs, place in diagrams 05, 07 and 08 and in the end-to-end stages |
| [ERROR-HANDLING.md](ERROR-HANDLING.md) | HTTP and spreadsheet error model, timeouts, retries, pass/fail/not-run, recovery, logging |
| [SECURITY-ARCHITECTURE.md](SECURITY-ARCHITECTURE.md) | Assets, trust boundaries and zones, forbidden flows to deny, controls present and controls required |

### Subsystem coverage

Rule 9 coverage at c5e985a. "New" marks subsystems the first pass of this set did not describe on their own.

| Subsystem | Path | Where described | Status |
| --- | --- | --- | --- |
| API server | `packages/server` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#api-server-packagesserver), [DATA-FLOW](DATA-FLOW.md), [ERROR-HANDLING](ERROR-HANDLING.md) | Covered |
| Core models | `packages/core` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#core-models-packagescore) | Covered |
| eBot client and agents | `packages/ebot-client` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#ebot-client-packagesebot-client) | Covered; gap (agents have no design home) |
| eDocs | `apps/edocs` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#edocs-appsedocs) | Covered (new) |
| eSheets | `apps/esheets` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#esheets-appsesheets) | Covered (new) |
| eSlides | `apps/eslides` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#eslides-appseslides) | Covered (new) |
| eNotes | `apps/enotes` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#enotes-appsenotes) | Covered (new) |
| eMail | `apps/email` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#email-appsemail) | Covered (new) |
| eDB app | `apps/edb` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#edb-app-appsedb) | Covered (new); name gap in #150 |
| eDrive | `apps/edrive` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#edrive-appsedrive) | Covered (new) |
| eConnect | `apps/econnect` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#econnect-appseconnect), traceability S2-41 and S2-42 | Covered (new); gap |
| eForms | `apps/eforms` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#eforms-appseforms-esway-appsesway-and-eplanner-appseplanner) | Covered (new) |
| eSway | `apps/esway` | same subsection | Covered (new) |
| ePlanner | `apps/eplanner` | same subsection | Covered (new) |
| Launcher | `apps/launcher` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#launcher-appslauncher) | Covered |
| Shared client code | `apps/shared` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#shared-client-code-appsshared) | Covered |
| Root web shell | `src` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#root-web-shell-src) | Covered |
| Standalone pages | `browser` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#standalone-pages-pwa-assets-browser-web-public) | Covered |
| PWA shell | `web` | same subsection | Covered |
| Static assets and locales | `public` | same subsection | Covered |
| Desktop wrapper | `desktop` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#desktop-wrapper-desktop), [EXECUTION-FLOW](EXECUTION-FLOW.md) | Covered |
| Browser extension | `extensions/browser` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#extensions-extensions) | Covered (new); gap (EoSim page) |
| Safari extension | `extensions/safari` | same table | Covered (new) |
| VS Code extension | `extensions/vscode` | same table | Covered (new) |
| JetBrains plugin | `extensions/jetbrains` | same table | Covered (new) |
| Obsidian plugin | `extensions/obsidian` | same table | Covered (new); gap (unserved paths) |
| Raycast extension | `extensions/raycast` | same table | Covered (new); gap (unserved paths) |
| Slack app | `extensions/slack` | same table | Covered (new); gap (entry file absent) |
| GitHub app | `extensions/github` | same table | Covered (new); gap (entry file absent) |
| Google Workspace add-on | `extensions/google-workspace` | same table | Covered (new); gap (unserved paths) |
| Office 365 add-in | `extensions/office365` | same table | Covered (new); gap (entry file absent) |
| Enterprise deployment | `enterprise` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#enterprise-deployment-enterprise) | Covered; gap |
| Root deployment and PM2 | `Dockerfile`, `docker-compose.yml`, `ecosystem.config.js`, `ecosystem.canary.config.js`, `scripts/canary-deploy.sh` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#root-deployment-and-process-configuration), [EXECUTION-FLOW](EXECUTION-FLOW.md) | Covered |
| Build orchestration | `build-all-apps.sh`, `start-all.sh`, `build.yaml`, `scripts/build-extension.sh`, root configs | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#build-orchestration) | Covered (new) |
| Unit and placeholder tests | `tests`, `run_all_tests.py` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#tests-tests-e2e-run_all_testspy), [ERROR-HANDLING](ERROR-HANDLING.md) | Covered |
| End-to-end tests | `e2e` | same subsection, [EXECUTION-FLOW](EXECUTION-FLOW.md) | Covered |
| CI workflows | `.github/workflows` | [EXECUTION-FLOW](EXECUTION-FLOW.md#build-test-and-release-flow) | Covered |
| Design notes and runbook | `docs/architecture.md`, `docs/sync-crdt-vs-ot.md`, `docs/offline-first-guarantees.md`, `docs/privacy-invariants.md`, `docs/DEPLOYMENT_RUNBOOK.md` | [In-repository design documents](#in-repository-design-documents-and-adrs) | Covered; conflicts recorded |
| Book | `docs/book` | [COMPONENT-DESIGN](COMPONENT-DESIGN.md#document-collections-and-agent-files) | Covered (new) |
| Wiki | `docs/wiki` | same subsection | Covered (new) |
| Product page | `docs/site` | same subsection | Covered (new) |
| Agent role prompts | `.ai` | same subsection | Covered (new); not placed by the design (process files, no runtime role) |
| Promo video scripts | `promo` | same subsection | Covered (new); not placed by the design (marketing, no runtime role) |
| Root status and process documents | root `*.md`, `CITATION.cff`, `llms.txt`, `llms-full.txt` | same subsection | Covered (new) |

Count: 44 subsystems found; 16 had their own description in the first pass (server, core, eBot client, launcher, shared code, shell, `browser`, `web`, `public`, desktop, enterprise, root deployment, unit tests, e2e, CI, design notes); 44 are described now. No third-party source is vendored in the tree (`git ls-files` has no vendor or third-party directory); `pnpm-lock.yaml`, `desktop/package-lock.json` and the committed `tests/**/__pycache__` files are lockfiles or generated output.

## Design-flow traceability

Rule 8 trace of eOffice to the [component catalog](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/baseline/component-catalog.md), the [capability register](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/baseline/capability-register.md), the [flow matrix](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/baseline/flow-matrix.csv), the ecosystem diagrams, the [end-to-end flow](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/end-to-end-flow.md) and the [contract index](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/contracts/contract-index.csv). Flow-matrix rows are written "flow Fnn"; register IDs are written bare.

| Kind | Design item | eOffice role or node | Status | Evidence or reason |
| --- | --- | --- | --- | --- |
| Catalog cluster | Enterprise ("approved connector auth -> scoped workflow/data"; allowlist, consent, no physical command path) | Named implementation home, with eSyncBridge-Agents | Partial | Integration packages exist (`extensions/slack`, `extensions/github`, `extensions/google-workspace`, `extensions/office365`) and mail is integrated (`packages/server/src/services/email-service.ts`); no path to a scoped workflow (flow F26) and no allowlist or consent record. No physical command path: `rg -il "mqtt\|serialport\|gpio" apps packages src desktop extensions browser web` finds nothing. Gap below |
| Catalog cluster | Agent/MCP (eVera/eFlow) | Not an owner | Not applicable as owner; duplicated locally | `packages/ebot-client/src/agents/index.ts` defines six agents with tool descriptors. Gap below |
| Catalog cluster | Context fabric (eDB/eSec/eFlow) | Not an owner | Not applicable as owner; duplicated locally | `packages/server/src/services/rag.ts`, `packages/server/src/services/user-memory.ts`. Gap below |
| Catalog cluster | Trust/key/identity/policy (eSec) | Consumer (target) | Not implemented | Own user store and token issuer in `packages/server/src/middleware/auth.ts`; EI21 |
| Catalog cluster | Events and state, storage (eos-eventd/eDB) | Consumer (target) | Not implemented | `FileStore` per route (`packages/server/src/storage/store.ts`); EI21 |
| Catalog cluster | Model management (eAI/eFirmware) | Consumer (target) | Partial | `EAIProvider` posts to `EAI_BASE_URL` (`packages/server/src/services/ai-service.ts`) but is fourth in a chain behind external providers; EI21 |
| Catalog cluster | Operator UX (gateway UI/eApps) | Not an owner | Not applicable | Catalog home is gateway UI and eApps; architecture.md lists eOffice in L9 only as optional |
| Catalog cluster | Build/SDK/CI (ebuild/.github/EoStudio) | Consumer | Partial | `.github/workflows/linked-issue.yml` calls the organisation reusable workflow; builds do not go through ebuild |
| Catalog cluster | Specifications/composer (embeddedos-stack) | Component listed by the composer | Partial | embeddedos-stack `ecosystem.json` lists eOffice; no EC07 manifest (#145) |
| Register | S2-41 eChat ("Integrate approved messaging service with identities, retention, scoped channels and loop prevention") | Owner "eOffice/eApps; eSyncBridge-Agents adapter" | Partial | Own chat service (`packages/server/src/services/chat.ts`, `/ws/chat`), channel REST store (`packages/server/src/routes/connect.ts`), client `apps/econnect`; no approved-service adapter, no retention policy, no test of the WebSocket service; register status `planned_unverified`. Gap below |
| Register | S2-42 eMeet ("Test consent, identity, media permissions and network loss") | Owner "eOffice/eApps; approved conferencing adapter" | Partial | Signalling relay `packages/server/src/services/signaling.ts` (`/ws/signal`), WebRTC client `apps/econnect/src/hooks/useVideoCall.ts`; none of the four required tests exists (`rg -il signal` over test trees: no match). Gap below |
| Register | K08 eNotify | Related; owner eFlow + eSyncBridge-Agents | Not applicable as owner | `packages/server/src/routes/notifications.ts` and SMTP send are local features |
| Register | S2-40 eIdentity, K02 eSSO | Related; owner eSec | Not implemented as consumer | Local identity; `SSO_ENABLED` in `enterprise/docs/deployment-guide.md` is read by no code; EI21 |
| Register | S2-48 eSearch, J11 eVector | Related; owner eDB context fabric and eApps search UI | Not applicable as owner | Local search in `packages/server/src/services/rag.ts`, `/api/drive/search`, `/api/email/search` |
| Register | C04 eVault | Related; owner eSec | Not implemented as consumer | Provider keys and secrets come from environment variables (names in `.env.example`) |
| Flow | flow F26 Z3 enterprise connector -> Z2 workflowd (proposal/data; user rights and connector consent, no device commands) | Producer (catalog Enterprise cluster) | Not implemented | No eFlow or workflowd client in the repository. Gap below |
| Flow | flow F12 Z2 state/context -> Z3 agent (bounded authorized view) | Consumer for AI features | Not implemented | AI context comes from local stores (`rag.ts`, `user-memory.ts`) |
| Flow | flow F13 Z3 agent/MCP adapter -> Z2 workflowd | Would apply to the agent layer | Not implemented | Agents call `/api/ebot/chat` only; tools are descriptors (`packages/ebot-client/src/agents/index.ts`) |
| Flow | flow F14 and flow F15 (aid manager and model worker) | None | Not applicable | eOffice is not a model worker; its inference requests have no flow-matrix row. Gap below |
| Flow | flow F17 Z2/Z1 producer -> Z1 auditd | None (Z3 is not a source zone) | Not applicable | Local audit file from `packages/server/src/middleware/audit.ts`; no row covers Z3 application audit. Gap below |
| Flow | flow F24 and flow F25 (CI -> independent signer -> artifact service) | Producer of release candidates | Not implemented | `.github/workflows/release.yml` builds, signs and publishes in one workflow; EB:B13, EI27 |
| Flow | flow F28, flow F29, flow F30 (Z3 any -> Z0 output, Z1 key export or audit delete, Z4 activation) | Must deny | Not applicable today (no path) | No device, key-store or updater interface in the tree; required controls in [SECURITY-ARCHITECTURE.md](SECURITY-ARCHITECTURE.md) |
| Flow | flow F31 (CI identity -> production signing key) | Must deny (Z5) | Required control | [SECURITY-ARCHITECTURE.md](SECURITY-ARCHITECTURE.md); EB:B13 |
| Flow | flow F32, flow F33, flow F34 | None | Not applicable | No Z6 fleet, model-worker or MQTT role |
| Diagram | `diagrams/00-end-to-end-flow.mmd` node S10 "10 Operate" | Optional application (text of Stage 10) | Partial | Named only in the Stage 10 table, not drawn |
| Diagram | `diagrams/02-ownership-and-dependencies.mmd` node PORTAL "eApps, docs and portals: verified catalog" | Reaches it through eApps | Not implemented | eApps vendors a copy (architecture.md §2); EI21, EI32 |
| Diagram | `diagrams/05-build-dag.mmd` nodes VERIFY, REL, APPROVE, LOCK | Web-app producer | Partial | See [EXECUTION-FLOW.md](EXECUTION-FLOW.md#place-in-the-build-dag-diagram-05) |
| Diagram | `diagrams/06-runtime.mmd` (Z3 nodes INF and AGT only) | No node | Not implemented in the design | No optional-application or connector node. Gap below |
| Diagram | `diagrams/07-update-feedback.mmd` | Issue-to-release loop | Partial | See [EXECUTION-FLOW.md](EXECUTION-FLOW.md#place-in-the-update-and-feedback-loop-diagram-07) |
| Diagram | `diagrams/08-qualification-lanes.mmd` nodes E0 (G0) and E5 (G9) | G9 expansion item; G0 claims | Partial | EI21 gates G1, G3, G9; roadmap T25; EI16 |
| Diagram | `baseline/diagrams/01-system.mmd`, `baseline/diagrams/07-engineering.mmd` (V, K), `baseline/diagrams/08-gates.mmd` (G9) | No node; CI and signer nodes apply | Partial | Same evidence as diagrams 06, 05 and 08 |
| Diagram | `diagrams/01`, `03`, `04`, `09`; `baseline/diagrams/02` to `06` | None | Not applicable | Hardware, storage media, silicon, gateway daemons, update and control-authority state machines |
| Stage | Stage 10 Operate | Named owning repository (optional applications) | Partial | Runs today with its own identity, storage and AI (EI21); end-to-end break item 19 |
| Stage | Stage 4 Native build, Stage 5 Verification | Own CI only | Not implemented | `ci.yml` builds and tests outside ebuild and EoSim |
| Stage | Stage 6 Composition | Listed | Partial | embeddedos-stack `ecosystem.json` entry; no lock pin |
| Stage | Stage 7 Release | Own release workflow | Partial | `.github/workflows/release.yml`; five most recent runs failed (#148) |
| Stage | Stage 9 Deploy, Stage 11 Update | Own container, Helm and desktop updater | Not implemented in the org flow | `Dockerfile`, `enterprise/helm/`, `desktop/auto-updater.js`; application package lifecycle is EI32 |
| Stage | Stage 12 Feedback and change | Issues and linked-issue policy | Partial | `.github/workflows/linked-issue.yml` |
| Stage | Stages 1 to 3 and 8 | None | Not applicable | No hardware, plan or provisioning role |
| Contract | EC07 Component release | Producer ("each producer repository") | Not implemented | #145 |
| Contract | EC17 Status/error | Producer ("all runtime components") | Not implemented | Free-text errors; [ERROR-HANDLING.md](ERROR-HANDLING.md) |
| Contract | EC06 Test receipt | Evidence for its own CI (EI28) | Not implemented | #150 |
| Contract | EC14 Agent and context | Not listed | Not applicable in the index; duplicated in code | Gap below |
| Contract | EC11 Model bundle and task | Not a consumer | Not applicable | Application inference requests have no row (#143) |
| Contract | EC09 Programming and installation | None | Not applicable | Cited by EI21 for the device-programming owner |

## Organisation ADRs

| ADR | Relation (adoption map) | Ratification status | Local consequence |
| --- | --- | --- | --- |
| [ADR-207](https://github.com/embeddedos-org/.github/blob/master/decisions/ADR-207-runtime-domains-trust-zones-and-local-control-authority.md) | ref | Not recorded: no `decisions/RATIFY-ADR-207.md` exists at this commit | Identity delegated to eSec; no repository-local identity authority in an EoS profile (ADR-207 decision 8, EI21) |

ADR-203 and ADR-206 are referenced by backlog item EI21 but the adoption map does not ask eOffice to ratify or reference them. ADR-205 and ADR-208 are cited in this set only where the template requires (signing and evidence).

## Contracts produced and consumed

No row of the contract index names eOffice as producer or consumer. EI21, which eOffice owns, cites EC07 and EC09. The traceability table above gives the status of each contract that applies.

| Contract | eOffice role | Current state |
| --- | --- | --- |
| EC07 Component release | Producer, as "each producer repository" (target) | No component manifest in this repository; see [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md) |
| EC09 Programming and installation | None; cited by EI21 for the device-programming owner, which is not an eOffice concern | Not applicable |
| EC17 Status/error | Producer, as one of "all runtime components" (target) | Free-text error strings, no namespaced codes; see [ERROR-HANDLING.md](ERROR-HANDLING.md) |
| EC11 Model bundle and task | Not a listed consumer | eOffice calls AI over HTTP without an EC row; see [DATA-FLOW.md](DATA-FLOW.md) |
| EC14 Agent and context | Not listed | eOffice holds its own agents, retrieval and memory; see [COMPONENT-DESIGN.md](COMPONENT-DESIGN.md) |

## Backlog items owned

| Item | Title | Issue |
| --- | --- | --- |
| EI21 | Component boundary migrations (eOffice identity to eSec, storage to eDB, AI providers to eAI) | [embeddedos-org/eOffice#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| EI27 | Component release-lane conformance (eOffice is one of the owner repositories) | [embeddedos-org/.github#60](https://github.com/embeddedos-org/.github/issues/60) |
| EI28 | Typed results and not-run reporting in component repositories | [embeddedos-org/.github#61](https://github.com/embeddedos-org/.github/issues/61) |
| EI30 | Trust-zone and plane placement for unplaced components | [embeddedos-org/.github#62](https://github.com/embeddedos-org/.github/issues/62) |
| EI32 | Application package lifecycle | [embeddedos-org/eApps#104](https://github.com/embeddedos-org/eApps/issues/104) |
| EI35 | Licence and version metadata consistency | [embeddedos-org/eOffice#142](https://github.com/embeddedos-org/eOffice/issues/142) |

Related open issues in this repository: [#138](https://github.com/embeddedos-org/eOffice/issues/138) (consolidate CI workflows, approval-gated PR CI/CD) and [#125](https://github.com/embeddedos-org/eOffice/issues/125) (Playwright suite not run on pull requests).

## In-repository design documents and ADRs

There is no `docs/adr/` or `decisions/` directory at this commit, so there are no repository-local ADRs. The design documents below predate this set.

| Document | Relation to this set | Detail |
| --- | --- | --- |
| `docs/architecture.md` | Superseded; conflicts with code | Describes npm workspaces, an EAI server at `192.168.1.100:8420` with `/v1/summarize`, and React components calling `EBotOffice.summarizeText`; the code uses pnpm (`pnpm-workspace.yaml`) and the server provider chain (`packages/server/src/services/ai-service.ts`). Tracked in [#141](https://github.com/embeddedos-org/eOffice/issues/141) |
| `docs/sync-crdt-vs-ot.md` | Conflict with code | Recommends CRDTs and rules out last-writer-wins as the default merge and a central server as ordering authority; the live collaboration service keeps one whole-document copy per room on the server and replaces it on every edit (`packages/server/src/services/collaboration.ts`), and the only CRDT prototype is a last-writer-wins map (`apps/shared/sync/lww-map.ts`). Gap below |
| `docs/offline-first-guarantees.md` | Not verified | States local-first storage for documents, spreadsheets, presentations and mail; per-app storage differs (eDocs server with local fallback, eSheets and eSlides component state only, eMail messages on the server). Tracked in #150 |
| `docs/privacy-invariants.md` | Not verified | States invariants and names mechanisms without citing a code path or test; EI16 rule (claims need evidence). Gap below |
| `docs/DEPLOYMENT_RUNBOOK.md` | Partly superseded | Titled "eOffice v2.0.0"; documents `STORAGE_BACKEND` default `sqlite`, which the routes do not use (#150); deployment steps agree with `docker-compose.yml` |
| `enterprise/docs/deployment-guide.md` | Conflict with code | Cites `enterprise/eoffice/docker` and `enterprise/eoffice/helm`, which do not exist, and variables no code reads. Gap in [COMPONENT-DESIGN.md](COMPONENT-DESIGN.md) |
| `browser/SECURITY.md` | Agrees | Trust-boundary conventions for the standalone pages; boundary B1 in [SECURITY-ARCHITECTURE.md](SECURITY-ARCHITECTURE.md) |
| `docs/wiki/*.md` | Agrees | A navigation layer generated from an earlier commit (`c078ededa6ad`, per `docs/wiki/Home.md`) that defers to the source tree; no architecture claim beyond the repository README |
| `extensions/README.md` | Conflict with tree | Lists non-existent source paths (#150) and says the tree was merged into eApps (gap below) |
| `.ai/architect.md` | Not applicable | Generated role prompt, not a design record |

## Organisation design

- Package: [embeddedos-org/.github docs/ecosystem](https://github.com/embeddedos-org/.github/tree/master/docs/ecosystem)
- End-to-end flow: [end-to-end-flow.md](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/end-to-end-flow.md)
- Adoption issue: [embeddedos-org/eOffice#141](https://github.com/embeddedos-org/eOffice/issues/141)
- Backlog issues: [EI21, embeddedos-org/eOffice#140](https://github.com/embeddedos-org/eOffice/issues/140); [EI35, embeddedos-org/eOffice#142](https://github.com/embeddedos-org/eOffice/issues/142); gap checklist [embeddedos-org/eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150)

## How to keep the set current

1. When a pull request changes a path cited here, update the citing file in the same pull request.
2. After a material change, re-check every cited path on the default branch and update the "Last verified against" line with the new commit.
3. Keep current state and target state separate. Move a statement from target to current only when the default branch holds the code and the evidence (test, CI job or release) is cited.
4. Add a row to the relevant Gaps table for every new mismatch, with its backlog item, issue, or "untracked".
5. When a subsystem is added or removed, update the coverage table and give it a subsection in [COMPONENT-DESIGN.md](COMPONENT-DESIGN.md).
6. Run `markdownlint-cli2` with the organisation configuration before merging.

## Current state

The repository has older architecture notes (`docs/architecture.md`, `docs/sync-crdt-vs-ot.md`, `docs/DEPLOYMENT_RUNBOOK.md`); they are reconciled above. No organisation ADR record exists in the repository. The design places responsibilities on eOffice in four places (Enterprise cluster, S2-41, S2-42, Stage 10 optional application); none of them is implemented to its design acceptance.

## Target state (v10.2.1)

- `decisions/RATIFY-ADR-207.md` (reference record) added, per the ADR-207 ratification table and adoption issue #141.
- This eight-file set accepted by maintainers and kept current.
- EI21 migrations done: identity from eSec, storage from eDB, AI providers from eAI, with tests (architecture.md §13, "Boundary migrations (EI21)").
- Each traceability row above that reads "partial" or "not implemented" either reaches its design acceptance or is moved by a design decision.

## Gap tracking

The gaps in this set that no existing backlog item covered are tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) (one checklist; P1 gaps have their own linked issues). Organisation-level gaps found in the same pass became backlog items EI27 to EI35 in the [ecosystem backlog](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/backlog/ecosystem-backlog.yaml). Gaps found in the second pass (2026-12-16, design-flow traceability) are in the "Second pass" section of [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150); those whose fix belongs in the organisation design are tracked there by EI36 to EI40 in the [ecosystem backlog](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/backlog/ecosystem-backlog.yaml) or by open decisions OD-13 to OD-16 ([open decisions](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/open-decisions.md)).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| No ADR-207 reference record and no repository ADR log | No `decisions/` or `docs/adr/` directory at c5e985a | [#141](https://github.com/embeddedos-org/eOffice/issues/141) |
| Existing `docs/architecture.md` disagrees with the code (npm workspaces, a fixed EAI address and `/v1/summarize` routes, where the code uses pnpm and a provider chain) | `docs/architecture.md`, `pnpm-workspace.yaml`, `packages/server/src/services/ai-service.ts` | [#141](https://github.com/embeddedos-org/eOffice/issues/141) |
| No contract row names eOffice, although EI21 requires it to consume identity, storage and AI from other repositories | `contract-index.csv` has no eOffice row | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The catalog makes eOffice an implementation home of the Enterprise cluster (scoped workflow and data through flow F26 to Z2 workflowd), but no eOffice code reaches eFlow or a workflow service and no backlog item allocates eOffice's share; the adoption map and EI21 give eOffice only boundary migrations | `baseline/component-catalog.md` Enterprise row; `flow-matrix.csv` F26; adoption map eOffice row; no workflow client in `packages/server/src/` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| Register S2-41 and S2-42 name the joint owner "eOffice/eApps" and ask for integration of an approved messaging or conferencing service through adapters; eOffice instead runs its own chat and signalling services, the owner split with eApps is unresolved, and no backlog item allocates either entry (crosswalk T25: "the rest retained, not re-planned") | `baseline/capability-register.md` S2-41, S2-42; `crosswalk.md` T25; `packages/server/src/services/chat.ts`, `packages/server/src/services/signaling.ts`, `apps/econnect/` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| The flow matrix and runtime diagram 06 have no row or node for a Z3 optional application: no flow for identity verification against eSec, application storage through eDB, inference requests to eAI, audit records from Z3, or outbound calls to external AI and mail services | `baseline/flow-matrix.csv` (F01 to F34), `diagrams/06-runtime.mmd`, `baseline/diagrams/01-system.mmd`; `packages/server/src/services/ai-service.ts`, `packages/server/src/services/email-service.ts` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `docs/sync-crdt-vs-ot.md` conflicts with the collaboration code (server-held whole-document copy replaced on each edit; last-writer-wins prototype) | `docs/sync-crdt-vs-ot.md`, `packages/server/src/services/collaboration.ts`, `apps/shared/sync/lww-map.ts` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `docs/privacy-invariants.md` states guarantees and names mechanisms without citing a code path or test for them | `docs/privacy-invariants.md` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
