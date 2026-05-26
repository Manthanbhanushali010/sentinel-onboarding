# SENTINEL Onboarding — Approach

## 1. Understanding the problem

The brief sets up a three-way tension between stakeholders:

- **RM (Canary Wharf)** wants speed: under 90 seconds per assessment, at point of intake.
- **Head of Compliance** wants defensibility: every classification computed from rules, not RM judgement.
- **Internal Auditor** wants completeness: every record attributable, contemporaneous, no missing fields.

These pull in opposite directions. A faster intake form (fewer required fields) hurts completeness. A stricter form (more validation) hurts speed. The brief implies the design must reconcile all three — speed comes from removing the *manual* work (paper → spreadsheet, computing risk in your head, retrospective typing), not by cutting fields.

**Key insight from the data:** the provided CSV contains the very problems the system is meant to solve. Running the SENTINEL rules over the 46 records surfaces:

- **3 material breaches** — risk classification contradicts the rules engine (PEPs and adverse-media-flagged clients recorded as LOW and APPROVED). CLT-017 is the most egregious: PEP from Russia, recorded LOW, APPROVED.
- **3 records with no RM attributed** — fails the FCA "attributable" requirement.
- **4 records APPROVED without an ID verification date** — fails the KYC integrity rule.

The audit and remediation views are built around demonstrating that the new system would have prevented every one of these.

## 2. Questions I would ask stakeholders

1. **Override workflow:** Can a senior compliance officer ever downgrade a HIGH classification? If so, what attestation is captured? (Current build: no override — the rules are the rules.)
2. **EDD sign-off:** What does the senior compliance approval workflow look like — is it a separate role in the system, or is it out of band? (Deferred.)
3. **Existing dirty records:** Migrate, quarantine, or leave in spreadsheet? (Current build: surfaced read-only in audit + remediation views, separate from new submissions.)
4. **Required vs optional at intake:** RM wants speed; can ID verification date be filled in after intake (e.g. when docs arrive), or does the form refuse to save without it?
5. **Multi-RM editing:** Can two RMs ever work on the same client record? Drives the offline sync model.
6. **Sanctions list source of truth:** Today the country list is hardcoded; in production it should sync from HMT/OFSI. Cadence?
7. **PII at rest:** What's the data classification of `client_name` + `country_of_tax_residence` + `annual_income`? Affects browser storage decisions.

## 3. Technical approach

### What I built

**Stack:** React 19 + TypeScript + Vite + Tailwind CSS. Single-page app, no backend, loads CSV client-side with PapaParse, persists new submissions to localStorage.

**Three persona-aligned views**, one per stakeholder in the brief:

| View | Persona | Purpose |
|---|---|---|
| **New assessment** | Relationship Manager | Touch-optimised intake form, live risk computation as fields change, RM cannot override, submit disabled until required fields present |
| **Audit view** | Internal Auditor | All records, KPI banner, computed-vs-recorded comparison, branch filter, findings highlighted |
| **Remediation queue** | Head of Compliance | Only broken records, prioritised by severity, with a concrete recommended action per item |

**Rules engine (`src/lib/rules.ts`):** Defined as data, not code. A `RULES` array of `{ id, tier, describe, test }` objects. The engine walks them in order and returns *which rules fired*, not just the tier — so the live panel can show the RM exactly why a client is HIGH. This is the architecture talking point: in production this config lives in a versioned, effective-dated config service edited by Compliance, with the engine itself unchanged.

**Audit logic (`auditRecord`)** is separate from classification. It produces typed `AuditFinding` objects with severity, so the audit and remediation views can rank them.

### What I deferred and why

- **Backend / persistence beyond localStorage** — the brief explicitly said "don't worry about a full backend."
- **Authentication and per-user identity** — would be RM SSO in production; out of scope for a prototype.
- **EDD sign-off workflow** — a real workflow (assignment, attestation, dual control) is several days of work; flagged in the HIGH-risk EDD banner instead.
- **Offline sync** — discussed in section 4 below; not implemented because localStorage already gives offline-of-sorts for the demo and the production design (IndexedDB + service worker + sync queue) is what matters.
- **Editing / correcting historical records** — adds scope without changing the demo story. Remediation queue shows what to do; the doing is out of scope.
- **Sanctions list refresh from HMT/OFSI** — hardcoded country list, with a comment pointing to the production design.
- **Search / sort on the audit table** — the dataset is 46 rows; filters by branch and severity cover the demo.

### Architecture for production (discussion)

- **Rules as config:** rule definitions live in a versioned config service. Each assessment is stamped with the `rules_version` that was active at submission time, so a 2025 rule change does not retroactively invalidate 2024 classifications. The audit view shows decisions against the rules-of-the-day.
- **Event-sourced audit trail:** every submission, every edit, every override is an immutable event with actor, timestamp, payload, and digital signature. Current state is a projection. Satisfies FCA contemporaneity + attributability.
- **Offline-first:** writes go to IndexedDB through a service worker queue. When connectivity returns, the queue drains to a central API. Last-write-wins is fine because each RM owns their own assessments (no concurrent editing). The UI shows an "unsynced" badge so the RM has visibility.
- **Multi-branch scale (4 → 15):** the front-end is already stateless and scales trivially. Backend would be a single regional API with branch as a tenancy attribute on every record, central audit store (append-only), and a reporting projection updated asynchronously. Nothing about the front-end changes between 4 and 15 branches.
- **PII:** `client_name`, income, and country are sensitive. In production the offline cache would be encrypted at rest (IndexedDB + Web Crypto) and cleared on logout.

## 4. Assumptions

- The CSV is treated as read-only historical data. The system represents itself as fixing the problem going forward; remediation of existing records is a compliance-officer-driven process surfaced by the remediation queue.
- The MEDIUM rule "annual_income > 500,000 AND source in {Inheritance, Gift, Other}" is interpreted as a *single conjunctive* rule (both must be true). The rules table renders ambiguously — I'm 90% sure this is right, but flagged as a stakeholder question.
- An empty string in `id_verification_date` means "not verified yet."
- Boolean fields are normalised case-insensitively (`TRUE`/`True`/`true` all parse as true).
- Submitting the form persists to localStorage only; the historical CSV is not mutated.

## 5. How I used AI

I used Claude (this assistant) to build the prototype. My process:

1. **Read the brief + scan the data first.** Before any code, I asked Claude to run the SENTINEL rules over the 46 records and report findings. This shaped the entire design — the 3 material breaches and 7 audit findings became the demo story.
2. **Architected the file layout myself**, then asked Claude to write each module in isolation: rules engine, CSV loader, then each component. I asked for the rules engine to be defined as a data structure (not if/else), because that's the architecture talking point.
3. **Reviewed the rules engine carefully** — this is the load-bearing piece. I verified by re-running the analysis in plain JavaScript against the generated TypeScript logic, confirming identical findings (3 mismatches, 3 missing RMs, 4 approved-without-ID).
4. **Skipped reviewing UI styling line by line.** Tailwind classes are easy to spot-check by running the app. I focused review on logic-bearing code.
5. **Caught one PostCSS warning** on the build (@import order in CSS) and fixed it before committing.

## 6. Quality approach

- **TypeScript strict mode** — `tsc --noEmit` clean, `npm run build` clean (no warnings).
- **Rules-engine cross-check** — verified the in-app classification produces the same 3 mismatches / 3 missing RMs / 4 approved-without-ID counts that an independent Python analysis of the CSV produced.
- **Manual walk of the three views**:
  - Intake: filling in a clean LOW-risk record stays LOW; ticking `pep_status` flips to HIGH with the trigger shown; submit disabled when required fields missing; submit creates a record visible in the audit view.
  - Audit: KPI banner shows `46 records · 3 material breaches · 7 audit findings · 78% compliant`. Filter "Material breaches only" shows exactly CLT-005, CLT-017, CLT-031.
  - Remediation: same three records appear at the top with specific recommended actions; missing-RM and missing-ID findings follow.
- **Known limitations** (in README): no auth, no real backend, no offline sync, no override workflow.
