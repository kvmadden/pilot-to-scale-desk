# Pilot-to-Scale Desk

Live demo: [kvmadden.github.io/pilot-to-scale-desk](https://kvmadden.github.io/pilot-to-scale-desk/)

Multi-site clinical pilots rarely fail at scale because the clinical idea was wrong. They fail because an 18-clinic pilot masks unverified data plumbing, manual chart workarounds, and pharmacy handoff leakage that destroy unit margin and clinician capacity across 180 clinics. When teams rush generative AI summaries into clinic workflows before HL7 laboratory provenance and closed-loop dispense feeds are verified, clinician review minutes climb, 30-day therapy initiation stalls, and multi-million-dollar Wave 1 capital commitments go underwater.

Pilot-to-Scale Desk is an executive stage-gate workbench connecting **Overview synthesis**, **CFO P&L and variance governance**, **dependency-weighted product management**, and **PMO cutover readiness** across one synthetic regional rollout, **Harborline Health** (`18` pilot clinics scaling across `180` ambulatory clinics and `240` pharmacies). Every assumption slider, EHR feed switch, and RAID blocker updates one shared deterministic model in the browser and terminal.

Screens are demos with fictional data. Harborline Health, its clinics, pharmacies, cohorts, and financial schedules are synthetic ([docs/METHODOLOGY.md](docs/METHODOLOGY.md)).

## Four connected executive views

- **Overview (`Overview` tab).** Opens on the live monthly run-rate variance bridge comparing the 180-clinic pilot plan (`+$318k/mo`) through the four operating levers to the simulated run rate (`+$57k/mo` on Month 6 actuals), paired with live CFO, PM, and PMO gate status.
- **Business case & variance gate (`CFO business case` tab).** Models a 36-month staged deployment (`Wave 1`: 60 clinics and $1.25M capex, `Wave 2`: 120 clinics and $0.85M capex, `Full scale`: 180 clinics and 240 pharmacies) discounted at a `9.0%` annual hurdle rate. Interactive levers for clinic intake completion, 30-day specialty pull-through, value-based reimbursement mix, and clinician encounter minutes compute live **3-year NPV**, **3-year cumulative P&L**, **interpolated payback months**, **lever sensitivity ranking**, and an **exact telescoping monthly variance bridge** that deterministically triggers **`Scale`**, **`Redesign Workflow`**, or **`Retire`**.
- **Product backlog & dependency ranker (`PM backlog` tab).** Pairs a structured PRD and **propensity-matched cohort readout** (`18` pilot vs `18` matched control clinics) with an interactive **dependency-weighted backlog ranker**. Under naive impact-over-effort scoring, three AI wrappers rank first, second, and third ahead of workflow foundations. Toggling upstream readiness across **HL7 lab provenance**, **RxNorm formulary sync**, **240-pharmacy dispense webhooks**, and **clinician override audit logs** shows mathematically why deterministic workflow foundations lead until provenance feeds clear rework and hallucination penalties.
- **Program delivery, RAID & cutover (`PMO cutover` tab).** Connects a 5-stage critical-path milestone strip, an interactive **RAID governance log** (`Risks`, `Assumptions`, `Issues`, and `Decisions`), a verified **single-Accountable RACI matrix** (`Clinical`, `Product`, `Engineering`, `Compliance`, and `Field Ops`), and an **8-week historical shadow replay** (`1,840` encounters) into a deterministic **Go / Hold Wave 1 Cutover Gate** that turns red if a single critical blocker or renal safety escape is open.

## What is verified in tests

- **Overview and editorial contracts (`tests/overview-and-editorial.test.mjs`)** verifying dynamic Screen 1 headline, standfirst, and waterfall calculations across all presets, white paper theme enforcement without dark-mode overrides, native reading cursor, and preserved interactive control bindings.
- **CFO discounted cash flow and variance math (`tests/finance.test.mjs`)** verifying 36-month to 3-year cash-flow reconciliation, 9% hurdle NPV, payback interpolation, clinician overtime slot friction above 12.0 minutes, exact additive bridge identity across arbitrary slider combinations, and `Scale` / `Redesign Workflow` / `Retire` transitions.
- **Dependency-weighted backlog sequencing (`tests/backlog.test.mjs`)** verifying naive vs readiness-adjusted priority ordering, quadratic provenance decay on unverified AI wrappers, monotonic score lift as feeds clear, and matched-cohort safety guardrails.
- **PMO cutover, RAID, RACI, and CLI checks (`tests/governance.test.mjs`)** verifying immediate red cutover holds on open critical RAID items or stale-lab escapes, single-Accountable (`A`) RACI enforcement with mutation tests, and CLI text/JSON execution.
- **Public privacy, punctuation, glyph, and claim guards (`tests/public-guards.test.mjs`)** verifying zero real employer or payer names, zero local filesystem paths, zero em dashes, zero prose semicolons, zero emoji, zero unverified real-world outcome claims, and positive mutation controls.

## Proposed real-world validation plan

This repository models a synthetic health system and makes zero claims of measured production outcomes. Applying this governance framework on an actual delivery network requires prospective institutional evaluation:

1. **Eight-week retrospective shadow replay.** Replay de-identified historical cardiometabolic encounters and specialty referrals against deterministic lab-recency and packet rules before exposing clinic teams to automated checks, requiring zero silent pass-throughs on expired (`>90` day) eGFR or potassium values and a false-hold rate at or below `1.0%` on urgent referrals.
2. **Propensity-matched cluster rollout.** Pair Wave 1 clinics against matched non-wave control clinics stratified by baseline cardiometabolic panel volume, payer mix, and staffing ratio to isolate true difference-in-differences lift in 30-day therapy initiation and clinician encounter duration.
3. **Monthly CFO variance reconciliation.** Reconcile actual clinic completion, 30-day specialty pull-through, payer attribution mix, and EHR timestamped encounter minutes against Wave 1 release gates before releasing Wave 2 capital.

## Limitations and scope

- **No real health-system financial or clinical outcome data is included.** Every site count, reimbursement figure, and replay metric belongs to the fictional `Harborline Health` scenario.
- **Cash flows are deterministic schedules rather than stochastic simulations.** Monthly schedules are designed for transparent executive stage-gate inspection instead of general ERP accounting or Monte Carlo forecasting.
- **Upstream readiness switches simulate interface state.** The browser workbench does not connect to live EHR, pharmacy switch, or claims feeds, allowing product sequencing trade-offs to be audited safely offline.

## Run locally

No external runtime dependencies are required when running on Node 20 or newer:

```bash
npm test
node ./bin/pilot-desk.mjs --all
node ./bin/pilot-desk.mjs --scenario wave1-remediated --json
node ./bin/pilot-desk.mjs --completion 74 --pull-through 68 --mix 54 --minutes 9.5
npm run serve
```

## Architecture and stack

Zero-dependency ES modules (`src/engine`), static broadsheet browser workbench (`index.html`, `styles.css`, `src/ui/app.js`), Node CLI (`bin/pilot-desk.mjs`), and Node's built-in test runner (`node --test`).

## Copyright and reuse

This repository is copyright Kevin Madden, with all rights reserved and shared for viewing as portfolio work, and no license is granted to use, copy, or modify fictional or synthetic fixtures.
