# IBIS-Fleet Enterprise Architecture and Evidence-Based Completion Programme
## Baseline Reconciliation and Management Review

**Document ID:** Provisional — IBIS-FLEET-EACR-001 (not assigned in a controlled register)
**Revision:** 1
**Assessment date:** 2027-01-01
**Status:** Proposed read-only reconciliation; management review required
**Repository:** `Djahute/IBIS-Fleet`
**Branch / HEAD:** `governance/version-5.9` / `2aeae9b447b6e9701017b17bdbcc7754979d6bc5`

This report records repository evidence and unresolved authority questions. It does not approve draft governance material, reconstruct missing source documents, authorize implementation, or certify a live or production system.

**Internal use only:** This proposed report is for management review. It is not a customer offer, investor representation, dealer or vehicle-owner commitment, technology-partner representation, or statement of verified product capability or commercial terms. Do not distribute externally without management approval.

## 1. Executive assessment

The repository contains React/Vite application source, a history of Supabase migrations, and static baseline and independent technical-assurance reports; no build or runtime check was performed for this reconciliation. The independent report records that it inspected all 20 ordered SQL migrations and traced material findings to current application call sites. Its conclusions remain repository-level only; neither report verifies the deployed application, applied database state, or external controls.

The completion programme is not ready to become an implementation baseline. The original Feedback(12), the separate Commercial Completion Remediation Specification, the Prioritised Technical Inspection Report, and the text of RT-001 through RT-040 were not located in the inspected repository. The nine governance files are untracked drafts/proposals, not approved specifications. Several cite Feedback(9), while the master-specification register and prior assessments preserve Feedback(12) as unresolved. No missing requirements have been reconstructed here.

The current management directive states four commercial policies: a 20% standard IBIS commission, a 50% minimum placement gross-margin guardrail, three management-service packages, and 80% profit retention with up to 20% potential distribution. The directive is evidence that these parameters were supplied for this programme; repository decision records do not yet contain their complete definitions. They must be recorded with authority, scope, effective date, formulas, and exceptions before they drive implementation. In particular, profit distribution is not a payment-settlement allocation.

**Opinion:** proceed with source recovery, decision recording, and requirement-definition work. Do not mark RT requirements implemented or start financially material implementation against the current draft set. No application, migration, historical governance file, or production configuration was changed during this reconciliation. This new report is itself an untracked management-review deliverable.

## 2. Method, revision, and limitations

The checkout was confirmed at `2aeae9b447b6e9701017b17bdbcc7754979d6bc5`, on `governance/version-5.9`, tracking `origin/governance/version-5.9`. The only tracked change since baseline inspection commit `f005d7d0ccd374597c5e17abcddbaab09bd0e8a0` is the published baseline assessment. No application, migration, manifest, or deployment-file change intervened.

Evidence used:

- [Enterprise Baseline Assessment](IBIS-FLEET-ENTERPRISE-BASELINE-ASSESSMENT-2027-01-01-r1.md), committed at the current HEAD.
- [Independent Technical Assurance](IBIS-FLEET-INDEPENDENT-TECHNICAL-ASSURANCE-2027-01-01-r1.md), present locally as an untracked static-source assessment.
- The nine untracked files under `project-governance/`.
- Repository source and configuration references specifically cited below.

The independent report records that it inspected current tracked application source, all 20 ordered migrations, the Supabase Edge Function, manifests, deployment/PWA files, and governance drafts (sections 2–3). No live Supabase project, production data, deployed host, external account, migration, build, test, or penetration test was accessed. The current reconciliation is not runtime, legal, accounting, privacy, operational, or production verification.

## 3. Repository and authority inventory

### 3.1 Governance and assurance records

| Record | Repository status / stated status | Reconciliation |
|---|---|---|
| `project-governance/README.md` | Untracked; draft governance index | Says Feedback(12) remains unresolved and approvals/evidence must not be inferred (`project-governance/README.md:48`). |
| `project-governance/00-governance/governance-charter.md` | Untracked; draft for management review | Repeats the 20% commission reference as non-universal (`project-governance/00-governance/governance-charter.md:5,37`). |
| `project-governance/00-governance/document-control-policy.md` | Untracked; draft for management review | Not an approved control policy (`project-governance/00-governance/document-control-policy.md:5`). |
| `project-governance/01-decisions/management-decisions-register.md` | Untracked; initial register | Its header says formal approval evidence is not attached (`project-governance/01-decisions/management-decisions-register.md:5`). MD-001–MD-012 are recorded as management-provided, but dates/individual approval evidence are absent (`project-governance/01-decisions/management-decisions-register.md:19–30,57`). |
| `project-governance/01-decisions/master-specification-register.md` | Untracked; initial inventory, pending confirmation | Explicitly says the Feedback(12) original, content, version, and authority could not be established (`project-governance/01-decisions/master-specification-register.md:5,18,48–49`). |
| `project-governance/02-remediation/technical-gap-and-remediation-register.md` | Untracked; proposed | Explicitly says it is not an approved master specification and does not establish a universal 20/80 settlement allocation (`project-governance/02-remediation/technical-gap-and-remediation-register.md:5,12,47`). |
| `project-governance/02-remediation/dependency-map-and-roadmap.md` | Untracked; proposed | Contains a proposed dependency map and roadmap, not an approved delivery plan (`project-governance/02-remediation/dependency-map-and-roadmap.md:5,67`). |
| `project-governance/02-remediation/remediation-review-report.md` | Untracked; proposed | Uses prior audit findings and repository evidence as a reconciliation baseline, not as approval evidence (`project-governance/02-remediation/remediation-review-report.md:5,31–33`). |
| `project-governance/02-remediation/phase-1-implementation-readiness-audit.md` | Untracked; proposed | Calls governance readiness blocked by missing source/approval evidence and is not an approved requirements specification (`project-governance/02-remediation/phase-1-implementation-readiness-audit.md:5,42–48,366–368`). |

The repository therefore contains nine governance records, but none is an approved master specification. The committed baseline report is a static assessment, not an authority to implement. The independent technical report is also marked as an assessment rather than approval and remains untracked.

### 3.2 Missing source documents

Search scope for these negative findings: the local checkout of `Djahute/IBIS-Fleet` at `governance/version-5.9`, HEAD `2aeae9b447b6e9701017b17bdbcc7754979d6bc5`, rooted at `C:\Users\Administrator\Desktop\IBIS Fleet`. The filename scan recursively covered that workspace except `.git`, `node_modules`, and `dist`, using the case-insensitive pattern `(?i)(feedback|commercial.*completion|prioriti[sz]ed.*inspection|technical.*inspection|remediation.*specification)`. Markdown-content searches covered `*.md` in the current checkout for `Feedback(12)`, `Feedback (12)`, the named source titles, and RT-001–RT-040; ripgrep's default ignore and hidden-file behavior applies. Local Git-history filename search used refs available to `git log --all`; the listed local/remote-tracking branches were `main`, `governance/version-5.9`, `origin/main`, and `origin/governance/version-5.9`. No matching original source file was identified within that scope. The searches do not establish absence from other repositories, external archives/backups, hidden, ignored, or unavailable files, non-Markdown file contents, or remote branches not represented by local refs.

The governance inventory identifies references to Feedback(12), but no original document within that search scope. The master-specification register directs management to supply the original and establish its authority. The searches did not identify a distinct file for the Commercial Completion Remediation Specification or the Prioritised/Prioritized Technical Inspection Report. The remediation register itself says no approved master specification or prioritised inspection report is asserted (`project-governance/02-remediation/technical-gap-and-remediation-register.md:12`).

The RT-001–RT-040 set was not identified in the inspected Markdown material. Existing identifiers include MD, MS, TGR, GAP, and UM; these are decision, specification-reference, remediation, gap, or unresolved-matter identifiers, not evidence of RT-001–RT-040 wording. No requirement text or mapping is inferred.

## 4. Baseline reconciliation findings

### GOV-01 — Requirements-source lineage is unresolved

**Classification:** Historical/documentation inconsistency
**Evidence:** `project-governance/01-decisions/master-specification-register.md:18,48–49`; `project-governance/02-remediation/technical-gap-and-remediation-register.md:12,26,151`; `project-governance/02-remediation/phase-1-implementation-readiness-audit.md:28,44,93–97`; `project-assurance/assessments/IBIS-FLEET-ENTERPRISE-BASELINE-ASSESSMENT-2027-01-01-r1.md:59`; `project-assurance/assessments/IBIS-FLEET-INDEPENDENT-TECHNICAL-ASSURANCE-2027-01-01-r1.md:69,436`.

The master-specification register preserves Feedback(12) as missing and unresolved. Remediation material instead discusses Feedback(9), Feedback(7/8), and prior inspection lineage. The Phase 1 audit expressly records the mismatch. The report describing a prior audit as evidence does not substitute for its controlled source. Neither Feedback document, nor the “Commercial Completion” or “Prioritised Technical Inspection” source, is established by available repository files.

**Impact and disposition:** requirements could be omitted, duplicated, or attributed to the wrong authority. Preserve all source names as unresolved; obtain originals and approval history or obtain a dated, authorized management ratification/deferment. Do not reconstruct, silently replace, or mark either source approved.

### GOV-02 — Draft records and decision authority are not controlled

**Classification:** Confirmed governance gap
**Evidence:** nine-file inventory in section 3.1; `project-governance/01-decisions/management-decisions-register.md:5,19–30,52–57`; `project-governance/README.md:48`.

All nine governance files are untracked. The management register records management-provided decisions but says individual approval evidence and dates are absent. Draft documents use terms such as “approved” for historical arrangements without attaching the underlying approval instrument. An untracked file can be valuable working evidence, but it is not a committed, version-controlled authority.

**Impact and disposition:** the inspected repository does not evidence an approved, version-controlled source-of-truth or change-control chain for decisions. Preserve the drafts; do not silently approve or overwrite them. At acceptance, record decision owner, actual decision date, source, scope, status, supersession, and approval evidence.

### GOV-03 — Requested RT traceability cannot be populated faithfully

**Classification:** Confirmed requirements-baseline gap
**Evidence:** no RT-001–RT-040 source found; `project-governance/02-remediation/phase-1-implementation-readiness-audit.md:99–128` contains an MD/MS-to-code draft matrix, not the requested RT specification; `project-governance/01-decisions/master-specification-register.md:13–36` is an inventory.

Without the requirement text and authority, assigning objectives, owners, dependencies, acceptance criteria, implementation state, or status to RT IDs would invent requirements. The existing MD/MS/TGR matrices may seed a future crosswalk only after source requirements and authority are supplied.

**Disposition:** retain RT status as “source not supplied / not assessed”; do not label any RT requirement implemented.

### GOV-04 — Risk ratings are not on a reconciled scale

**Classification:** Historical/documentation inconsistency
**Evidence:** `project-governance/02-remediation/technical-gap-and-remediation-register.md:49–58,60–82`; `project-assurance/assessments/IBIS-FLEET-INDEPENDENT-TECHNICAL-ASSURANCE-2027-01-01-r1.md:149–376`.

The proposed TGR assigns Critical/High to several gaps that the independent report rates differently. Examples include financial ledger/reconciliation, vehicle assignment, camera verification, and shared dealer credentials. The documents do not demonstrate a common likelihood/impact rubric or a reconciled risk owner decision. Different ratings are not automatically proof that either report is wrong.

**Disposition:** publish one approved risk method with likelihood, impact, exposure conditions, evidence confidence, compensating controls, owner, and residual risk; then reassess the specific findings. Do not raise ratings merely for presentation.

## 5. Commercial policy reconciliation

The current management directive supplies the four policy parameters below. The repository does not yet provide complete definitions or controlled decision records for them.

| Directive | Existing record/evidence | Required definition before implementation |
|---|---|---|
| 20% standard IBIS commission | MD-005 says 20% is an initial IBIS reference, not a mandatory universal rate, and leaves the calculation basis unresolved (`project-governance/01-decisions/management-decisions-register.md:23`). TGR repeats that distinction (`project-governance/02-remediation/technical-gap-and-remediation-register.md:42,47,89`). | Confirm whether “standard” is a default with negotiated exceptions; define eligible transaction, basis, timing, tax treatment, approval limits, effective dates, and immutable agreement snapshot. Do not turn 20% into a tenant-wide or settlement-wide rule. |
| 50% minimum placement gross-margin guardrail | No controlled formula or threshold appears in the inspected governance records. | Define gross margin numerator/denominator, included costs, timing, currency/tax treatment, per-deal vs aggregate scope, exceptions, approver, and evidence. Do not apply a threshold until management and accounting review approve the calculation. |
| Three management-service packages | The inspected records discuss separately negotiated fleet-management fees but do not provide three package definitions (`project-governance/01-decisions/management-decisions-register.md:22`; `project-governance/02-remediation/technical-gap-and-remediation-register.md:43`). | Specify package names, included/excluded services, service levels, pricing, billing basis, tenant-specific configuration, contract versioning, and change/exception authority. |
| 80% profit retention and up to 20% potential distribution | No complete definition, calculation period, reserve rule, eligibility, or approval workflow is recorded in the inspected documents. | Define distributable profit after recognized costs, taxes, reserves, losses, timing, beneficiaries, decision authority, and accounting evidence; obtain professional accounting and legal review. |

The technical-gap register explicitly warns against inventing a universal 20/80 settlement allocation (`project-governance/02-remediation/technical-gap-and-remediation-register.md:47,226`). Profit retention/distribution is a distinct policy from allocating a particular customer's payment among a provider, IBIS, or another payee. Preserve that distinction in all future specifications.

The technical-gap register also calls earlier arrangements “approved,” including placement-fee timing, a 12-calendar-month protection default, and Option C referral participation (`project-governance/02-remediation/technical-gap-and-remediation-register.md:40–44`). The same register says the placement-fee amount/timing evidence is not supplied in its unresolved-matters section (`project-governance/02-remediation/technical-gap-and-remediation-register.md:220–231`); the Phase 1 audit likewise says the timing source is missing (`project-governance/02-remediation/phase-1-implementation-readiness-audit.md:121`). Treat these as draft-record assertions pending source approval, not verified historical terms.

## 6. Technical baseline validated against existing evidence

The independent report, `project-assurance/assessments/IBIS-FLEET-INDEPENDENT-TECHNICAL-ASSURANCE-2027-01-01-r1.md`, provides the detailed source trace and limits. The following are current repository-level conclusions, not live-system claims:

- **Identity/access:** driver PIN authentication/recovery and browser persistence have material weaknesses; dealer showcase access uses a shared credential. The Operations page also loads and writes a serialized Supabase session through custom browser `localStorage` (`src/pages/AdminPage.jsx:59–99,359`). Review token persistence, revocation, expiration, XSS exposure, and operational actor attribution. The stored object’s active runtime behavior was not tested.
- **Database/security:** migrations contain RLS and privileged functions, but repository-side controls do not establish tenant-scoped authorization. Live grants, policies, buckets, and applied migration state remain unverified.
- **Financial integrity:** a remittance-proof queue exists, but the independent report found no repository-defined authoritative obligation/ledger, idempotent allocation and reconciliation lifecycle, or general financial audit history (`project-assurance/assessments/IBIS-FLEET-INDEPENDENT-TECHNICAL-ASSURANCE-2027-01-01-r1.md:183–212,288–302`).
- **Assets/contracts:** driver assignment is not evidenced as an atomic database-enforced custody transition; the generated placement agreement is not a controlled contract record (`project-assurance/assessments/IBIS-FLEET-INDEPENDENT-TECHNICAL-ASSURANCE-2027-01-01-r1.md:213–242`).
- **Privacy:** sensitive information, exports, and browser persistence require further controls and live-policy verification (`project-assurance/assessments/IBIS-FLEET-INDEPENDENT-TECHNICAL-ASSURANCE-2027-01-01-r1.md:168–182,273–287`).
- **SaaS:** no tenant identity/membership and tenant-scoped authorization foundation was identified in source (`project-assurance/assessments/IBIS-FLEET-INDEPENDENT-TECHNICAL-ASSURANCE-2027-01-01-r1.md:303–317`). MD-003/MD-012 state intended multi-tenant isolation but explicitly do not assert implementation (`project-governance/01-decisions/management-decisions-register.md:21,30`).
- **Quality/release:** the package manifest exposes a Vite build script but no test or lint script (`package.json:6–8`); the independent report found insufficient deployment, recovery, and release evidence. The README identifies Vercel as the deployment provider (`README.md:25`), while the Supabase setup message names Netlify (`src/supabase.js:23`) and both `vercel.json` and `netlify.toml` are present. This does not establish which host is live; the production host was not verified.

### Additional reconciliation observation: Operations session storage

The prior independent report discusses driver credential persistence, but the current code also serializes an Operations Supabase session under `ibis_admin_session` (`src/pages/AdminPage.jsx:59,71,84,99,359`). This is confirmed as a code observation, not a reproduced exploit. The next security specification should inventory all credential/session storage and define session lifetime, revocation, actor attribution, and threat controls across roles.

## 7. Requested deliverables — readiness and disposition

No draft specification set can truthfully claim RT-001–RT-040 coverage or fully define the commercial and accounting policies until the missing inputs are resolved. This report is the reconciliation assessment; it does not create substitute requirements or amend the nine historical governance drafts.

| Requested deliverable | Current evidence / status | Safe next action |
|---|---|---|
| 1. Enterprise baseline reconciliation report | This report; proposed and untracked | Management review; revise only through controlled document revision. |
| 2. RT-001–RT-040 traceability matrix | Source requirement wording not located | Obtain the actual 40 requirements or authorize a separately identified new requirements baseline; map source text without inventing IDs. |
| 3. Commercial policy specification | Draft MD decisions and current directive exist; formulas and package definitions incomplete | Record authority and resolve definitions in section 5 before approval. |
| 4. Financial integrity architecture specification | Prior assessment and TGR identify gaps; no complete approved architecture | Establish obligations, evidence ownership, ledger, idempotency, allocation, settlement, reversals, reconciliation, and audit invariants after commercial/accounting decisions. |
| 5. Operational and asset-control specification | Current source and prior report provide gap evidence; no approved end-to-end lifecycle | Define onboarding, ownership, assignment, custody, inspections, incidents, maintenance, recovery, and reassignment with accountable owners. |
| 6. Security and SaaS readiness specification | Prior report and draft MD/TGR provide partial evidence; no approved specification | Define tenant model, membership, RLS/storage threat controls, privilege boundaries, retention, support access, and verification evidence. |
| 7. Quality and release assurance specification | Phase 1 audit proposes gates; no test/CI/recovery evidence sufficient for release | Approve measurable gates, test environment, deployment authority, observability, backup/restore, and rollback evidence. |
| 8. Consolidated implementation roadmap | Proposed dependency map and two remediation roadmaps exist, with source and severity conflicts | Reconcile source authority, decisions, dependencies, owners, and risk method before adopting a schedule. |
| 9. Risk and dependency register | Proposed TGR/dependency map exists; risk scales conflict | Consolidate only after agreeing a single rating rubric, owners, dependencies, and residual-risk approvals. |
| 10. Updated project status and decision register | Current register is untracked and initial; no new decisions recorded | Record this directive and subsequent resolutions with actual authority/date; do not backdate or silently rewrite history. |

## 8. Architectural dependencies and recommended completion sequence

1. **Source and authority:** recover Feedback(12) and the cited remediation/inspection sources, or record an authorized decision that they are unavailable and define their disposition. Confirm the canonical specification and owners.
2. **Requirements baseline:** obtain RT-001–RT-040 wording and map each to authority, business objective, acceptance evidence, dependencies, implementation, and verification status. Mark unknowns explicitly.
3. **Commercial/accounting/legal definitions:** record commission basis and exceptions, margin formula, service packages, profit distribution, earlier arrangements, tax/accounting treatment, and enforceable contract language. Keep tenant terms distinct from IBIS policy.
4. **Architecture specifications:** approve financial, operational/asset, security/SaaS, and quality/release specifications with cross-document identifiers and dependencies.
5. **Controlled implementation plan:** sequence tenant identity and privilege boundaries, database integrity and audit foundations, financial/asset lifecycle controls, workflow integration, and operational controls. Do not change application or database code before approved specifications.
6. **Verification and release:** use isolated test environments, automated database and application tests, staging evidence, security/privacy review, backup restoration, and explicit management release approval. Verify production configuration separately under authorization.

Dependencies are material: commercial definitions precede calculations and contracts; tenant identity precedes tenant-scoped authorization; authoritative obligations and evidence provenance precede payment allocation; asset ownership and custody records precede concurrent assignment and recovery; audit requirements precede privileged financial operations; approved RPO/RTO and workload targets precede recovery and scale certification.

## 9. Proposed measurable acceptance criteria

These are proposed gates, not approved requirements:

- **Authority:** every governing source has a recorded version, owner, approval evidence/date, status, and supersession relationship; Feedback(12) is preserved intact or formally dispositioned without reconstructed content.
- **Traceability:** all 40 RT entries have source wording, authority, objective, dependencies, acceptance criteria, evidence links, and an explicit verification state; no item is marked implemented without code/data/test evidence.
- **Commercial calculations:** approved examples cover boundary cases, exceptions, effective-date changes, fee stacking, margin calculation, and profit distribution; independent finance review reproduces expected results. No universal payment-settlement split is assumed.
- **Financial integrity:** tests prove duplicate/replayed submissions cannot create duplicate obligations or allocations; each posted amount traces to an authorized obligation and evidence record; every correction/reversal preserves prior history and balances reconcile to an approved control total.
- **Asset integrity:** concurrent attempts to assign one unavailable vehicle yield at most one successful transition; ownership, custodian, driver, timestamps, and evidence are auditable through handover and return.
- **Tenant/security isolation:** automated authorization tests cover anonymous, authenticated, each tenant role, privileged support, storage, and cross-tenant access; unauthorized reads/writes are denied at the database/storage enforcement layer.
- **Privacy/session:** all sensitive fields, exports, and session artifacts have approved access, retention, deletion, and audit rules; automated tests verify expiry/revocation behavior for each session class.
- **Quality/release:** required build, unit, integration, RLS, financial invariant, and migration reproducibility checks run in CI; each release has a traceable artifact, deployment target, rollback evidence, and management approval.
- **Recovery/operations:** management first approves measurable availability, RPO, RTO, load, and incident-response targets; restore and load evidence meets those approved targets in an isolated environment.

## 10. Unresolved matters requiring management or external evidence

1. Original Feedback(12), its version/history, approval authority, and intended relationship to Feedback(9).
2. Original Commercial Completion Remediation Specification and Prioritised Technical Inspection Report, if they exist, and the referenced prior audit record.
3. The exact text and authority for RT-001 through RT-040.
4. Decision owners and dated approval evidence for existing MD entries and prior commercial arrangements.
5. Definitions and governance controls for the four policies in section 5; professional accounting and legal review where indicated.
6. Whether the 12-calendar-month protection term and placement-fee timing are authoritative, their exact scope, and the source evidence.
7. Approved tenant lifecycle, identity, support access, subscription, entitlement, offboarding, and data portability requirements.
8. Live hosting provider, Supabase project, applied migration history, RLS/grants/storage configuration, Auth settings, secrets management, monitoring, backup/restore, and deployed commit.
9. Approved release, availability, performance, recovery, privacy-retention, and incident-response targets.

## 11. Conclusion and stop condition

The repository supports a useful technical baseline, but the governance and requirements authority needed to complete the requested architecture programme is incomplete. Feedback(12) remains unresolved. The nine governance files remain untracked drafts/proposals; this report does not promote them to approved status. Commercial parameters supplied by the current directive need precise, controlled definitions before becoming executable rules. The application-level gaps in the independent report remain open and static-only.

This phase produced this reconciliation report for management review only. It did not modify application source, SQL migrations, production configuration, or any existing governance document; it did not stage, commit, or push. The other nine requested deliverables are not represented as complete because their necessary authoritative inputs or approvals are missing. Stop here pending management review and source/decision evidence.
