# eOffice: Architecture document set

- Status: Proposed
- Last verified against: master at c5e985a
- Organisation design: EoS v10.2.1 (`.github/docs/ecosystem/`)

This directory holds the eOffice architecture set required by the organisation [architecture template](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/architecture-template.md). The adoption map assigns eOffice the **standard set**: all eight files, written from this repository's own code and scaled to its size. Nothing in this set is ratified; every target-state statement is a proposal taken from the organisation design package.

## Role in the ecosystem

eOffice is the optional office application suite at runtime layer **L9** (operator experience), per the [adoption map](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/adoption-map.md) row "Optional office applications (L9)" and [architecture.md §1.2](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/architecture.md#12-stable-runtime-layers). It is not required by the core OS, kernel or device runtime (`README.md`, section "Where it fits in EoS"). Under ADR-207 an optional application belongs in trust zone Z3 and enters a profile only through the same admission rules as every other component.

```mermaid
flowchart TB
    L10["L10 Domain applications (eApps)"]
    L9["L9 Operator experience: eOffice, eBrowser (optional)"]
    L7["L7 Intelligence (eAI, eLLM)"]
    L6["L6 Context and data (eDB)"]
    L4["L4 Trust (eSec)"]
    L10 -->|"vendors a copy of eOffice today"| L9
    L9 -.->|"target: AI via eAI (EI21)"| L7
    L9 -.->|"target: storage via eDB (EI21)"| L6
    L9 -.->|"target: identity via eSec (EI21)"| L4
```

Caption: solid arrow is current state; dotted arrows are target (v10.2.1).

## Audited maturity

**Experimental** (Phase 1 audit of 2026-12-15, as printed in the adoption map). The repository's own `README.md` also says "Experimental / under active development". No document in this set claims a higher maturity.

## Document index

| File | Content |
| --- | --- |
| [SYSTEM-OVERVIEW.md](SYSTEM-OVERVIEW.md) | Purpose, scope, context diagram, build and deployment targets |
| [COMPONENT-DESIGN.md](COMPONENT-DESIGN.md) | Apps, shared packages, API server, front-ends and their interfaces |
| [DATA-FLOW.md](DATA-FLOW.md) | Data objects, REST and WebSocket flows, persistence, evidence records |
| [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md) | Toolchain and library dependencies, organisation repositories, licences |
| [EXECUTION-FLOW.md](EXECUTION-FLOW.md) | Entry points, request sequences, CI, release, end-to-end flow stage |
| [ERROR-HANDLING.md](ERROR-HANDLING.md) | Error model, timeouts, retries, pass/fail/not-run, recovery, logging |
| [SECURITY-ARCHITECTURE.md](SECURITY-ARCHITECTURE.md) | Assets, trust boundaries, controls present and controls required |

## Organisation ADRs

| ADR | Relation (adoption map) | Ratification status | Local consequence |
| --- | --- | --- | --- |
| [ADR-207](https://github.com/embeddedos-org/.github/blob/master/decisions/ADR-207-runtime-domains-trust-zones-and-local-control-authority.md) | ref | Not recorded: no `decisions/RATIFY-ADR-207.md` exists at this commit | Identity delegated to eSec; no repository-local identity authority in an EoS profile (ADR-207 decision 8, EI21) |

ADR-203 and ADR-206 are referenced by backlog item EI21 but the adoption map does not ask eOffice to ratify or reference them. ADR-205 and ADR-208 are cited in this set only where the template requires (signing and evidence).

## Contracts produced and consumed

No row of the [contract index](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/contracts/contract-index.csv) names eOffice as producer or consumer. EI21, which eOffice owns, cites EC07 and EC09.

| Contract | eOffice role | Current state |
| --- | --- | --- |
| EC07 Component release | Producer, as "each producer repository" (target) | No component manifest in this repository; see [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md) |
| EC09 Programming and installation | None; cited by EI21 for the device-programming owner, which is not an eOffice concern | Not applicable |
| EC17 Status/error | Producer, as one of "all runtime components" (target) | Free-text error strings, no namespaced codes; see [ERROR-HANDLING.md](ERROR-HANDLING.md) |
| EC11 Model bundle and task | Not a listed consumer | eOffice calls AI over HTTP without an EC row; see [DATA-FLOW.md](DATA-FLOW.md) |

## Backlog items owned

| Item | Title | Issue |
| --- | --- | --- |
| EI21 | Component boundary migrations (eOffice identity to eSec, storage to eDB, AI providers to eAI) | [embeddedos-org/eOffice#140](https://github.com/embeddedos-org/eOffice/issues/140) |

Related open issues in this repository: [#138](https://github.com/embeddedos-org/eOffice/issues/138) (consolidate CI workflows, approval-gated PR CI/CD) and [#125](https://github.com/embeddedos-org/eOffice/issues/125) (Playwright suite not run on pull requests).

## Repository-local ADRs

None. There is no `docs/adr/` or `decisions/` directory at this commit. The nearest record is the decision note `docs/sync-crdt-vs-ot.md`, which is a recommendation, not an ADR.

## Organisation design

- Package: [embeddedos-org/.github docs/ecosystem](https://github.com/embeddedos-org/.github/tree/master/docs/ecosystem)
- End-to-end flow: [end-to-end-flow.md](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/end-to-end-flow.md)
- Adoption issue: [embeddedos-org/eOffice#141](https://github.com/embeddedos-org/eOffice/issues/141)
- Backlog issues: [EI21, embeddedos-org/eOffice#140](https://github.com/embeddedos-org/eOffice/issues/140)

## How to keep the set current

1. When a pull request changes a path cited here, update the citing file in the same pull request.
2. After a material change, re-check every cited path on the default branch and update the "Last verified against" line with the new commit.
3. Keep current state and target state separate. Move a statement from target to current only when the default branch holds the code and the evidence (test, CI job or release) is cited.
4. Add a row to the relevant Gaps table for every new mismatch, with its backlog item, issue, or "untracked".
5. Run `markdownlint-cli2` with the organisation configuration before merging.

## Current state

The repository has existing architecture notes in `docs/architecture.md` (stack and port layout), `docs/DEPLOYMENT_RUNBOOK.md` and `docs/wiki/`. They predate this set and differ from the code in places (see [SYSTEM-OVERVIEW.md](SYSTEM-OVERVIEW.md)). No organisation ADR record exists in the repository.

## Target state (v10.2.1)

- `decisions/RATIFY-ADR-207.md` (reference record) added, per the ADR-207 ratification table and adoption issue #141.
- This eight-file set accepted by maintainers and kept current.
- EI21 migrations done: identity from eSec, storage from eDB, AI providers from eAI, with tests (architecture.md §13, "Boundary migrations (EI21)").

## Gap tracking

The gaps in this set that no existing backlog item covered are tracked in [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) (one checklist; P1 gaps have their own linked issues). Organisation-level gaps found in the same pass became backlog items EI27 to EI35 in the [ecosystem backlog](https://github.com/embeddedos-org/.github/blob/master/docs/ecosystem/backlog/ecosystem-backlog.yaml).

## Gaps

| Gap | Evidence | Tracked by |
| --- | --- | --- |
| No ADR-207 reference record and no repository ADR log | No `decisions/` or `docs/adr/` directory at c5e985a | [#141](https://github.com/embeddedos-org/eOffice/issues/141) |
| Existing `docs/architecture.md` disagrees with the code (npm workspaces, a fixed EAI address and `/v1/summarize` routes, where the code uses pnpm and a provider chain) | `docs/architecture.md`, `pnpm-workspace.yaml`, `packages/server/src/services/ai-service.ts` | [#141](https://github.com/embeddedos-org/eOffice/issues/141) |
| No contract row names eOffice, although EI21 requires it to consume identity, storage and AI from other repositories | `contract-index.csv` has no eOffice row | [eOffice#150](https://github.com/embeddedos-org/eOffice/issues/150) |
