# GLP-1 Desk

*First-90-day refill continuity, payer scale gates, and starter pricing math.*

Live demo: [kvmadden.com/scale](https://kvmadden.com/scale/)

> **Archived, 12/8/2026.** This repository is read-only. The live desk is maintained in the kvmadden.com repo under `scale/`, which is now its only home. Lens 1 (the store Day-18 check) lives in [Therapy Start Desk](https://kvmadden.com/therapy-start/desk/), and Lens 3 (starter pricing) lives in the [Starter pricing model](https://kvmadden.com/pricing). /scale links to both. The code below is kept for history only and is not updated.

- **Lens 1 · Store Day-18 Continuity:** [kvmadden.com/scale/#continuity](https://kvmadden.com/scale/#continuity)
- **Lens 2 · Payer Scale Gate:** [kvmadden.com/scale/#scale-gate](https://kvmadden.com/scale/#scale-gate)
- **Lens 3 · Starter Pricing Math:** [kvmadden.com/scale/#pricing](https://kvmadden.com/scale/#pricing)

GLP-1 therapy breaks across three connected boundaries: the retail store counter on Day 28, the enterprise payer scale gate from 10 pilot stores to a national network, and the manufacturer self-pay starter step-up from `$349` to `$499`. **GLP-1 Desk** unites all three lenses in one deterministic workbench grounded in published persistence and pricing studies:

1. **Lens 1 · Store Day-18 Continuity (`#continuity`).** Interactive 28-day non-claim continuity queue across five store counter blockers (`Day-18 Titration Step Missing Rx`, `Starter-NDC PA Cliff`, `Savings Coupon Cap & RTPB Shock`, `Cold-Chain Fridge Stockout`, and `GI Tolerability Hold Check`), paired with FDA DailyMed titration and missed-dose rules for Wegovy, Zepbound, Ozempic, and Mounjaro.
2. **Lens 2 · Payer Scale Gate (`#scale-gate`).** Contrasts **Path A: Scale Manual Counter Chases Now** (`HOLD · REDESIGN WORKFLOW`) against **Path B: Gate Scale Behind Automated Day-18 Pre-Check & EHR/PA Readiness** (`GO · WAVE-1 SCALE`) on one interactive **Per-1,000-Starts Year-1 Margin Bridge**, alongside **Published Evidence**, the **3-Bucket Week-1 Data Ask**, and the **PM & Cutover Workbench** (dependency-weighted AI vs workflow ranker, RAID, single-Accountable RACI, 8-week replay, and 36-month multi-wave DCF schedule).
3. **Lens 3 · Starter Pricing Math (`#pricing`).** Interactive `$349` two-fill intro to `$499` usual-price fourth-fill manufacturer break-even calculator modeled on `625` monthly baseline starts and an `85%` sourced refill return (`Xu et al., Obesity 2025`), proving why **80% minimum Fill-3 return** and **9% maximum insurance switching** govern Year-1 payback (`+$258,478` base vs **`-$402,250` loss at `25%` switching**).

Screens are demos with fictional data where store workflow and pricing placeholders appear alongside cited public studies ([docs/METHODOLOGY.md](docs/METHODOLOGY.md)).

## Published evidence anchors

- **Samuels et al., *Diabetes, Obesity and Metabolism* (2025), `doi:10.1111/dom.70004` (`n = 2,306` at `$0` copay):** `14%` stopped at 3 months, `24%` at 6 months, `35%` at 9 months, and `50%` by 12 months. Only `12%` on semaglutide `2.4 mg` and `18%` on tirzepatide `15 mg` reached top labeled dose by fill 6, while persistent patients achieved `14.4%` median weight loss.
- **Blue Health Intelligence (May 2024) & Gasoyan et al., *Obesity* (2026):** `>30%` commercial drop-off within 4 weeks (`BHI`), and `47.6%` stop for cost plus `11.8%` for supply shortages versus `14.6%` for side effects (`Gasoyan`).
- **PHTI (Dec 2025), Prime Therapeutics (Apr 2026), Evernorth `EnReachRx` (May 2025) & CNBC/Marsh (Oct 2026):** Net annual drug spend is `$6,829` (semaglutide) to `$7,973` (tirzepatide) (`PHTI`), and 3-year real-world claims show `$0` medical-cost offset (`+$4,490` higher total cost, `Prime`). Honest scale economics rely on retained Year-1 pharmacy fills, reduced 14-day cold-chain return-to-stock reversals, and payer persistence fees inside `$65 to $100` PEPM employer weight-management wrap budgets.
- **Xu et al., *Obesity* (2025) (`n = 15,811` Wegovy starters), IQVIA (Feb 2026) & Novo Nordisk Annual Report (2025):** `76%`, `69%`, and `61%` remained on therapy in months 2, 3, and 4 (`85%` constant monthly return equivalent), while IQVIA 180-day tracking observed `121` cash-card days vs `154` commercial days across historical `$499` and `$349` self-pay price points.

## What is verified in tests

All `60` deterministic `node --test` assertions across `10` suites pass with zero external dependencies:

- **Unified 3-lens GLP-1 Desk suite (`tests/glp1-suite-lenses.test.mjs`)** verifying the 3-lens switcher, FDA DailyMed label rules and 6-clock Day-18 store continuity queue, and exact fourth-fill starter pricing break-evens (`80%` min Fill-3 return, `9%` max insurance switching, `+$258,478` base Year-1 contribution, and `-$402,250` Year-1 loss at `25%` switching).
- **Per-1,000-starts scale gate and published evidence (`tests/scale-gate.test.mjs`)** verifying `GO`, `HOLD`, and `STOP` transitions across Path A, Path B, and stress sliders, exact additive reconciliation of the per-1,000-starts margin bridge, and presence of all cited public study benchmarks and 3-bucket Week-1 data asks.
- **Executive ledger UI and editorial invariants (`tests/overview-and-editorial.test.mjs`)** verifying `#fbfbfa` warm-white ledger palette, `Fraunces` + `Plus Jakarta Sans` + `IBM Plex Mono` typography, 4 primary scale-gate sections, zero fictional health-system names, and preserved interactive control hooks.
- **CFO discounted cash flow and variance math (`tests/finance.test.mjs`)** verifying 36-month to 3-year cash-flow reconciliation, 9% hurdle NPV, payback interpolation, clinician overtime slot friction above 12.0 minutes, and exact additive bridge identity.
- **Matched-store DiD econometrics, Gross-to-Net 340B guard, and Bayesian EVPI/EVSI simulator (`src/engine/econometrics.js`, `tests/econometrics.test.mjs`)** verifying Difference-in-Differences point estimation with Liang-Zeger CR1 cluster-robust store standard errors, pre-intervention parallel-trends differential slope gating (`HOLD` on pre-trend divergence), Kish ICC `1 + (m - 1)*rho` Minimum Detectable Effect power math, WAC-to-Net biopharma Gross-to-Net reconciliation with 340B Medicaid duplicate-discount and federal copay-card exclusions, and seeded Monte Carlo Value-of-Information (`0 <= EVSI <= EVPI` and Expected Net Gain of Sampling) before enterprise capex commitment.
- **Dependency-weighted backlog sequencing (`tests/backlog.test.mjs`)** verifying naive vs readiness-adjusted priority ordering, quadratic provenance decay on unverified AI wrappers, and monotonic score lift as feeds clear.
- **PMO cutover, RAID, RACI, and CLI checks (`tests/governance.test.mjs`)** verifying immediate red cutover holds on open critical RAID items or stale-lab escapes, single-Accountable (`A`) RACI enforcement, and CLI text/JSON execution.
- **Public privacy, punctuation, glyph, and claim guards (`tests/public-guards.test.mjs`)** verifying zero real employer or colleague names, zero local filesystem paths, zero em dashes, zero prose semicolons, zero emoji, and zero CSS ellipsis truncation.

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
