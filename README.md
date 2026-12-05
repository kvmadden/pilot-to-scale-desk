# Pilot-to-Scale Desk

Live demo: [kvmadden.github.io/pilot-to-scale-desk](https://kvmadden.github.io/pilot-to-scale-desk/)

High-touch pharmacy pilots look strong across 10 hand-picked stores with dedicated project staff, then stall or lose money across an enterprise network. Published clinical and claims cohorts explain why: **50% of GLP-1 patients stop within 12 months even at `$0` copay** (`Samuels et al., Diabetes Obes Metab 2025`), **3-year claims show `$0` medical-cost offset** (`+$4,490` higher total cost, `Prime Therapeutics Apr 2026`), and manual counter chases on starter-dose prior-authorization cliffs collapse store bench staffing when volume multiplies.

Pilot-to-Scale Desk is an executive capital and stage-gate ledger structured around four plain-English executive questions:

1. **1 · Pitch & Scale Gate.** Contrasts **Path A: Scale Manual Counter Chases Now** (`HOLD · REDESIGN WORKFLOW`) against **Path B: Gate Scale Behind Automated Day-18 Pre-Check & EHR/PA Readiness** (`GO · WAVE-1 SCALE`) on one interactive **Per-1,000-Starts Year-1 Margin Bridge** with three plain-English sliders (`12-month patient persistence lift`, `Bench minutes per refill intervention`, and `Payer persistence fee per enrolled member-month`), clearly separating published baselines from illustrative unit inputs.
2. **2 · Published Evidence.** Visualizes named public GLP-1 persistence, discontinuation-driver, net drug spend, and payer wrap benchmarks (`Samuels et al. 2025`, `Blue Health Intelligence May 2024`, `Gasoyan et al. 2026`, `PHTI Dec 2025`, `Prime Therapeutics Apr 2026`, `Evernorth EnReachRx May 2025`, and `CNBC/Marsh Oct 2026`) with every figure placed directly next to its label and unit.
3. **3 · Week-1 Data Ask.** Breaks internal validation into three actionable buckets (`Likely already has` in Week-1 SQL and finance logs, `Could find` in partner and PBM contracts, and `Would have to pull` via store time-motion and a 25-vs-25 matched store-pair pilot over 12 weeks).
4. **4 · PM & Cutover Workbench.** Preserves the deterministic **dependency-weighted PM backlog ranker** (proving mathematically why building a generative AI prior-authorization drafter before HL7 lab provenance and RxNorm PA rules fails in store queues), alongside the **PMO RAID governance log**, **single-Accountable RACI matrix**, **8-week shadow replay (`1,840` encounters)**, and **36-month multi-wave DCF schedule**.

Screens are demos with fictional data where store workflow placeholders appear alongside cited public studies ([docs/METHODOLOGY.md](docs/METHODOLOGY.md)).

## Published evidence anchors

- **Samuels et al., *Diabetes, Obesity and Metabolism* (2025), `doi:10.1111/dom.70004` (`n = 2,306` at `$0` copay):** `14%` stopped at 3 months, `24%` at 6 months, `35%` at 9 months, and `50%` by 12 months. Only `12%` on semaglutide `2.4 mg` and `18%` on tirzepatide `15 mg` reached top labeled dose by fill 6, while persistent patients achieved `14.4%` median weight loss.
- **Blue Health Intelligence (May 2024) & Gasoyan et al., *Obesity* (2026):** `>30%` commercial drop-off within 4 weeks (`BHI`), and `47.6%` stop for cost plus `11.8%` for supply shortages versus `14.6%` for side effects (`Gasoyan`).
- **PHTI (Dec 2025), Prime Therapeutics (Apr 2026), Evernorth `EnReachRx` (May 2025) & CNBC/Marsh (Oct 2026):** Net annual drug spend is `$6,829` (semaglutide) to `$7,973` (tirzepatide) (`PHTI`), and 3-year real-world claims show `$0` medical-cost offset (`+$4,490` higher total cost, `Prime`). Honest scale economics rely on retained Year-1 pharmacy fills, reduced 14-day cold-chain return-to-stock reversals, and payer persistence fees inside `$65 to $100` PEPM employer weight-management wrap budgets.

## What is verified in tests

- **Per-1,000-starts scale gate and published evidence (`tests/scale-gate.test.mjs`)** verifying `GO`, `HOLD`, and `STOP` transitions across Path A, Path B, and stress sliders, exact additive reconciliation of the per-1,000-starts margin bridge, and presence of all cited public study benchmarks and 3-bucket Week-1 data asks.
- **Executive ledger UI and editorial invariants (`tests/overview-and-editorial.test.mjs`)** verifying `#fbfbfa` warm-white ledger palette, `Fraunces` + `Plus Jakarta Sans` + `IBM Plex Mono` typography, 4 primary top sections, zero fictional health-system names, and preserved interactive control hooks.
- **CFO discounted cash flow and variance math (`tests/finance.test.mjs`)** verifying 36-month to 3-year cash-flow reconciliation, 9% hurdle NPV, payback interpolation, clinician overtime slot friction above 12.0 minutes, and exact additive bridge identity.
- **Dependency-weighted backlog sequencing (`tests/backlog.test.mjs`)** verifying naive vs readiness-adjusted priority ordering, quadratic provenance decay on unverified AI wrappers, and monotonic score lift as feeds clear.
- **PMO cutover, RAID, RACI, and CLI checks (`tests/governance.test.mjs`)** verifying immediate red cutover holds on open critical RAID items or stale-lab escapes, single-Accountable (`A`) RACI enforcement, and CLI text/JSON execution.
- **Public privacy, punctuation, glyph, and claim guards (`tests/public-guards.test.mjs`)** verifying zero real employer or banned payer tokens, zero local filesystem paths, zero em dashes, zero prose semicolons, zero emoji, and zero CSS ellipsis truncation.

## Run locally

No external runtime dependencies are required on Node 20 or newer:

```bash
npm test
node ./bin/pilot-desk.mjs --all
node ./bin/pilot-desk.mjs --scenario wave1-remediated --json
npm run serve
```

## Copyright and reuse

This repository is copyright Kevin Madden, with all rights reserved and shared for viewing as portfolio work, and no license is granted to use, copy, or modify fixtures or source files.
