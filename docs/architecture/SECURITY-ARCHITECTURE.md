# eOffice: Security architecture

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

This document describes assets, trust boundaries, the controls present in the repository and the controls the organisation design requires. Open security findings are tracked through private security advisories (backlog item EI15); this document does not describe them. Vulnerability reports follow `SECURITY.md`.

## Assets

| Asset | Where it lives |
| --- | --- |
| User content: documents, spreadsheets, presentations, notes, forms and submissions, boards, database tables, channel messages, uploaded files | API server persistence and browser storage (see [DATA-FLOW.md](DATA-FLOW.md)) |
| User accounts, password hashes and session tokens | `packages/server/src/middleware/auth.ts`, `apps/shared/config.ts` |
| Mail account settings and mail content | `packages/server/src/services/email-config.ts`, `packages/server/src/services/email-service.ts` |
| AI prompts and responses, which can contain document text; retrieval index and per-user memory | `packages/server/src/services/ai-service.ts`, `packages/server/src/services/rag.ts`, `packages/server/src/services/user-memory.ts` |
| Real-time session data: collaboration content, chat history, call signalling | `packages/server/src/services/collaboration.ts`, `chat.ts`, `signaling.ts` (in memory) |
| Server configuration secrets: token signing secret, mail encryption key, AI provider keys | Supplied by environment; variable names in `.env.example` |
| Audit, analytics and operational logs | `packages/server/src/middleware/audit.ts`, `packages/server/src/services/analytics.ts` |
| Release artifacts: desktop installers, checksums, SBOMs, signature bundles, container images, extension packages | `.github/workflows/release.yml`, `.github/workflows/build-desktop.yml`, `.github/workflows/build-extension.yml` |
| Source, CI identity and release identity | `.github/workflows/`, `CODEOWNERS` |

## Trust boundaries and zones

ADR-207 defines seven trust zones (glossary: Z0 device controller and protection, Z1 identity, policy, keys and audit, Z2 local services, Z3 model workers, apps, agents and parsers, Z4 maintenance, Z5 engineering and CI, Z6 site, fleet and cloud). eOffice has no device code, so it never touches Z0. Its runtime is an optional application and belongs in **Z3** ("third-party apps, enterprise connectors", architecture.md §5.3); its build, test and release run in **Z5**. Identity, policy and audit are **Z1** functions whose target owner is eSec. ADR-207 does not yet name eOffice's zone; EI30 asks for that placement.

| Zone | eOffice placement | Evidence or reason |
| --- | --- | --- |
| Z0 | None | No device, HAL, MQTT or serial code (`rg -il "mqtt\|serialport\|gpio" apps packages src desktop extensions browser web`: no match) |
| Z1 | Consumer (target): identity, policy, audit from eSec | Today identity and audit are local (`packages/server/src/middleware/auth.ts`, `packages/server/src/middleware/audit.ts`); EI21 |
| Z2 | Consumer (target): storage through eDB, workflow through eFlow (flow F26) | Not implemented; EI21, catalog Enterprise row |
| Z3 | API server, agents, connectors and extensions (target placement) | architecture.md §5.3; EI30; admission criteria in EI14 |
| Z4 | None | No updater or slot interface |
| Z5 | CI, release and signing | `.github/workflows/` |
| Z6 | None (no fleet role); the desktop update feed and GHCR are publication targets, not Z6 services | `desktop/package.json`, `.github/workflows/release.yml` |

`diagrams/06-runtime.mmd` draws the gateway Z3 nodes for inference (INF) and agents (AGT) only; it has no node for an optional application or connector, and `diagrams/04-hardware-authorization.mmd` covers hardware generation, which does not apply to eOffice.

```mermaid
flowchart LR
    subgraph clientz["User device: browser, desktop, extension"]
        apps["Suite apps and root shell"]
        desk["Electron wrapper (desktop/)"]
        ext["Extensions (extensions/)"]
    end
    subgraph z3["Z3 target: eOffice API server (packages/server)"]
        api["REST and WebSocket endpoints"]
        data[("Local persistence (~/.eoffice)")]
    end
    subgraph extz["External services"]
        ai["AI providers (OpenAI, Anthropic, Ollama)"]
        eai["EAI server (eAI)"]
        mail["IMAP and SMTP servers"]
        stun["Public STUN servers"]
    end
    subgraph z5["Z5: CI and release (.github/workflows)"]
        ci["ci.yml, release.yml"]
        pub["GitHub Releases, GHCR, update feeds"]
    end
    z1["Z1 target: eSec identity and policy"]
    z2["Z2 target: eDB storage, eFlow workflow"]
    apps -->|"B1: HTTP and WebSocket"| api
    ext -->|"B1: HTTP"| api
    apps -->|"B6: HTTPS (root shell AI panel)"| ai
    apps -->|"B9: STUN, peer media"| stun
    api -->|"B2: HTTPS"| ai
    api -->|"B3: HTTP"| eai
    api -->|"B4: IMAP and SMTP"| mail
    api -->|"B5: filesystem"| data
    ci -->|"B7: publish"| pub
    pub -->|"B8: update check"| desk
    z1 -.->|"target identity (EI21)"| api
    api -.->|"target storage and flow F26"| z2
```

Caption: current state, except the Z1 and Z2 nodes and dotted arrows (target). Zone labels on eOffice are target placements under ADR-207; no zone enforcement exists for eOffice today.

| Boundary | Between | Crossing data |
| --- | --- | --- |
| B1 | Client apps, standalone pages and extensions, and the API server | Credentials, tokens, user content, AI requests |
| B2 | API server and external AI providers | Prompts with document text, responses |
| B3 | API server and EAI server | Prompts and responses |
| B4 | API server and mail servers | Mail credentials, messages |
| B5 | API server and local disk | All persisted assets |
| B6 | Root web shell and an external AI provider | Prompts with document text |
| B7 | CI and publication targets | Release artifacts, SBOMs, signatures, images |
| B8 | Desktop app and update feeds | Update metadata and installers |
| B9 | eConnect peers and STUN servers; peer-to-peer media | Network addresses, audio and video |

`browser/SECURITY.md` sets the conventions for B1 in the standalone pages (imported files and rendered AI output cross a trust boundary).

## Forbidden flows to deny

The baseline flow matrix marks flows F28 to F34 as forbidden ("DENY"). Stage 10 of the end-to-end flow asks owning repositories' `ci.yml` for a negative test of each forbidden flow that applies (jobs TBD). These are required controls; whether eOffice is in scope for the Z3 admission tests is tracked in #150 (EI14 does not list eOffice).

| Flow | Forbidden path | Applies to eOffice | Required control |
| --- | --- | --- | --- |
| flow F28 | Z3 any -> Z0 output/driver | Yes, as a Z3 application | No application path to HAL, drivers or actuators; direct-access negative test (ADR-207) |
| flow F29 | Z3 any -> Z1 key export or audit delete | Yes, once identity and audit move to eSec | No raw key export and no audit deletion from the application; keys and audit stay in eSec (ADR-207, EI21) |
| flow F30 | Z2 ordinary or Z3 any -> Z4 activation or slot write | Yes, as a Z3 application | No maintenance access without the separate maintenance role |
| flow F31 | Z5 coding agent or CI identity -> Z5 production signing key | Yes, for eOffice's release workflow | Release signing by an independent signer under the release policy (flows F24 and F25, ADR-205 decision 1, EB:B13); self-sign and self-approve rejected |
| flow F32 | Z6 cloud or fleet -> Z0 actuator | No (no Z6 or Z0 role) | Not applicable |
| flow F33 | Z3 model worker -> arbitrary network or device node | No (eOffice hosts no model worker; it calls providers over HTTP) | Not applicable today; applies if a local model worker is added |
| flow F34 | MQTT any topic -> Z0 raw actuation | No (no MQTT client) | Not applicable |

## Identities, keys and signing

- **User identity.** eOffice runs its own account store and token issuer (`packages/server/src/middleware/auth.ts`, `packages/server/src/routes/users.ts`). This is the repository-local identity authority that ADR-207 decision 8 excludes from EoS profiles; the target is identity issued by eSec (EI21). `SSO_ENABLED` in `enterprise/docs/deployment-guide.md` is read by no code; enterprise SSO is register entry K02, owned by eSec.
- **Server secrets.** The token signing secret, the mail encryption key and AI provider keys are supplied through environment variables (variable names in `.env.example`). Under the design, keys and identities are owned by eSec (register C04 eVault: "eSec secret references") and release signing follows ADR-205.
- **Release signing.** On `v*` tags, `release.yml` generates `SHA256SUMS.txt`, CycloneDX and SPDX SBOMs and cosign keyless signature bundles using the workflow's OIDC identity (`permissions: id-token: write`). The design separates this into flow F24 (CI to independent signer) and flow F25 (signer to artifact service); see the forbidden-flow table. The release job's success is not verified (see [EXECUTION-FLOW.md](EXECUTION-FLOW.md)).
- **Desktop publication.** `desktop/package.json` configures `electron-builder` to publish to GitHub Releases and to an S3 bucket named by environment variables; `desktop/auto-updater.js` checks for updates without automatic download.

## Supply-chain controls

| Control | Evidence |
| --- | --- |
| Lockfiles with frozen installs in CI | `pnpm-lock.yaml`, `desktop/package-lock.json`, `pnpm install --frozen-lockfile` in `.github/workflows/ci.yml` |
| Package manager pinned for local and CI installs | `package.json` `packageManager: pnpm@9.15.9` |
| Build-script allowance list declared | `pnpm-workspace.yaml` (`allowBuilds`); effect not verified |
| SBOM, checksums and keyless signing at release | `.github/workflows/release.yml` |
| Workflow files for static analysis and repository posture scanning (run status not verified in this document) | `.github/workflows/codeql.yml`, `.github/workflows/scorecard.yml` |
| Organisation reusable workflow pinned by commit SHA | `.github/workflows/linked-issue.yml` |
| Code-owner rule assigning every path to repository administrators | `CODEOWNERS` |

## Controls present today

| Control | Evidence |
| --- | --- |
| Authentication middleware applied to all fourteen resource routers mounted under `/api` | `packages/server/src/index.ts` |
| Role check helper | `authorizeRole` in `packages/server/src/middleware/auth.ts` |
| Password hashing with scrypt and a per-user salt | `hashPassword`, `verifyPassword` in `packages/server/src/middleware/auth.ts` |
| Rate limits: global, eBot, login, registration and mail send | `packages/server/src/middleware/rate-limit.ts`, `packages/server/src/routes/users.ts`, `packages/server/src/routes/email.ts` |
| Request body sanitising and parameter validation | `packages/server/src/middleware/sanitize.ts`, `packages/server/src/middleware/validate.ts` |
| Response security headers, including a Content Security Policy, HSTS and frame denial | `packages/server/src/middleware/security-headers.ts` |
| CORS origin allowlist from configuration | `packages/server/src/index.ts` (`CORS_ORIGINS`) |
| JSON request body size limit | `packages/server/src/index.ts` |
| WebSocket message size limits and room and user caps | `packages/server/src/services/collaboration.ts`, `packages/server/src/services/signaling.ts` |
| Encrypted storage of mail account credential fields | `packages/server/src/services/email-config.ts` |
| Storage key sanitising and directory containment | `FileStore` in `packages/server/src/storage/store.ts` |
| Audit logging of requests | `packages/server/src/middleware/audit.ts` |
| TLS termination configuration for the compose deployment | `enterprise/nginx/nginx.conf` |
| Electron renderer isolation settings (context isolation, no Node integration, sandbox) and an app-ID allowlist for loaded pages | `desktop/main.js` |
| Disclosure policy, engineering security standard and standalone-page conventions | `SECURITY.md`, `SECURITY-STANDARDS.md`, `browser/SECURITY.md` |

The existence of a control is cited; its effectiveness is not assessed in this document.

## Controls the design requires

- **Identity from eSec.** No repository-local identity authority is used in an EoS profile; eOffice verifies identity issued by eSec (ADR-207 decision 8, EI21).
- **Z3 admission.** A Z3 component enters a profile only with a separate identity, a tool allowlist, no ambient credentials, token, spend, time and device budgets, and boundary tests (architecture.md §5.3, EI14).
- **Enterprise connector scope.** Connector data reaches workflows only through flow F26, with specific user rights and connector consent and no device commands; the catalog Enterprise row adds allowlist, consent and no physical command path.
- **Forbidden flows.** flows F28, F29, F30 and F31 are denied, each with a negative test in `ci.yml` (table above; Stage 10 evidence lane).
- **Isolation evidence.** Names, containers and process boundaries alone are not isolation evidence; isolation claims need enforcement plus tests (ADR-207 decision 10).
- **AI through admitted models.** AI requests go through eAI, where models are admitted with digest and signature verification on load (ADR-207 decision 4, EI20, EI21).
- **Release authority.** Release signing happens under an independent release policy and reviewer, separate from the build (ADR-205 decision 1, flows F24 and F25, EB:B13). Every published artifact is covered by the release record and EC07 component manifest (EI27).
- **Profile admission.** A component with open private P0 or P1 security findings cannot enter any profile until they are fixed or owner-accepted (ADR-207 decision 9, EI15).
- **CI identity.** Pull-request CI/CD runs only after an approving review, inside the allowlisted workflow files, under the organisation workflow guard (EI18, issue [#138](https://github.com/embeddedos-org/eOffice/issues/138)).

## Current state

eOffice holds its own identity, storage and AI provider access, with the runtime controls and supply-chain controls listed above. It has no Z1 integration, no Z3 admission record, no negative tests for the forbidden flows and no organisation ADR record (`decisions/RATIFY-ADR-207.md` does not exist).

## Target state (v10.2.1)

eOffice runs as an admitted Z3 application: identity from eSec, storage through eDB, AI through eAI, connector data through flow F26, forbidden flows denied with tests, release artifacts signed under the organisation release rules and composed by embeddedos-stack by digest (ADR-203, ADR-205, ADR-207, EI14, EI21, EI30).

## Gaps that are not security findings

These are design and documentation gaps, not security findings.

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| Repository-local identity authority instead of eSec | `packages/server/src/middleware/auth.ts` | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| No Z3 admission record for eOffice, and EI14 does not list it | architecture.md §5.3; EI14 `owner_repo` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| ADR-207 and architecture.md do not yet name eOffice's zone | end-to-end flow break item 28 | EI30 ([.github#62](https://github.com/embeddedos-org/.github/issues/62)) |
| `SECURITY.md` lists supported versions as `1.x.x` while the workspace packages and latest tag are 3.0.1 | `SECURITY.md`, `packages/server/package.json`, git tag `v3.0.1` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| No ADR-207 reference record | No `decisions/RATIFY-ADR-207.md` | [#141](https://github.com/embeddedos-org/eOffice/issues/141) |
| The runtime diagram 06 and the flow matrix have no node or row for a Z3 optional application or connector, so its permitted flows have no stated authority | `diagrams/06-runtime.mmd`, `baseline/flow-matrix.csv` | tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) (see [README.md](README.md#gaps)) |
