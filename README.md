# SENTINEL Onboarding — Halcyon Capital Partners

Single-page web prototype for client onboarding risk assessment.
Built with React + TypeScript + Vite + Tailwind CSS.

## Run locally

```bash
npm install
npm run dev
```

Open the printed URL (typically <http://localhost:5173>).

**Requirements:** Node.js 18+ (tested on 20).

## What to click

Three tabs in the header, one per stakeholder persona from the brief:

1. **New assessment** (Relationship Manager) — fill the form. Watch the
   right-hand panel update the risk tier live as you change inputs. Tick
   "PEP status" to see the tier flip to HIGH with the triggered rule shown.
   The RM cannot pick the tier — it is computed.
2. **Audit view** (Internal Auditor) — KPI banner across the top, then every
   record from the CSV (plus any new submissions you made) with recorded vs
   computed risk side by side. Filter by branch or by "material breaches only."
3. **Remediation queue** (Head of Compliance) — only the broken records,
   prioritised by severity, each with a recommended action.

## Findings in the provided data

Running the SENTINEL rules engine over the 46 records in
`public/data/client_onboarding.csv` surfaces:

- **3 material breaches** — risk classification contradicts the rules engine:
  - `CLT-005` Marcus O'Brien (Mayfair) — PEP, recorded LOW, KYC APPROVED.
  - `CLT-017` Simon Hussain (Mayfair) — PEP AND Russian tax residence,
    recorded LOW, KYC APPROVED. The most material breach in the file.
  - `CLT-031` Laura Lambert (Manchester) — adverse media flag, recorded LOW,
    KYC APPROVED.
- **3 records with no relationship manager attributed** — fails the FCA
  "attributable" record-keeping requirement (`CLT-012`, `CLT-027`, `CLT-042`).
- **4 records APPROVED with no ID verification date** — fails KYC integrity
  (`CLT-009`, `CLT-023`, `CLT-031`, `CLT-039`).

These are the exact problems the new system is designed to prevent.

## Project layout

```
src/
  App.tsx                 # Shell, tabs, CSV load, localStorage persistence
  lib/
    rules.ts              # SENTINEL rules engine (data-driven) + audit checks
    csv.ts                # PapaParse loader with type normalisation
  components/
    IntakeForm.tsx        # RM intake with live risk panel
    AuditView.tsx         # Auditor table with KPIs and filters
    Remediation.tsx       # Compliance prioritised action queue
    RiskBadge.tsx
    LivePanel.tsx
public/
  data/client_onboarding.csv
```

## Known limitations

This is a 60-minute prototype focused on the core flow. Not implemented:

- **No authentication** — production would use RM SSO; submissions would carry
  a verified identity, not a typed name.
- **No real persistence** — new submissions go to `localStorage`. Production
  would write to an append-only event store via an authenticated API.
- **No offline sync** — production would queue writes in IndexedDB through a
  service worker and drain to the API when connectivity returns.
- **Hardcoded rules + country lists** — production would fetch rule
  definitions from a versioned, effective-dated config service; each
  assessment would be stamped with the active rules version.
- **No EDD sign-off workflow** — HIGH-risk clients display an EDD-required
  banner but the senior-compliance approval flow is out of scope.
- **No editing of historical records** — the remediation queue shows the work
  to be done; the doing is a separate workflow.
- **Sanctions list is static** — production would sync from HMT/OFSI on a
  defined cadence.

See `APPROACH.md` for the full design discussion.

## Documents in this repo

- `README.md` — this file
- `APPROACH.md` — problem understanding, stakeholder questions, technical
  approach, assumptions, AI usage, quality approach
