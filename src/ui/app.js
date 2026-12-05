// Interactive browser workbench for Pilot-to-Scale Desk.
// Connects CFO Business Case, PM Dependency Ranker, and PMO Cutover Governance on one state.

import {
  SCENARIO_PRESETS,
  LEVER_SPECS,
  PILOT_PLAN_ASSUMPTIONS,
  createInitialState,
  evaluateDeskState
} from '../engine/index.js';

const LENS_DEFS = [
  {
    id: 'cfo',
    title: 'Business case & variance',
    shortTitle: 'CFO business case'
  },
  {
    id: 'pm',
    title: 'Backlog & dependencies',
    shortTitle: 'PM backlog ranker'
  },
  {
    id: 'pmo',
    title: 'Delivery, RAID & cutover',
    shortTitle: 'PMO cutover gate'
  }
];

let appState = {
  ...createInitialState('month6-actuals'),
  activeLens: 'cfo',
  raidFilter: 'All'
};

const scenarioSelect = document.getElementById('scenario-select');
const lensTabsEl = document.getElementById('lens-tabs');
const decisionBannerEl = document.getElementById('decision-banner');
const viewRootEl = document.getElementById('view-root');

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatUsdCompact(usd, alwaysSign = true) {
  const sign = usd < 0 ? '-' : alwaysSign ? '+' : '';
  const abs = Math.abs(usd);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`;
  return `${sign}$${Math.round(abs)}`;
}

function gatePillClass(code) {
  if (code === 'scale' || code === 'go' || code === 'ready') return 'pill-ok';
  if (code === 'redesign' || code === 'conditional') return 'pill-warn';
  if (code === 'retire' || code === 'hold' || code === 'blocked') return 'pill-err';
  return 'pill-neutral';
}

function initScenarioPicker() {
  scenarioSelect.innerHTML = SCENARIO_PRESETS.map(
    (p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)}</option>`
  ).join('');

  scenarioSelect.addEventListener('change', (e) => {
    const nextPreset = createInitialState(e.target.value);
    appState = {
      ...appState,
      ...nextPreset
    };
    renderAll();
  });
}

function renderLensTabs(model) {
  const { finance, backlog, governance } = model;

  const pillByLens = {
    cfo: {
      text: finance.gate,
      cls: gatePillClass(finance.gateCode)
    },
    pm: {
      text: `${backlog.readyFeedCount} of ${backlog.totalFeedCount} feeds ready`,
      cls:
        backlog.readyFeedCount === backlog.totalFeedCount
          ? 'pill-ok'
          : backlog.readyFeedCount > 0
            ? 'pill-warn'
            : 'pill-err'
    },
    pmo: {
      text: governance.cutoverReady ? 'Go for Wave 1' : 'Hold cutover',
      cls: gatePillClass(governance.gateCode)
    }
  };

  lensTabsEl.innerHTML = LENS_DEFS.map((lens) => {
    const active = appState.activeLens === lens.id;
    const pill = pillByLens[lens.id];
    return `
      <button
        type="button"
        role="tab"
        class="lens-tab ${active ? 'is-active' : ''}"
        data-lens="${lens.id}"
        aria-selected="${active ? 'true' : 'false'}"
      >
        <span class="lens-tab-title">${escapeHtml(lens.title)}</span>
        <span class="lens-tab-short">${escapeHtml(lens.shortTitle)}</span>
        <span class="pill ${pill.cls}">${escapeHtml(pill.text)}</span>
      </button>
    `;
  }).join('');

  lensTabsEl.querySelectorAll('[data-lens]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.activeLens = btn.dataset.lens;
      renderAll();
    });
  });
}

function renderDecisionBanner(model) {
  const { finance, backlog, governance } = model;

  if (appState.activeLens === 'cfo') {
    const paybackText =
      finance.schedule.paybackMonths === null
        ? 'No payback'
        : `${finance.schedule.paybackMonths.toFixed(1)} mo`;
    const planPayback = `${finance.planComparison.planPaybackMonths.toFixed(1)} mo`;

    decisionBannerEl.innerHTML = `
      <div class="banner-copy">
        <span class="pill ${gatePillClass(finance.gateCode)}">CFO stage gate · ${escapeHtml(finance.gate)}</span>
        <h2 class="banner-headline">${escapeHtml(finance.headline)}</h2>
        <p class="banner-next">${escapeHtml(finance.nextMove)}</p>
      </div>
      <div class="banner-metrics">
        <div class="metric-cell">
          <span class="metric-label">3-year NPV (9% hurdle)</span>
          <span class="metric-value">${formatUsdCompact(finance.schedule.npv3YearUsd)}</span>
          <span class="metric-sub">Plan ${formatUsdCompact(finance.planComparison.planNpv3YearUsd)}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">3-year cumulative P&amp;L</span>
          <span class="metric-value">${formatUsdCompact(finance.schedule.cumulative3YearPnlUsd)}</span>
          <span class="metric-sub">Net of $2.10M staged capex</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Payback window</span>
          <span class="metric-value">${escapeHtml(paybackText)}</span>
          <span class="metric-sub">Plan ${escapeHtml(planPayback)} (cap 24.0 mo)</span>
        </div>
      </div>
    `;
    return;
  }

  if (appState.activeLens === 'pm') {
    const pillCls = backlog.blockedAiCount === 0 ? 'pill-ok' : 'pill-warn';
    const pillText =
      backlog.blockedAiCount === 0
        ? 'Product gate · All provenance feeds verified'
        : `Product gate · ${backlog.blockedAiCount} AI wrapper${backlog.blockedAiCount === 1 ? '' : 's'} held on provenance`;

    decisionBannerEl.innerHTML = `
      <div class="banner-copy">
        <span class="pill ${pillCls}">${escapeHtml(pillText)}</span>
        <h2 class="banner-headline">${escapeHtml(backlog.headline)}</h2>
        <p class="banner-next">${escapeHtml(backlog.nextMove)}</p>
      </div>
      <div class="banner-metrics">
        <div class="metric-cell">
          <span class="metric-label">Top build priority</span>
          <span class="metric-value">${escapeHtml(backlog.topPick.id)}</span>
          <span class="metric-sub">Score ${backlog.topPick.weightedScore.toFixed(1)} pts</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Verified upstream feeds</span>
          <span class="metric-value">${backlog.readyFeedCount} / ${backlog.totalFeedCount}</span>
          <span class="metric-sub">EHR, RxNorm, dispense, audit</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Matched-cohort lift</span>
          <span class="metric-value">+11.5 pts</span>
          <span class="metric-sub">18 pilot vs 18 control clinics</span>
        </div>
      </div>
    `;
    return;
  }

  decisionBannerEl.innerHTML = `
    <div class="banner-copy">
      <span class="pill ${gatePillClass(governance.gateCode)}">PMO cutover gate · ${escapeHtml(governance.gate)}</span>
      <h2 class="banner-headline">${escapeHtml(governance.headline)}</h2>
      <p class="banner-next">${escapeHtml(governance.nextMove)}</p>
    </div>
    <div class="banner-metrics">
      <div class="metric-cell">
        <span class="metric-label">Open critical blockers</span>
        <span class="metric-value">${governance.openCriticalCount}</span>
        <span class="metric-sub">0 required for Wave 1 launch</span>
      </div>
      <div class="metric-cell">
        <span class="metric-label">8-week shadow replay</span>
        <span class="metric-value">${governance.replay.meanAgreementPct.toFixed(1)}%</span>
        <span class="metric-sub">1,840 historical encounters</span>
      </div>
      <div class="metric-cell">
        <span class="metric-label">Safety &amp; RACI checks</span>
        <span class="metric-value">${4 - governance.failedSafetyCount} / 4</span>
        <span class="metric-sub">Renal labs, holds, sign-off, RACI</span>
      </div>
    </div>
  `;
}

function renderCfoView(model) {
  const { finance, footprint } = model;
  const { bridge, schedule, sensitivity, levers } = finance;

  const waveSteps = [
    {
      code: 'PILOT',
      name: `${footprint.pilotClinics} clinics / ${footprint.pilotPharmacies} pharmacies`,
      detail: '6-month baseline readout complete',
      pill: 'Complete',
      pillCls: 'pill-accent'
    },
    {
      code: 'WAVE 1',
      name: '60 clinics / 80 pharmacies',
      detail: 'Months 1 to 6 · $1.25M capex',
      pill: finance.gate,
      pillCls: gatePillClass(finance.gateCode)
    },
    {
      code: 'WAVE 2',
      name: '120 clinics / 160 pharmacies',
      detail: 'Months 7 to 12 · $0.85M capex',
      pill: 'Staged',
      pillCls: 'pill-neutral'
    },
    {
      code: 'SCALE',
      name: '180 clinics / 240 pharmacies',
      detail: 'Months 13 to 36 · Full network',
      pill: `${formatUsdCompact(schedule.fullScaleMonthly.netContributionUsd)}/mo`,
      pillCls: schedule.fullScaleMonthly.netContributionUsd > 0 ? 'pill-ok' : 'pill-err'
    }
  ];

  const waveHtml = waveSteps
    .map((st, idx) => {
      const arrow =
        idx < waveSteps.length - 1
          ? `<div class="flow-arrow flow-arrow-h" aria-hidden="true">→</div><div class="flow-arrow flow-arrow-v" aria-hidden="true">↓</div>`
          : '';
      return `
        <div class="flow-step">
          <div class="flow-step-top">
            <span class="flow-step-code">${escapeHtml(st.code)}</span>
            <span class="pill ${st.pillCls}">${escapeHtml(st.pill)}</span>
          </div>
          <div class="flow-step-name">${escapeHtml(st.name)}</div>
          <div class="flow-step-detail">${escapeHtml(st.detail)}</div>
        </div>
        ${arrow}
      `;
    })
    .join('');

  const maxBridgeAbs = Math.max(
    360_000,
    Math.abs(bridge.planMonthlyNetUsd),
    Math.abs(bridge.actualMonthlyNetUsd),
    ...bridge.steps.map((s) => Math.abs(s.deltaUsd))
  );

  const bridgeRows = [
    {
      name: 'Pilot plan monthly net contribution',
      detail: '180-clinic full-scale baseline',
      amount: bridge.planMonthlyNetUsd,
      fillCls: 'fill-anchor'
    },
    ...bridge.steps.map((st) => ({
      name: st.label,
      detail: `${st.actualDisplay} vs ${st.planDisplay} plan`,
      amount: st.deltaUsd,
      fillCls: st.deltaUsd >= 0 ? 'fill-pos' : 'fill-neg'
    })),
    {
      name: 'Simulated monthly net contribution',
      detail: 'Full-scale run rate before capex',
      amount: bridge.actualMonthlyNetUsd,
      fillCls: bridge.actualMonthlyNetUsd >= 0 ? 'fill-anchor' : 'fill-neg'
    }
  ];

  const maxSwing = Math.max(1, ...sensitivity.map((s) => s.swingUsd));

  const unitStrip = schedule.fullScaleMonthly;

  viewRootEl.innerHTML = `
    <section class="flow-card" aria-label="Staged capital deployment schedule">
      <div class="flow-header">
        <span class="flow-title">Staged capital deployment across Harborline Health</span>
        <span class="flow-caption">7,560 eligible cardiometabolic encounters/month at 180-clinic full scale</span>
      </div>
      <div class="flow-strip-4">${waveHtml}</div>
    </section>

    <div class="workspace-split stretch-pair">
      <section class="panel" aria-label="Operating assumptions">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Operating levers</h3>
            <p class="panel-sub">Adjust pilot assumptions to test 3-year P&amp;L, payback, and stage-gate thresholds.</p>
          </div>
        </div>

        <div class="lever-list" id="lever-list">
          ${LEVER_SPECS.map((spec) => {
            const val = levers[spec.key];
            const valText =
              spec.unit === 'min' ? `${val.toFixed(1)} min` : `${Math.round(val)}%`;
            const planText =
              spec.unit === 'min' ? `${spec.plan.toFixed(1)} min` : `${spec.plan}%`;
            return `
              <div class="lever-item">
                <div class="lever-top">
                  <label class="lever-label" for="slider-${spec.key}">${escapeHtml(spec.label)}</label>
                  <span class="lever-readout">
                    <span class="lever-val" id="val-${spec.key}">${escapeHtml(valText)}</span>
                    <span class="lever-plan">Plan ${escapeHtml(planText)}</span>
                  </span>
                </div>
                <input
                  id="slider-${spec.key}"
                  class="lever-slider"
                  type="range"
                  min="${spec.min}"
                  max="${spec.max}"
                  step="${spec.step}"
                  value="${val}"
                  data-lever="${spec.key}"
                >
                <p class="lever-note">${escapeHtml(spec.proofNote)}</p>
              </div>
            `;
          }).join('')}
        </div>

        <div class="btn-row panel-foot-push">
          <button type="button" class="btn-primary" id="btn-apply-wave1-levers">Apply remediated Wave 1 target</button>
          <button type="button" class="btn-ghost" id="btn-reset-m6-levers">Reset Month 6 actuals</button>
        </div>
      </section>

      <section class="panel" aria-label="Monthly variance bridge and run-rate funnel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Monthly assumptions-vs-actuals variance bridge</h3>
            <p class="panel-sub">Sequential full-scale run-rate bridge from Pilot Plan (${formatUsdCompact(bridge.planMonthlyNetUsd)}/mo) to current levers (${formatUsdCompact(bridge.actualMonthlyNetUsd)}/mo).</p>
          </div>
          <span class="pill ${bridge.totalVarianceUsd >= 0 ? 'pill-ok' : 'pill-err'}">
            Net delta ${formatUsdCompact(bridge.totalVarianceUsd)}/mo
          </span>
        </div>

        <div class="bridge-list">
          ${bridgeRows
            .map((row, idx) => {
              const widthPct = Math.max(4, Math.min(100, (Math.abs(row.amount) / maxBridgeAbs) * 100));
              const isEndpoint = idx === 0 || idx === bridgeRows.length - 1;
              const amtCls = isEndpoint
                ? ''
                : row.amount >= 0
                  ? 'amount-pos'
                  : 'amount-neg';
              return `
                <div class="bridge-row">
                  <div class="bridge-meta">
                    <div>
                      <span class="bridge-name">${escapeHtml(row.name)}</span>
                      <span class="bridge-detail">${escapeHtml(row.detail)}</span>
                    </div>
                    <span class="bridge-amount ${amtCls}">${formatUsdCompact(row.amount)}/mo</span>
                  </div>
                  <div class="bridge-track">
                    <div class="bridge-fill ${row.fillCls}" style="width: ${widthPct.toFixed(1)}%"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="funnel-strip panel-foot-push" aria-label="Full-scale monthly volume and unit economics">
          <div class="funnel-cell">
            <span class="funnel-label">Completed intakes/mo</span>
            <span class="funnel-val">${Math.round(unitStrip.completedEncounters).toLocaleString('en-US')}</span>
          </div>
          <div class="funnel-cell">
            <span class="funnel-label">Specialty starts/mo</span>
            <span class="funnel-val">${Math.round(unitStrip.initiatedStarts).toLocaleString('en-US')}</span>
          </div>
          <div class="funnel-cell">
            <span class="funnel-label">Blended margin/start</span>
            <span class="funnel-val">$${Math.round(unitStrip.blendedStartMarginUsd)}</span>
          </div>
          <div class="funnel-cell">
            <span class="funnel-label">Clinician labor/visit</span>
            <span class="funnel-val">$${unitStrip.laborPerEncounterUsd.toFixed(2)}</span>
          </div>
        </div>
      </section>
    </div>

    <div class="dual-panels stretch-pair">
      <section class="panel" aria-label="3-year NPV sensitivity ranking">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">3-year NPV sensitivity ranking</h3>
            <p class="panel-sub">Ranked impact of standardized operational swings around current assumptions.</p>
          </div>
        </div>
        <div class="sens-list">
          ${sensitivity
            .map((s) => {
              const pct = Math.max(8, (s.swingUsd / maxSwing) * 100);
              return `
                <div class="sens-row">
                  <div class="sens-top">
                    <span><span class="sens-rank">#${s.rank}</span>${escapeHtml(s.fullLabel)}</span>
                    <span class="sens-swing">${formatUsdCompact(s.swingUsd, false)} swing</span>
                  </div>
                  <div class="bridge-track">
                    <div class="bridge-fill fill-anchor" style="width: ${pct.toFixed(1)}%"></div>
                  </div>
                  <div class="sens-range">
                    Adverse (${escapeHtml(s.downsideLabel)}): ${formatUsdCompact(s.downsideDeltaUsd)} · Favorable (${escapeHtml(s.upsideLabel)}): ${formatUsdCompact(s.upsideDeltaUsd)}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>

      <section class="panel" aria-label="3-year P&L contribution schedule">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">3-year P&amp;L contribution schedule</h3>
            <p class="panel-sub">Staged ramp across Waves 1 and 2 into 180-clinic, 240-pharmacy steady state.</p>
          </div>
        </div>

        <div class="pnl-desktop-wrap">
          <table class="ledger-table">
            <thead>
              <tr>
                <th>Period</th>
                <th class="num">Gross margin</th>
                <th class="num">Ops, labor &amp; capex</th>
                <th class="num">Net cash flow</th>
              </tr>
            </thead>
            <tbody>
              ${schedule.years
                .map((yr) => {
                  const costs = -(yr.clinicianLaborUsd + yr.fixedOpsUsd + yr.capexUsd);
                  return `
                    <tr>
                      <td>${escapeHtml(yr.label)}</td>
                      <td class="num">${formatUsdCompact(yr.grossRevenueUsd, false)}</td>
                      <td class="num">${formatUsdCompact(costs)}</td>
                      <td class="num">${formatUsdCompact(yr.netCashFlowUsd)}</td>
                    </tr>
                  `;
                })
                .join('')}
              <tr class="ledger-total">
                <td>36-month total</td>
                <td class="num">${formatUsdCompact(
                  schedule.years.reduce((a, y) => a + y.grossRevenueUsd, 0),
                  false
                )}</td>
                <td class="num">${formatUsdCompact(
                  -schedule.years.reduce(
                    (a, y) => a + y.clinicianLaborUsd + y.fixedOpsUsd + y.capexUsd,
                    0
                  )
                )}</td>
                <td class="num">${formatUsdCompact(schedule.cumulative3YearPnlUsd)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pnl-mobile-list">
          ${schedule.years
            .map((yr) => {
              const costs = -(yr.clinicianLaborUsd + yr.fixedOpsUsd + yr.capexUsd);
              return `
                <div class="raci-mobile-card">
                  <div class="raid-title">${escapeHtml(yr.label)}</div>
                  <div class="mobile-kv-grid">
                    <div><div class="mobile-kv-label">Gross margin</div><div class="mono">${formatUsdCompact(yr.grossRevenueUsd, false)}</div></div>
                    <div><div class="mobile-kv-label">Ops, labor &amp; capex</div><div class="mono">${formatUsdCompact(costs)}</div></div>
                    <div><div class="mobile-kv-label">Net cash flow</div><div class="mono">${formatUsdCompact(yr.netCashFlowUsd)}</div></div>
                    <div><div class="mobile-kv-label">Discounted PV</div><div class="mono">${formatUsdCompact(yr.discountedCashFlowUsd)}</div></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="capital-note panel-foot-push">
          <span>Discount rate: <strong class="mono">9.0%</strong> annual</span>
          <span>Staged capex: <strong class="mono">$2.10M</strong> (M1 + M7)</span>
          <span>3-yr NPV: <strong class="mono">${formatUsdCompact(schedule.npv3YearUsd)}</strong></span>
        </div>
      </section>
    </div>

    <details class="method-drawer">
      <summary>How 3-year NPV, payback, and stage gates are calculated</summary>
      <div class="method-body">
        <p>
          Monthly cash flows across Waves 1, 2, and Full Scale are discounted at a 9.0% annual institutional hurdle rate. Blended contribution combines $38 intake care-management revenue per completed visit with $430 per value-based specialty start vs $135 per fee-for-service start, less $1.65/min clinician cost (+$0.45/min slot-overrun friction above 12.0 minutes), $535k/mo full-scale program ops, and $2.10M staged implementation capex.
        </p>
        <p>
          Stage-gate thresholds are deterministic: Scale requires 3-year NPV at or above +$1.50M, cumulative payback within 24.0 months, and clinician review at or below 12.0 minutes. Retire triggers immediately when steady-state full-scale monthly contribution is zero or negative, or 3-year NPV falls below -$2.20M. Intermediate states trigger Redesign Workflow.
        </p>
      </div>
    </details>
  `;

  viewRootEl.querySelectorAll('[data-lever]').forEach((input) => {
    input.addEventListener('input', (e) => {
      const key = e.target.dataset.lever;
      appState.levers = {
        ...appState.levers,
        [key]: Number(e.target.value)
      };
      updateCfoLiveAfterSlider();
    });
  });

  document.getElementById('btn-apply-wave1-levers')?.addEventListener('click', () => {
    const w1 = SCENARIO_PRESETS.find((p) => p.id === 'wave1-remediated');
    appState.levers = { ...w1.levers };
    renderAll();
  });

  document.getElementById('btn-reset-m6-levers')?.addEventListener('click', () => {
    const m6 = SCENARIO_PRESETS.find((p) => p.id === 'month6-actuals');
    appState.levers = { ...m6.levers };
    renderAll();
  });
}

function updateCfoLiveAfterSlider() {
  const activeElementId = document.activeElement?.id;
  renderAll();
  if (activeElementId) {
    document.getElementById(activeElementId)?.focus();
  }
}

function renderPmView(model) {
  const { backlog } = model;
  const allReady = backlog.readyFeedCount === backlog.totalFeedCount;

  viewRootEl.innerHTML = `
    <div class="workspace-split stretch-pair">
      <div class="column-stack">
        <section class="panel" aria-label="Upstream EHR and data provenance readiness">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Upstream data &amp; provenance feeds</h3>
              <p class="panel-sub">Toggle EHR and pharmacy feed verification to re-rank workflow foundations vs AI wrappers live.</p>
            </div>
          </div>

          <div class="dep-list">
            ${backlog.upstreamCatalog
              .map(
                (dep) => `
                <div class="dep-card ${dep.ready ? 'is-ready' : ''}">
                  <div class="dep-top">
                    <span class="dep-title">${escapeHtml(dep.shortLabel)}</span>
                    <span class="pill ${dep.ready ? 'pill-ok' : 'pill-warn'}">${dep.ready ? 'Verified' : 'Unverified'}</span>
                  </div>
                  <p class="dep-detail">${escapeHtml(dep.detail)}</p>
                  <div class="dep-foot">
                    <span class="dep-owner">Owner: ${escapeHtml(dep.owner)}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked="${dep.ready ? 'true' : 'false'}"
                      class="btn-inline"
                      data-dep-toggle="${escapeHtml(dep.id)}"
                    >
                      ${dep.ready ? 'Mark unverified' : 'Verify feed'}
                    </button>
                  </div>
                </div>
              `
              )
              .join('')}
          </div>

          <div class="btn-row">
            <button type="button" class="btn-primary" id="btn-toggle-all-deps">
              ${allReady ? 'Reset to Month 6 feed state' : 'Verify all 4 upstream feeds'}
            </button>
          </div>
        </section>

        <section class="panel panel-grow" aria-label="PRD problem statement and explicit non-goals">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">PRD scope &amp; explicit non-goals</h3>
              <p class="panel-sub">${escapeHtml(backlog.prd.problem)}</p>
            </div>
          </div>
          <ul class="nongoal-list">
            ${backlog.prd.nonGoals
              .map((ng) => `<li class="nongoal-item">${escapeHtml(ng)}</li>`)
              .join('')}
          </ul>
        </section>
      </div>

      <section class="panel" aria-label="Dependency-weighted product backlog">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Dependency-weighted backlog ranker</h3>
            <p class="panel-sub">Ranks candidate features by Impact / Effort adjusted for feed readiness and unverified-AI rework drag.</p>
          </div>
          <span class="pill pill-accent">${backlog.ranked.length} candidate epics</span>
        </div>

        <div class="backlog-list">
          ${backlog.ranked
            .map((item) => {
              let shiftText = '0 shift';
              let shiftCls = 'shift-flat';
              if (item.rankShift > 0) {
                shiftText = `↑ +${item.rankShift} rank`;
                shiftCls = 'shift-up';
              } else if (item.rankShift < 0) {
                shiftText = `↓ ${item.rankShift} rank`;
                shiftCls = 'shift-down';
              }

              const depPillsHtml =
                item.dependencyPills.length === 0
                  ? `<span class="pill pill-ok">Native EHR · 0 blockers</span>`
                  : item.dependencyPills
                      .map(
                        (dp) =>
                          `<span class="pill ${dp.ready ? 'pill-ok' : 'pill-err'}">${escapeHtml(dp.label)}</span>`
                      )
                      .join('');

              return `
                <article class="backlog-row ${item.rank === 1 ? 'is-top' : ''}">
                  <div class="backlog-rank-col">
                    <span class="rank-num">#${item.rank}</span>
                    <span class="rank-shift ${shiftCls}">${escapeHtml(shiftText)}</span>
                  </div>

                  <div class="backlog-main">
                    <div class="backlog-title-line">
                      <span class="backlog-id">${escapeHtml(item.id)}</span>
                      <span class="backlog-title">${escapeHtml(item.title)}</span>
                      <span class="pill ${item.category === 'ai_wrapper' ? 'pill-accent' : 'pill-neutral'}">${escapeHtml(item.categoryLabel)}</span>
                    </div>
                    <p class="backlog-rationale">${escapeHtml(item.rationale)}</p>
                  </div>

                  <div class="backlog-deps" aria-label="Required upstream feeds">
                    ${depPillsHtml}
                  </div>

                  <div class="backlog-score-col">
                    <span class="pill ${gatePillClass(item.statusCode)}">${escapeHtml(item.status)}</span>
                    <span class="score-line">
                      <span>${item.weightedScore.toFixed(1)} pts</span>
                      <span class="score-naive">(naive ${item.naiveScore.toFixed(1)})</span>
                    </span>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>

    <div class="dual-panels stretch-pair">
      <section class="panel cohort-table-wrap" aria-label="Matched-cohort pilot evaluation">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Matched-cohort pilot readout</h3>
            <p class="panel-sub">18 pilot clinics vs 18 propensity-matched Harborline control clinics over 6 months.</p>
          </div>
        </div>
        <div class="cohort-desktop-wrap">
          <table class="ledger-table">
            <thead>
              <tr>
                <th>Cohort measure</th>
                <th class="num">Pilot</th>
                <th class="num">Control</th>
                <th class="num">DiD delta</th>
                <th class="num">Scale gate</th>
              </tr>
            </thead>
            <tbody>
              ${backlog.prd.cohortComparison
                .map(
                  (row) => `
                  <tr>
                    <td>${escapeHtml(row.metric)}</td>
                    <td class="num">${escapeHtml(row.pilot)}</td>
                    <td class="num">${escapeHtml(row.matchedControl)}</td>
                    <td class="num">${escapeHtml(row.didLift)}</td>
                    <td class="num">${escapeHtml(row.targetAtScale)}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
        <div class="cohort-mobile-list">
          ${backlog.prd.cohortComparison
            .map(
              (row) => `
              <div class="raci-mobile-card">
                <div class="raid-title">${escapeHtml(row.metric)}</div>
                <div class="mobile-kv-grid">
                  <div><div class="mobile-kv-label">Pilot (18 sites)</div><div class="mono">${escapeHtml(row.pilot)}</div></div>
                  <div><div class="mobile-kv-label">Control (18 sites)</div><div class="mono">${escapeHtml(row.matchedControl)}</div></div>
                  <div><div class="mobile-kv-label">DiD delta</div><div class="mono">${escapeHtml(row.didLift)}</div></div>
                  <div><div class="mobile-kv-label">Scale gate</div><div class="mono">${escapeHtml(row.targetAtScale)}</div></div>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </section>

      <section class="panel" aria-label="PRD problem spec and clinical safety guardrails">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Clinical safety stop rules</h3>
            <p class="panel-sub">${escapeHtml(backlog.prd.targetOutcome)}</p>
          </div>
        </div>

        <ul class="guardrail-list">
          ${backlog.prd.safetyGuardrails
            .map(
              (g) => `
              <li class="guardrail-item">
                <div class="guardrail-top">
                  <span class="mono guardrail-code">${escapeHtml(g.id)}</span>
                  <span class="pill pill-accent">${escapeHtml(g.threshold)}</span>
                </div>
                <div class="guardrail-title">${escapeHtml(g.rule)}</div>
                <p class="guardrail-stop">Stop rule: ${escapeHtml(g.stopAction)}</p>
              </li>
            `
            )
            .join('')}
        </ul>
      </section>
    </div>

    <details class="method-drawer">
      <summary>How dependency-weighted backlog scoring penalizes fragile AI wrappers</summary>
      <div class="method-body">
        <p>
          Naive roadmap scoring divides Base Impact by Effort Weeks, placing generative summaries (#1, 26.6 pts) and PA drafters (#2, 21.3 pts) ahead of data plumbing. Dependency-weighted scoring multiplies naive ROI by feed readiness confidence and subtracts rework drag when required provenance feeds are missing.
        </p>
        <p>
          Deterministic workflow tools degrade predictably when an interface is pending, whereas generative clinical wrappers suffer quadratic readiness decay plus up to 6.5 points of verification rework penalty until HL7 lab recency and clinician audit telemetry are verified.
        </p>
      </div>
    </details>
  `;

  viewRootEl.querySelectorAll('[data-dep-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.depToggle;
      appState.dependencies = {
        ...appState.dependencies,
        [id]: !appState.dependencies[id]
      };
      renderAll();
    });
  });

  document.getElementById('btn-toggle-all-deps')?.addEventListener('click', () => {
    if (allReady) {
      const m6 = SCENARIO_PRESETS.find((p) => p.id === 'month6-actuals');
      appState.dependencies = { ...m6.dependencies };
    } else {
      appState.dependencies = {
        hl7LabProvenance: true,
        rxnormFormularySync: true,
        dispenseWebhook: true,
        auditTelemetry: true
      };
    }
    renderAll();
  });
}

function renderPmoView(model) {
  const { governance } = model;
  const filterTypes = ['All', 'Risk', 'Assumption', 'Issue', 'Decision'];

  const visibleRaid =
    appState.raidFilter === 'All'
      ? governance.raidRows
      : governance.raidRows.filter((r) => r.type === appState.raidFilter);

  const milestoneHtml = governance.milestones
    .map((m, idx) => {
      const pillCls =
        m.state === 'complete' || m.state === 'ready'
          ? 'pill-ok'
          : m.state === 'blocked' || m.state === 'hold'
            ? 'pill-err'
            : 'pill-neutral';
      const arrow =
        idx < governance.milestones.length - 1
          ? `<div class="flow-arrow flow-arrow-h" aria-hidden="true">→</div><div class="flow-arrow flow-arrow-v" aria-hidden="true">↓</div>`
          : '';
      return `
        <div class="flow-step">
          <div class="flow-step-top">
            <span class="flow-step-code">${escapeHtml(m.id)}</span>
            <span class="pill ${pillCls}">${escapeHtml(m.stateLabel)}</span>
          </div>
          <div class="flow-step-name">${escapeHtml(m.label)}</div>
          <div class="flow-step-detail">${escapeHtml(m.window)} · ${escapeHtml(m.owner)}</div>
        </div>
        ${arrow}
      `;
    })
    .join('');

  const roleCols = [
    { key: 'Clinical', label: 'Clinical', short: 'Clin' },
    { key: 'Product', label: 'Product', short: 'Prod' },
    { key: 'Engineering', label: 'Engineering', short: 'Eng' },
    { key: 'Compliance', label: 'Compliance', short: 'Comp' },
    { key: 'FieldOps', label: 'Field Ops', short: 'Ops' }
  ];

  viewRootEl.innerHTML = `
    <section class="flow-card" aria-label="Critical path milestone flow">
      <div class="flow-header">
        <span class="flow-title">Critical-path rollout milestones</span>
        <span class="flow-caption">Wave 1 activation holds automatically while any critical RAID blocker or replay escape remains open</span>
      </div>
      <div class="flow-strip-5">${milestoneHtml}</div>
    </section>

    <div class="workspace-split-pmo stretch-pair">
      <section class="panel" aria-label="Interactive RAID governance log">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">RAID governance log</h3>
            <p class="panel-sub">Risks, Assumptions, Issues, and Decisions governing Wave 1 activation.</p>
          </div>
          <button type="button" class="btn-primary" id="btn-clear-cutover">
            ${governance.cutoverReady ? 'Restore Month 6 holds' : 'Clear all Wave 1 blockers'}
          </button>
        </div>

        <div class="filter-bar" role="group" aria-label="Filter RAID log by category">
          ${filterTypes
            .map((ft) => {
              const count =
                ft === 'All'
                  ? governance.raidRows.length
                  : governance.raidRows.filter((r) => r.type === ft).length;
              const label = ft === 'All' ? `All (${count})` : `${ft}s (${count})`;
              return `
                <button
                  type="button"
                  class="filter-pill ${appState.raidFilter === ft ? 'is-active' : ''}"
                  data-raid-filter="${ft}"
                >
                  ${escapeHtml(label)}
                </button>
              `;
            })
            .join('')}
        </div>

        <div class="raid-list">
          ${visibleRaid
            .map((row) => {
              const sevCls =
                row.severity === 'critical'
                  ? row.status === 'open'
                    ? 'pill-err'
                    : 'pill-ok'
                  : row.severity === 'high'
                    ? 'pill-warn'
                    : 'pill-neutral';

              const canToggle = row.type !== 'Decision';
              const sevLabel = row.severity.charAt(0).toUpperCase() + row.severity.slice(1);
              const statusLabel =
                row.status === 'locked'
                  ? 'Locked'
                  : row.status === 'mitigated'
                    ? 'Mitigated'
                    : 'Open';

              return `
                <article class="raid-card ${row.isCriticalOpen ? 'is-critical-open' : ''}">
                  <div class="raid-top">
                    <div class="raid-badges">
                      <span class="mono">${escapeHtml(row.id)}</span>
                      <span class="pill pill-neutral">${escapeHtml(row.type)}</span>
                      <span class="pill ${sevCls}">${escapeHtml(sevLabel)} · ${escapeHtml(statusLabel)}</span>
                    </div>
                    ${
                      canToggle
                        ? `<button type="button" class="btn-inline" data-raid-toggle="${escapeHtml(row.id)}">
                            ${row.status === 'open' ? 'Mark mitigated' : 'Reopen item'}
                          </button>`
                        : ''
                    }
                  </div>
                  <div class="raid-title">${escapeHtml(row.title)}</div>
                  <p class="raid-copy">Mitigation: ${escapeHtml(row.mitigation)}</p>
                  <div class="raid-foot">
                    <span>Owner: ${escapeHtml(row.owner)}</span>
                    <span>Gate window: ${escapeHtml(row.dueWindow)}</span>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>

      <div class="column-stack">
        <section class="panel" aria-label="8-week shadow replay and clinical safety cutover checks">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">8-week shadow replay &amp; cutover checks</h3>
              <p class="panel-sub">1,840 de-identified historical encounters replayed against pharmacist and physician adjudication.</p>
            </div>
            <span class="pill ${governance.cutoverReady ? 'pill-ok' : 'pill-err'}">
              ${governance.cutoverReady ? 'Cutover green' : 'Cutover held'}
            </span>
          </div>

          <div class="replay-grid" aria-label="Weekly rule agreement W1 to W8">
            ${governance.replay.weeks
              .map((w) => {
                const barHeight = Math.round(((w.ruleAgreementPct - 95) / 5) * 100);
                return `
                  <div class="replay-col">
                    <span class="replay-pct">${w.ruleAgreementPct.toFixed(1)}%</span>
                    <div class="replay-bar-wrap">
                      <div class="replay-bar" style="height: ${Math.max(18, Math.min(100, barHeight))}%"></div>
                    </div>
                    <span class="replay-wk">${escapeHtml(w.week)}</span>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="safety-check-list">
            ${governance.safetyChecks
              .map((chk) => {
                let actionBtn = '';
                if (chk.id === 'stale-lab-zero') {
                  actionBtn = `<button type="button" class="btn-inline" data-safety-toggle="stale-lab">
                    ${chk.passed ? 'Simulate 3 escapes' : 'Verify 0 escapes'}
                  </button>`;
                } else if (chk.id === 'urgent-false-hold') {
                  actionBtn = `<button type="button" class="btn-inline" data-safety-toggle="false-hold">
                    ${chk.passed ? 'Simulate 1.4% holds' : 'Verify 0.4% holds'}
                  </button>`;
                } else if (chk.id === 'clinical-committee-signoff') {
                  actionBtn = `<button type="button" class="btn-inline" data-safety-toggle="signoff">
                    ${chk.passed ? 'Mark pending' : 'Record sign-off'}
                  </button>`;
                }

                return `
                  <div class="safety-row">
                    <div class="safety-info">
                      <span class="safety-name">${escapeHtml(chk.label)}</span>
                      <span class="safety-meta">Measured: ${escapeHtml(chk.measured)} · Gate rule: ${escapeHtml(chk.threshold)}</span>
                    </div>
                    <span class="pill ${chk.passed ? 'pill-ok' : 'pill-err'}">${chk.passed ? 'Pass' : 'Hold'}</span>
                    ${actionBtn}
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>

        <section class="panel panel-grow" aria-label="Cross-functional RACI matrix">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Cross-functional RACI governance</h3>
              <p class="panel-sub">Single Accountable (A) executive owner enforced across all five rollout streams.</p>
            </div>
            <span class="pill ${governance.raci.valid ? 'pill-ok' : 'pill-err'}">
              ${governance.raci.valid ? 'Single-A verified (5 / 5)' : 'RACI conflict'}
            </span>
          </div>

          <div class="raci-desktop-wrap">
            <table class="ledger-table raci-compact-table">
              <thead>
                <tr>
                  <th>Workstream</th>
                  ${roleCols.map((c) => `<th>${escapeHtml(c.short)}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${governance.raci.rows
                  .map(
                    (row) => `
                    <tr>
                      <td>${escapeHtml(row.workstream)}</td>
                      ${roleCols
                        .map((c) => {
                          const code = row[c.key];
                          const cls = code === 'A' ? 'is-a' : code === 'R' ? 'is-r' : '';
                          return `<td><span class="raci-badge ${cls}">${escapeHtml(code)}</span></td>`;
                        })
                        .join('')}
                    </tr>
                  `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div class="raci-mobile-list">
            ${governance.raci.rows
              .map(
                (row) => `
                <div class="raci-mobile-card">
                  <div class="raid-title">${escapeHtml(row.workstream)}</div>
                  <div class="raci-mobile-roles">
                    ${roleCols
                      .map((c) => {
                        const code = row[c.key];
                        const cls = code === 'A' ? 'pill-accent' : code === 'R' ? 'pill-ok' : 'pill-neutral';
                        return `<span class="pill ${cls}">${escapeHtml(c.label)}: ${escapeHtml(code)}</span>`;
                      })
                      .join('')}
                  </div>
                </div>
              `
              )
              .join('')}
          </div>
        </section>
      </div>
    </div>
  `;

  viewRootEl.querySelectorAll('[data-raid-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.raidFilter = btn.dataset.raidFilter;
      renderAll();
    });
  });

  viewRootEl.querySelectorAll('[data-raid-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.raidToggle;
      const cur = appState.raidStatuses[id] || 'open';
      appState.raidStatuses = {
        ...appState.raidStatuses,
        [id]: cur === 'open' ? 'mitigated' : 'open'
      };
      renderAll();
    });
  });

  viewRootEl.querySelectorAll('[data-safety-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.safetyToggle;
      if (kind === 'stale-lab') {
        appState.replaySafety = {
          ...appState.replaySafety,
          staleLabEscapes: appState.replaySafety.staleLabEscapes === 0 ? 3 : 0
        };
      } else if (kind === 'false-hold') {
        appState.replaySafety = {
          ...appState.replaySafety,
          urgentFalseHoldPct: appState.replaySafety.urgentFalseHoldPct <= 1.0 ? 1.4 : 0.4
        };
      } else if (kind === 'signoff') {
        appState.replaySafety = {
          ...appState.replaySafety,
          clinicianSignoffComplete: !appState.replaySafety.clinicianSignoffComplete
        };
      }
      renderAll();
    });
  });

  document.getElementById('btn-clear-cutover')?.addEventListener('click', () => {
    if (governance.cutoverReady) {
      const m6 = SCENARIO_PRESETS.find((p) => p.id === 'month6-actuals');
      appState.raidStatuses = { ...m6.raidStatuses };
      appState.replaySafety = { ...m6.replaySafety };
    } else {
      const w1 = SCENARIO_PRESETS.find((p) => p.id === 'wave1-remediated');
      appState.raidStatuses = { ...w1.raidStatuses };
      appState.replaySafety = { ...w1.replaySafety };
    }
    renderAll();
  });
}

function renderAll() {
  scenarioSelect.value = appState.presetId;
  const model = evaluateDeskState({
    ...appState,
    levers: appState.levers,
    dependencies: appState.dependencies,
    raidStatuses: appState.raidStatuses,
    replaySafety: appState.replaySafety
  });

  renderLensTabs(model);
  renderDecisionBanner(model);

  if (appState.activeLens === 'cfo') renderCfoView(model);
  else if (appState.activeLens === 'pm') renderPmView(model);
  else renderPmoView(model);
}

initScenarioPicker();
renderAll();
