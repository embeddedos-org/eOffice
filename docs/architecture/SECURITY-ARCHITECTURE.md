# eOffice: Security architecture

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

This document describes assets, trust boundaries, the controls present in the repository and the controls the organisation design requires. Open security findings are tracked through private security advisories (backlog item EI15); this document does not describe them. Vulnerability reports follow `SECURITY.md`.

## Assets

| Asset | Where it lives |
| --- | --- |
| User content: documents, spreadsheets, presentations, notes, forms and submissions, boards, database tables, channel messages, uploaded files | API server persistence (see [DATA-FLOW.md](DATA-FLOW.md)) |
| User accounts, password hashes and session tokens | `packages/server/src/middleware/auth.ts`, `apps/shared/config.ts` |
| Mail account settings and mail content | `packages/server/src/services/email-config.ts`, `packages/server/src/services/email-service.ts` |
| AI prompts and responses, which can contain document text | `packages/server/src/services/ai-service.ts` |
| Server configuration secrets: token signing secret, mail encryption key, AI provider keys | Supplied by environment; variable names in `.env.example` |
| Audit, analytics and operational logs | `packages/server/src/middleware/audit.ts`, `packages/server/src/services/analytics.ts` |
| Release artifacts: desktop installers, checksums, SBOMs, signature bundles, container images | `.github/workflows/release.yml` |
| Source, CI identity and release identity | `.github/workflows/`, `CODEOWNERS` |

## Trust boundaries and zones

ADR-207 defines seven trust zones. eOffice has no device code, so it never touches Z0. Its runtime is an optional application and belongs in **Z3** ("third-party apps", architecture.md §5.3); its build, test and release run in **Z5** (engineering and CI). Identity, policy and audit are **Z1** functions whose target owner is eSec.

```mermaid
flowchart LR
    subgraph clientz["User device: browser, desktop, extension"]
        apps["Suite apps and root shell"]
        desk["Electron wrapper (desktop/)"]
    end
    subgraph z3["Z3 target: eOffice API server (packages/server)"]
        api["REST and WebSocket endpoints"]
        data[("Local persistence (~/.eoffice)")]
    end
    subgraph extz["External services"]
        ai["AI providers (OpenAI, Anthropic, Ollama)"]
        eai["EAI server (eAI)"]
        mail["IMAP and SMTP servers"]
    end
    subgraph z5["Z5: CI and release (.github/workflows)"]
        ci["ci.yml, release.yml"]
        pub["GitHub Releases, GHCR, update feeds"]
    end
    z1["Z1 target: eSec identity and policy"]
    apps -->|"B1: HTTP and WebSocket"| api
    apps -->|"B6: HTTPS (root shell AI panel)"| ai
    api -->|"B2: HTTPS"| ai
    api -->|"B3: HTTP"| eai
    api -->|"B4: IMAP and SMTP"| mail
    api -->|"B5: filesystem"| data
    ci -->|"B7: publish"| pub
    pub -->|"B8: update check"| desk
    z1 -.->|"target identity (EI21)"| api
```

Caption: current state, except the Z1 node and dotted arrow (target). Zone labels on eOffice are target placements under ADR-207; no zone enforcement exists for eOffice today.

| Boundary | Between | Crossing data |
| --- | --- | --- |
| B1 | Client apps and API server | Credentials, tokens, user content, AI requests |
| B2 | API server and external AI providers | Prompts with document text, responses |
| B3 | API server and EAI server | Prompts and responses |
| B4 | API server and mail servers | Mail credentials, messages |
| B5 | API server and local disk | All persisted assets |
| B6 | Root web shell and an external AI provider | Prompts with document text |
| B7 | CI and publication targets | Release artifacts, SBOMs, signatures, images |
| B8 | Desktop app and update feeds | Update metadata and installers |

## Identities, keys and signing

- **User identity.** eOffice runs its own account store and token issuer (`packages/server/src/middleware/auth.ts`, `packages/server/src/routes/users.ts`). This is the repository-local identity authority that ADR-207 decision 8 excludes from EoS profiles; the target is identity issued by eSec (EI21).
- **Server secrets.** The token signing secret, the mail encryption key and AI provider keys are supplied through environment variables (variable names in `.env.example`). Under the design, keys and identities are owned by eSec and release signing follows ADR-205.
- **Release signing.** On `v*` tags, `release.yml` generates `SHA256SUMS.txt`, CycloneDX and SPDX SBOMs and cosign keyless signature bundles using the workflow's OIDC identity (`permissions: id-token: write`). The release job's success is not verified (see [EXECUTION-FLOW.md](EXECUTION-FLOW.md)).
- **Desktop publication.** `desktop/package.json` configures `electron-builder` to publish to GitHub Releases and to an S3 bucket named by environment variables; `desktop/auto-updater.js` checks for updates without automatic download.

## Supply-chain controls

| Control | Evidence |
| --- | --- |
| Lockfiles with frozen installs in CI | `pnpm-lock.yaml`, `desktop/package-lock.json`, `pnpm install --frozen-lockfile` in `.github/workflows/ci.yml` |
| Package manager pinned | `package.json` `packageManager: pnpm@9.15.9` |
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
| Rate limits: global, eBot, login and registration | `packages/server/src/middleware/rate-limit.ts`, `packages/server/src/routes/users.ts` |
| Request body sanitising and parameter validation | `packages/server/src/middleware/sanitize.ts`, `packages/server/src/middleware/validate.ts` |
| Response security headers, including a Content Security Policy, HSTS and frame denial | `packages/server/src/middleware/security-headers.ts` |
| CORS origin allowlist from configuration | `packages/server/src/index.ts` (`CORS_ORIGINS`) |
| JSON request body size limit | `packages/server/src/index.ts` |
| Storage key sanitising and directory containment | `FileStore` in `packages/server/src/storage/store.ts` |
| Audit logging of requests | `packages/server/src/middleware/audit.ts` |
| TLS termination configuration for the compose deployment | `enterprise/nginx/nginx.conf` |
| Electron renderer isolation settings (context isolation, no Node integration, sandbox) | `desktop/main.js` |
| Disclosure policy and engineering security standard | `SECURITY.md`, `SECURITY-STANDARDS.md` |

The existence of a control is cited; its effectiveness is not assessed in this document.

## Controls the design requires

- **Identity from eSec.** No repository-local identity authority is used in an EoS profile; eOffice verifies identity issued by eSec (ADR-207 decision 8, EI21).
- **Z3 admission.** A Z3 component enters a profile only with a separate identity, a tool allowlist, no ambient credentials, token, spend, time and device budgets, and boundary tests (architecture.md §5.3, EI14).
- **Isolation evidence.** Names, containers and process boundaries alone are not isolation evidence; isolation claims need enforcement plus tests (ADR-207 decision 10).
- **AI through admitted models.** AI requests go through eAI, where models are admitted with digest and signature verification on load (ADR-207 decision 4, EI20, EI21).
- **Release authority.** Release signing happens under an independent release policy and reviewer, separate from the build (ADR-205 decision 1). Every published artifact is covered by the release record and EC07 component manifest.
- **Profile admission.** A component with open private P0 or P1 security findings cannot enter any profile until they are fixed or owner-accepted (ADR-207 decision 9, EI15).
- **CI identity.** Pull-request CI/CD runs only after an approving review, inside the allowlisted workflow files, under the organisation workflow guard (EI18, issue [#138](https://github.com/embeddedos-org/eOffice/issues/138)).

## Current state

eOffice holds its own identity, storage and AI provider access, with the runtime controls and supply-chain controls listed above. It has no Z1 integration, no Z3 admission record and no organisation ADR record (`decisions/RATIFY-ADR-207.md` does not exist).

## Target state (v10.2.1)

eOffice runs as an admitted Z3 application: identity from eSec, storage through eDB, AI through eAI, release artifacts signed under the organisation release rules and composed by embeddedos-stack by digest (ADR-203, ADR-205, ADR-207, EI14, EI21).

## Gaps that are not security findings

These are design and documentation gaps, not security findings.

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| Repository-local identity authority instead of eSec | `packages/server/src/middleware/auth.ts` | EI21, [#140](https://github.com/embeddedos-org/eOffice/issues/140) |
| No Z3 admission record for eOffice, and EI14 does not list it | architecture.md §5.3; EI14 `owner_repo` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| `SECURITY.md` lists supported versions as `1.x.x` while the workspace packages and latest tag are 3.0.1 | `SECURITY.md`, `packages/server/package.json`, git tag `v3.0.1` | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
| No ADR-207 reference record | No `decisions/RATIFY-ADR-207.md` | [#141](https://github.com/embeddedos-org/eOffice/issues/141) |
