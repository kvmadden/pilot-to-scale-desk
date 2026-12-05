# Pilot-to-Scale Desk

Live demo: [kvmadden.github.io/pilot-to-scale-desk](https://kvmadden.github.io/pilot-to-scale-desk/)

**The insight.** Multi-site clinical pilots rarely fail at scale because the clinical idea was wrong. They fail because an 18-clinic pilot masks unverified data plumbing, manual chart workarounds, and pharmacy handoff leakage that destroy unit margin and clinician capacity across 180 clinics. When teams rush generative AI summaries into clinic workflows before HL7 laboratory provenance and closed-loop dispense feeds are verified, clinician review minutes climb, 30-day therapy initiation stalls, and multi-million-dollar Wave 1 capital commitments go underwater.

**The tool.** An executive stage-gate workbench connecting **CFO P&L and variance governance**, **dependency-weighted product management**, and **PMO cutover readiness** across one synthetic regional rollout: **Harborline Health** (`18` pilot clinics scaling across `180` ambulatory clinics and `240` pharmacies). Every assumption slider, EHR feed switch, and RAID blocker updates one shared deterministic model in the browser and terminal.

Screens are demos with fictional data. Harborline Health, its clinics, pharmacies, cohorts, and financial schedules are synthetic ([docs/METHODOLOGY.md](docs/METHODOLOGY.md)).

## Three connected executive lenses

- **Business case & variance gate (`CFO View`).** Models a 36-month staged deployment (`Wave 1`: 60 clinics and $1.25M capex, `Wave 2`: 120 clinics and $0.85M capex, `Full scale`: 180 clinics and 240 pharmacies) discounted at a `9.0%` annual hurdle rate. Interactive levers for clinic intake completion, 30-day specialty pull-through, value-based reimbursement mix, and clinician encounter minutes compute live **3-year NPV**, **3-year cumulative P&L**, **interpolated payback months**, **lever sensitivity ranking**, and an **exact telescoping monthly variance bridge** that deterministically triggers **`Scale`**, **`Redesign Workflow`**, or **`Retire`**.
- **Product backlog & dependency ranker (`PM View`).** Pairs a structured PRD and **propensity-matched cohort readout** (`18` pilot vs `18` matched control clinics) with an interactive **dependency-weighted backlog ranker**. Under naive impact-over-effort scoring, three AI wrappers rank `#1`, `#2`, and `#3`. Toggling upstream readiness across **HL7 lab provenance**, **RxNorm formulary sync**, **240-pharmacy dispense webhooks**, and **clinician override audit logs** shows mathematically why deterministic workflow foundations lead until provenance feeds clear rework and hallucination penalties.
- **Program delivery, RAID & cutover (`PMO View`).** Connects a 5-stage critical-path milestone strip, an interactive **RAID governance log** (`Risks`, `Assumptions`, `Issues`, and `Decisions`), a verified **single-Accountable RACI matrix** (`Clinical`, `Product`, `Engineering`, `Compliance`, and `Field Ops`), and an **8-week historical shadow replay** (`1,840` encounters) into a deterministic **Go / Hold Wave 1 Cutover Gate** that turns red if a single critical blocker or renal safety escape is open.

## What's checked

- **CFO discounted cash flow and variance math** verifying 36-month to 3-year cash-flow reconciliation, 9% hurdle NPV, payback interpolation, clinician overtime slot friction above 12.0 minutes, exact additive bridge identity across arbitrary slider combinations, and `Scale` / `Redesign Workflow` / `Retire` transitions (`tests/finance.test.mjs`).
- **Dependency-weighted backlog sequencing** verifying naive vs readiness-adjusted priority ordering, quadratic provenance decay on unverified AI wrappers, monotonic score lift as feeds clear, and matched-cohort safety guardrails (`tests/backlog.test.mjs`).
- **PMO cutover, RAID, RACI, and CLI checks** verifying immediate red cutover holds on open critical RAID items or stale-lab escapes, single-Accountable (`A`) RACI enforcement with mutation tests, and CLI text/JSON execution (`tests/governance.test.mjs`).
- **Public privacy, punctuation, glyph, and claim guards** verifying zero real employer or payer names, zero local filesystem paths, zero em dashes, zero prose semicolons, zero emoji, zero unverified real-world outcome claims, and positive mutation controls (`tests/public-guards.test.mjs`).

## Proposed real-world validation plan

This repository models a synthetic health system and makes zero claims of measured production outcomes. Applying this governance framework on an actual delivery network requires prospective institutional evaluation:

1. **8-week retrospective shadow replay.** Replay de-identified historical cardiometabolic encounters and specialty referrals against deterministic lab-recency and packet rules before exposing clinic teams to automated checks. Require zero silent pass-throughs on expired (`>90` day) eGFR or potassium values and a false-hold rate at or below `1.0%` on urgent referrals.
2. **Propensity-matched cluster rollout.** Pair Wave 1 clinics against matched non-wave control clinics stratified by baseline cardiometabolic panel volume, payer mix, and staffing ratio to isolate true difference-in-differences lift in 30-day therapy initiation and clinician encounter duration.
3. **Monthly CFO variance reconciliation.** Reconcile actual clinic completion, 30-day specialty pull-through, payer attribution mix, and EHR timestamped encounter minutes against Wave 1 release gates before unlocking Wave 2 capital.

## What it can't do

- **It contains no real health-system financial or clinical outcome data.** Every site count, reimbursement figure, and replay metric belongs to the fictional `Harborline Health` scenario.
- **It is not a general ERP or Monte Carlo financial engine.** Cash flows are deterministic monthly schedules designed for transparent executive stage-gate inspection rather than stochastic simulation.
- **It does not connect to live EHR, pharmacy switch, or claims feeds.** Upstream readiness switches simulate verified vs unverified interface states so product sequencing trade-offs can be audited cleanly.

## Run it

No external runtime dependencies are required. Run on Node 20 or newer:

```bash
npm test                                                    # run all 32+ node --test suites and guards
node ./bin/pilot-desk.mjs --all                             # print CFO, PM, and PMO gates for all 3 presets
node ./bin/pilot-desk.mjs --scenario wave1-remediated --json
node ./bin/pilot-desk.mjs --completion 74 --pull-through 68 --mix 54 --minutes 9.5
npm run serve                                               # open the static web workbench locally
```

## Stack

Zero-dependency ES modules (`src/engine`), static browser workbench (`index.html`, `styles.css`, `src/ui/app.js`), Node CLI (`bin/pilot-desk.mjs`), and Node's built-in test runner (`node --test`).

## Copyright

Copyright Kevin Madden. All rights reserved. Shared for viewing as portfolio work. No license is granted to use, copy, or modify. All fixtures are fictional or synthetic.
