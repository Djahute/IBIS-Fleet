# IBIS-Fleet Enterprise Baseline Assessment

**Document ID:** PA-BASELINE-001
**Revision:** 1.0
**Assessment date:** 2027-01-01
**Status:** Read-only assessment report; not an approval or implementation authorization
**Repository:** `Djahute/IBIS-Fleet`
**Inspected commit:** `f005d7d0ccd374597c5e17abcddbaab09bd0e8a0` (`governance/version-5.9`)
**Assessment scope:** Current working tree, project-governance documents, application source, Supabase migration source, and local Git metadata.

## Assessment basis and limitations

This report records a static, read-only inspection. “Verified in repository” means source or documentation was present in the inspected working tree; it does not mean runtime, production, legal, accounting, or live database verification. No Supabase database, production data, deployed application, or external hosting configuration was accessed. No build, test suite, migration, or SQL was executed.

At assessment time, all nine Markdown files in `project-governance/` were untracked and absent from the inspected commit. They are useful working evidence, not committed or formally approved governance records. Their claims about prior session history were not independently verified. The local ignored `.env` file’s values were not read or included.

## 1. Executive assessment

IBIS-Fleet is a React/Vite application with Supabase-backed driver intake, owner intake, operations, inventory, dealer, and safety workflows. The repository includes SQL migrations, RLS policies, SECURITY DEFINER RPCs, Storage rules, and one email-notification Edge Function.

The repository does **not** establish an approved master specification or production-ready multi-tenant SaaS platform. Material gaps include:

- No approved master specification or established product-governance blueprint. Feedback(12) remains unresolved and was not reconstructed.
- No tenant/company membership model or tenant-scoped authorization.
- No authoritative payment ledger, obligation schedule, settlement/reconciliation model, or trusted server-side remittance status.
- Vehicle assignment is stored as text and is not an atomic, database-enforced custody lifecycle.
- No general append-only audit trail.
- Source-level weaknesses exist in driver PIN storage/recovery, remittance evidence handling, and public camera verification.
- No test suite, CI workflow, repository-controlled recovery evidence, or live migration/deployment verification.

**Readiness verdict:** Prototype-scale application with meaningful existing functionality; not verified for production financial, safety-critical, or multi-tenant use.

## 2. Repository and architecture inventory

- The checkout was on `governance/version-5.9`, at commit `f005d7d0ccd374597c5e17abcddbaab09bd0e8a0`. The local history was non-shallow with 140 commits.
- `git fsck --full --strict` reported no missing/corrupt-object errors and reported 690 dangling blobs. These are unreferenced objects, not proof of corruption; their provenance was not inspected.
- The application is a React 18/Vite SPA with public, application, owner-intake, driver-portal, admin, and dealer routes. Major areas are lazy-loaded. See [`src/App.jsx`](../../src/App.jsx) and [`src/`](../../src/).
- The backend pattern is Supabase PostgreSQL, RLS, SECURITY DEFINER RPCs, and Storage; one Edge Function sends email notifications. Twenty SQL migrations were present. No checked-in `supabase/config.toml` was found. See [`supabase/migrations/`](../../supabase/migrations/) and [`notify-admin-signup/index.ts`](../../supabase/functions/notify-admin-signup/index.ts).
- Vercel and Netlify SPA rewrite files are present. The root README identifies Vercel, while a Supabase setup message refers to Netlify. Neither establishes which host is live. See [`vercel.json`](../../vercel.json), [`netlify.toml`](../../netlify.toml), and [`src/supabase.js`](../../src/supabase.js).
- PWA configuration and a service worker are present; the worker excludes Supabase API traffic from its same-origin cache handling. See [`vite.config.js`](../../vite.config.js) and [`public/sw.js`](../../public/sw.js).
- A local `.env` existed, was ignored and untracked; only key names were inspected. Values were not read or included. [`.env.example`](../../.env.example) documents blank Supabase URL and anon-key settings.

## 3. Governance-document assessment

Nine Markdown documents were present in the untracked `project-governance/` directory:

1. [`project-governance/README.md`](../../project-governance/README.md)
2. [`governance-charter.md`](../../project-governance/00-governance/governance-charter.md)
3. [`document-control-policy.md`](../../project-governance/00-governance/document-control-policy.md)
4. [`management-decisions-register.md`](../../project-governance/01-decisions/management-decisions-register.md)
5. [`master-specification-register.md`](../../project-governance/01-decisions/master-specification-register.md)
6. [`technical-gap-and-remediation-register.md`](../../project-governance/02-remediation/technical-gap-and-remediation-register.md)
7. [`dependency-map-and-roadmap.md`](../../project-governance/02-remediation/dependency-map-and-roadmap.md)
8. [`remediation-review-report.md`](../../project-governance/02-remediation/remediation-review-report.md)
9. [`phase-1-implementation-readiness-audit.md`](../../project-governance/02-remediation/phase-1-implementation-readiness-audit.md)

The charter, document-control policy, and remediation documents identify themselves as drafts or proposals. The management decisions register says individual approval dates and evidence were not supplied; MD-013 is approval-pending. The master specification register states that `project-governance/02-product/master-specification.md` and its directory do not exist. No approved master specification or product-governance blueprint was found.

Feedback(12) remains unresolved historical source material. Several remediation records also refer to Feedback(9), creating a source-lineage inconsistency. This assessment does not infer which source governs or reconstruct missing content.

All nine documents were untracked at inspection time and therefore are not preserved in the inspected commit history. The separate `IBIS-Fleet-Governance-Review/` directory was empty.

## 4. Technical capability assessment

| Capability | Repository status | Evidence and limitation |
|---|---|---|
| Web application | **Verified in repository; runtime unverified.** | Routes and UI exist in [`src/App.jsx`](../../src/App.jsx) and [`src/pages/`](../../src/pages/). No browser or production workflow was exercised. |
| Driver intake/KYC | **Partially implemented.** | Forms capture Ghana Card, guarantor, licensing, and PIN data; submission RPC validates multiple fields and normalized duplicates. External identity or DVLA verification was not identified. See [`ApplyPage.jsx`](../../src/pages/ApplyPage.jsx) and [`20261223133000_full_executive_upgrade.sql`](../../supabase/migrations/20261223133000_full_executive_upgrade.sql). |
| Owner/dealer workflow | **Partially implemented.** | Owner submissions enter the vehicle inventory for Operations review; approve/reject UI exists. Separate owner accounts, per-owner access, and a persisted contract/custody lifecycle were not identified. See [`ListVehiclePage.jsx`](../../src/pages/ListVehiclePage.jsx) and [`Inventory.jsx`](../../src/components/Inventory.jsx). |
| Authentication/authorization | **Partially implemented; live configuration unverified.** | Operations uses Supabase Auth and an `app_metadata` role; drivers use Google or PIN login; dealer access uses a shared PIN. No MFA or individual dealer identity model was identified. See [`AdminPage.jsx`](../../src/pages/AdminPage.jsx), [`DealerViewPage.jsx`](../../src/pages/DealerViewPage.jsx), and [`20261221100000_comprehensive_hardening.sql`](../../supabase/migrations/20261221100000_comprehensive_hardening.sql). |
| Tenant isolation | **Not identified.** | No company/tenant membership schema or tenant-scoped RLS model was found. “Company Fleet” is an owner/category value, not a tenant boundary. |
| Database schema | **Migration source verified; live state unverified.** | Twenty migrations define drivers, vehicles, SOS/camera data, private helper tables, views, functions, policies, and Storage rules. No migration was executed and no hosted schema was queried. |
| Audit/accountability | **Not identified as a general capability.** | No append-only audit event/entity-history model was found for financial, assignment, and privileged changes. |
| Tests/CI | **Not identified.** | [`package.json`](../../package.json) defines dev/build/preview scripts but no test or lint script. No test suite or GitHub workflow was found. |
| Deployment/recovery | **Partially represented; live status unverified.** | Hosting rewrite files and PWA configuration exist. No repository-controlled backup/restore runbook, RPO/RTO, or infrastructure-as-code was found. |

## 5. Financial integrity assessment

**Status: UI and evidence capture exist; authoritative financial processing is not identified.**

- Vehicle records contain price, finder-fee, commission, deposit, and rate fields. Remittance proof submission accepts a network, reference, amount, and image, then uploads the image and caller-supplied metadata. The admin queue reads that metadata and changes status by uploading a replacement object. This is not payment-provider verification or ledger posting. See [`DriverPortalPage.jsx`](../../src/pages/DriverPortalPage.jsx), [`helpers.js`](../../src/lib/helpers.js), and [`AdminPage.jsx`](../../src/pages/AdminPage.jsx).
- **Material integrity risk:** the Ghana Card bucket’s anonymous upload policy constrains the bucket and UUID-style filename, but does not bind uploads to a server-issued payment/application record. The admin parser trusts object metadata for proof identity and status. Caller-created objects may therefore be interpreted as remittance proofs or statuses in the review queue. This does not create a bank transaction or ledger entry, but can poison the evidence/status workflow. See [`20261221100000_comprehensive_hardening.sql`](../../supabase/migrations/20261221100000_comprehensive_hardening.sql), [`helpers.js`](../../src/lib/helpers.js), and [`AdminPage.jsx`](../../src/pages/AdminPage.jsx).
- The admin “weekly remittance” metric sums current rates for Placed drivers; it is not evidence of cash received, arrears, or settlement. See [`AdminPage.jsx`](../../src/pages/AdminPage.jsx).
- No payment obligations, balanced ledger, settlement batches, reversals, external-provider reconciliation, or subscription billing workflow were identified.
- The placement-agreement UI generates a browser-side PNG, not an authoritative saved contract record. Its displayed terms are not tied to an immutable approved version. See [`Modals.jsx`](../../src/components/Modals.jsx).
- Commission basis, fee stacking, placement-fee timing, tax, settlement allocation, referral valuation, and accounting treatment **require management decisions and professional accounting/tax review**. Contract wording and enforceability **require legal review**.

## 6. Security and privacy assessment

**Status: Some sound controls exist, but source-level risks require priority verification and remediation.**

**Strengths:** PIN hashing, login-attempt rate limits, pinned `search_path` on several SECURITY DEFINER functions, operations-role RLS, and private Ghana Card storage with restricted reads were found. See [`20261125080000_driver_portal.sql`](../../supabase/migrations/20261125080000_driver_portal.sql) and [`20261221100000_comprehensive_hardening.sql`](../../supabase/migrations/20261221100000_comprehensive_hardening.sql).

**Material risks:**

- **Driver PIN in localStorage:** the custom persisted session stores the PIN, identifier, and profile. A compromised browser context could expose reusable credentials. See [`DriverPortalPage.jsx`](../../src/pages/DriverPortalPage.jsx).
- **PIN reset without verified recovery:** the public reset RPC accepts an identifier and either a matching Ghana Card or, when the supplied identity does not normalize as a card, the driver’s full name; it then changes the PIN. No OTP or second-channel verification is present. See [`20261226142500_driver_portal_pin_reset.sql`](../../supabase/migrations/20261226142500_driver_portal_pin_reset.sql).
- **Camera reports self-published as verified:** the report RPC verifies driver credentials but writes `verified = true`; public RLS exposes verified rows. Independent Operations moderation is not required before public display. See [`20261221100000_comprehensive_hardening.sql`](../../supabase/migrations/20261221100000_comprehensive_hardening.sql).
- **Shared dealer PIN:** access is not attributable to an individual dealer or scoped to a tenant. See [`DealerViewPage.jsx`](../../src/pages/DealerViewPage.jsx) and [`20261125124500_enterprise_readiness.sql`](../../supabase/migrations/20261125124500_enterprise_readiness.sql).
- **Sensitive CSV exports:** the admin export includes full Ghana Card and guarantor details, phone numbers, and CID records. Export logging and retention controls were not identified. See [`AdminPage.jsx`](../../src/pages/AdminPage.jsx).
- **Third-party email:** notification source sends personal details and SOS coordinates through an email provider. A shared webhook secret is checked, but no idempotency/replay record or delivery audit was identified. Live secrets, recipients, and provider configuration were not inspected. See [`notify-admin-signup/index.ts`](../../supabase/functions/notify-admin-signup/index.ts) and [`20261223133000_full_executive_upgrade.sql`](../../supabase/migrations/20261223133000_full_executive_upgrade.sql).
- No privacy notice/consent lifecycle, retention schedule, subject-access/export process, or deletion/offboarding implementation was identified. These require **management and legal review**.
- No CSP/HSTS/security-header configuration was found in checked-in hosting files. It may be configured outside the repository; verify live response headers.

## 7. Scalability and SaaS readiness

**Status: Prototype-scale architecture; capacity and service levels unverified.**

Operations loads driver and vehicle records into the browser. The remittance queue lists up to 1,000 storage objects, and SOS/remittance refresh logic polls every 15 seconds. These approaches may become costly or slow as tenants and records grow; no load-test evidence exists. See [`AdminPage.jsx`](../../src/pages/AdminPage.jsx).

No tenant partitioning, per-tenant role/entitlement model, subscription lifecycle, or approved service-level targets were found. No throughput or latency conclusion can be made without an agreed load profile and live measurements.

## 8. Material risks and inconsistencies

1. **Requirements authority:** Feedback(12) remains unresolved; remediation materials also refer to Feedback(9).
2. **Governance control:** all nine governance documents were untracked and are not preserved in the inspected commit history.
3. **Marketing versus implementation:** the root README describes “automated weekly remittance verification”; the source shows proof upload and manual admin status changes, not automated payment verification. See [`README.md`](../../README.md) and [`AdminPage.jsx`](../../src/pages/AdminPage.jsx).
4. **Assignment consistency:** assignment writes `drivers.selected_vehicle_id`; vehicle status and driver Placed status are separate operations, without an atomic assignment record or database uniqueness guarantee. See [`AdminPage.jsx`](../../src/pages/AdminPage.jsx) and [`20261123120000_public_vehicle_inventory.sql`](../../supabase/migrations/20261123120000_public_vehicle_inventory.sql).
5. **Migration portability:** the hardening migration updates one specifically identified Auth user and raises unless exactly one row matches. A clean migration environment therefore depends on external Auth-user seeding not represented as a repository fixture. See [`20261221100000_comprehensive_hardening.sql`](../../supabase/migrations/20261221100000_comprehensive_hardening.sql).
6. **Environment drift:** the frontend falls back to a fixed Supabase endpoint when URL configuration is invalid; README and setup messaging refer to different hosting providers. Verify separation and fail-closed behavior before production. See [`src/supabase.js`](../../src/supabase.js), [`README.md`](../../README.md), [`vercel.json`](../../vercel.json), and [`netlify.toml`](../../netlify.toml).
7. **Commercial/legal wording:** the browser-generated placement receipt includes payout guarantees, insurance/GPS, and anti-bypass terms. Its displayed duration derives from a contract-duration field; its relationship to the governance-stated 12-calendar-month protection default is unspecified. Require management/legal review.
8. **Git objects:** 690 dangling blobs merit provenance review before any future pruning; their contents were not inspected.

## 9. Existing strengths worth preserving

- Route separation and lazy loading for major application areas.
- Server-side driver/owner submission validation, normalized duplicate checks, and field validation.
- RLS and operations-role checks for sensitive database operations.
- Private Ghana Card storage with explicit size/MIME limits and restricted reads.
- PIN hashing, rate-limit tables, and restricted grants on private helper functions.
- Explicit error reporting in many application flows.
- Existing owner, driver, admin, SOS, and vehicle intake workflows provide a foundation for controlled development.
- Governance drafts emphasize authority boundaries, evidence limitations, legal/accounting review, and preserving Feedback(12) as unresolved.

## 10. Missing evidence and verification requirements

Obtain authorized evidence for:

- Management approval, decision owners, canonical master specification, and Feedback(12) provenance/authority.
- Hosted Supabase identity, applied migration history, live schema/policies/grants, Storage settings, Auth roles, and Edge Function configuration.
- Vercel/Netlify source of truth, deployment pipeline, environment separation, live headers, monitoring, and alerting.
- Payment-provider and settlement arrangements, reconciliation, accounting basis, and financial controls.
- Executed commercial agreements, placement/custody records, insurance, ownership-transfer conditions, and legally reviewed templates.
- Privacy notices, lawful processing basis, access logs, retention/deletion/export controls, and third-party processing arrangements.
- Backup/PITR configuration, Storage recovery, restore evidence, and approved RPO/RTO.
- Independent security testing, SQL/RLS tests, migration rehearsal, browser workflow tests, and load measurements.

No live database, production data, or deployed application was accessed.

## 11. Architectural dependencies

- Approved requirements and named owners precede implementation authority.
- Tenant identity and membership precede tenant-scoped RLS, dealer access, tenant configuration, billing, and support access.
- Actor identity and audit underpin trustworthy financial verification, assignment history, support access, and incident review.
- Agreed contracts and accounting rules precede obligations, commission/fee calculation, payment posting, and settlement.
- Clean migration baseline and isolated CI database precede schema changes and legacy backfills.
- Vehicle identity, contract, and tenant context precede atomic assignment/custody workflows.
- Privacy, notification controls, recovery, and release gates precede production handling of sensitive or safety-critical data.

## 12. Recommended completion sequence

1. **Governance baseline:** establish Feedback(12) provenance without reconstruction; approve or defer requirements; appoint owners.
2. **Reproducible engineering baseline:** establish isolated migration/test environments and inventory schema, RPC, RLS, and Storage.
3. **Source-level security remediation:** under separate authorization, replace name-based PIN recovery, stop persisting driver PINs, prevent caller-controlled remittance status, and require independent camera moderation.
4. **Tenant and identity foundation:** define companies, memberships, scoped roles, support access, and tenant-isolation tests.
5. **Audit and privacy controls:** make privileged/financial mutations attributable; approve data handling, notification, retention, and export controls.
6. **Commercial model:** obtain management, legal, and accounting decisions for contracts, fees, incentives, and settlement.
7. **Financial ledger and reconciliation:** implement server-authoritative obligations, payment submissions, verification, postings, reversals, and provider reconciliation.
8. **Assignment and custody lifecycle:** implement atomic vehicle/driver/contract assignment with history and concurrency controls.
9. **SaaS and partner lifecycle:** define provisioning, billing, entitlements, suspension, restoration, offboarding, and dealer accounts.
10. **Release readiness:** complete safety workflows, deployment verification, restore drills, security testing, and load testing.

This is a proposed dependency sequence, not authorization to implement or deploy.

## 13. Proposed measurable acceptance criteria

These proposed gates require management and technical-owner approval; they do not invent commercial terms or service-level values.

- **Governance:** every release requirement maps to an approved decision/specification or is explicitly deferred; Feedback(12) is preserved intact and its authority documented before use.
- **Migration:** a clean isolated database applies all approved migrations reproducibly; schema/RPC/grant/RLS drift is reported with no unexplained differences.
- **Tenant security:** a documented actor-by-tenant test matrix has zero cross-tenant reads or writes for every protected table, RPC, and Storage object.
- **Authentication:** recovery requires a verified channel or approved Operations process; revoked sessions fail; no reusable driver PIN is persisted in browser storage.
- **Financial integrity:** every verified payment has tenant, contract, obligation, verifier, immutable evidence reference, and balanced ledger entries; duplicate submissions are idempotent; reversals preserve history; anonymous clients cannot create verified state.
- **Assignment:** each vehicle has at most one active assignment; concurrent assignment succeeds exactly once; reassignment/return is atomic and leaves attributable history.
- **Audit:** 100% of sampled privileged, payment, assignment, and account-recovery mutations produce actor-, tenant-, entity-, action-, timestamp-, and reason-attributed events; application roles cannot alter/delete those records.
- **Privacy:** every captured/exported data category has an approved purpose, access, retention, deletion/export, and third-party-processing rule; sensitive exports are attributable and access-controlled.
- **Safety:** camera reports remain non-public until independent Operations approval; SOS acknowledgement, escalation, retry, and closure are attributable and tested.
- **Testing/release:** CI blocks release on build, migration, RLS, critical browser, or security test failures; all critical acceptance tests pass in isolated environments.
- **Recovery/deployment:** management approves RPO/RTO and retention; a restore drill meets those targets; environment separation, headers, monitoring, and rollback are evidenced.
- **Scale:** management approves a representative load profile and latency/availability targets; performance tests meet those targets at the approved tenant and record volume.

## Read-only completion note

No application source, governance document, or configuration file was modified during the assessment. No migration or SQL was executed; no packages were installed; no deployment or production data was accessed. This report is static source/document evidence and does not claim runtime or production verification.
