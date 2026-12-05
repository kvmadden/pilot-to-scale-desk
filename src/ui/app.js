// Interactive browser workbench for Pilot-to-Scale Desk.
// Connects Overview synthesis, CFO Business Case, PM Dependency Ranker, and PMO Cutover Governance on one state.

import {
  SCENARIO_PRESETS,
  LEVER_SPECS,
  PILOT_PLAN_ASSUMPTIONS,
  createInitialState,
  evaluateDeskState
} from '../engine/index.js';

export const LENS_DEFS = [
  { id: 'overview', title: 'Overview' },
  { id: 'cfo', title: 'CFO business case' },
  { id: 'pm', title: 'PM backlog' },
  { id: 'pmo', title: 'PMO cutover' }
];

const COUNT_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four'];

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function formatUsdCompact(usd, alwaysSign = true) {
  const sign = usd < 0 ? '-' : alwaysSign ? '+' : '';
  const abs = Math.abs(usd);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`;
  return `${sign}$${Math.round(abs)}`;
}

export function gatePillClass(code) {
  if (code === 'scale' || code === 'go' || code === 'ready') return 'pill-ok';
  if (code === 'redesign' || code === 'conditional') return 'pill-warn';
  if (code === 'retire' || code === 'hold' || code === 'blocked') return 'pill-err';
  return 'pill-neutral';
}

export function buildOverviewModel(model) {
  const { finance, backlog, governance, footprint } = model;
  const { bridge, schedule, levers } = finance;
  const plan = PILOT_PLAN_ASSUMPTIONS;

  const negSteps = bridge.steps.filter((st) => st.deltaUsd < -500);
  const posSteps = bridge.steps.filter((st) => st.deltaUsd > 500);
  const deltaText = `${formatUsdCompact(bridge.totalVarianceUsd)}/mo`;

  let headlineHtml = '';
  let headlinePlain = '';
  if (Math.abs(bridge.totalVarianceUsd) < 500) {
    headlinePlain = 'Pilot levers match the 180-clinic financial plan';
    headlineHtml = `Pilot levers match the <em class="tone-accent">180-clinic financial plan</em>`;
  } else if (bridge.totalVarianceUsd > 0) {
    const liftWord = posSteps.length === 4 ? 'Four operating gains add' : 'Remediated levers add';
    headlinePlain = `${liftWord} ${deltaText} above the pilot plan`;
    headlineHtml = `${liftWord} <em class="tone-ok">${escapeHtml(deltaText)}</em> above the pilot plan`;
  } else if (negSteps.length > 0) {
    const countWord = COUNT_WORDS[negSteps.length] || String(negSteps.length);
    const verb = negSteps.length === 1 ? 'operating drag erases' : 'operating drags erase';
    headlinePlain = `${countWord} ${verb} ${deltaText} from the pilot plan`;
    headlineHtml = `${escapeHtml(countWord)} ${verb} <em class="tone-err">${escapeHtml(deltaText)}</em> from the pilot plan`;
  } else {
    headlinePlain = `Current assumptions trail the pilot plan by ${deltaText}`;
    headlineHtml = `Current assumptions trail the pilot plan by <em class="tone-err">${escapeHtml(deltaText)}</em>`;
  }

  const standfirstLead =
    `Intake completion at ${Math.round(levers.clinicCompletionPct)}% vs ${plan.clinicCompletionPct}% plan, ` +
    `${Math.round(levers.referralPullThroughPct)}% specialty pull-through vs ${plan.referralPullThroughPct}% plan, ` +
    `${Math.round(levers.reimbursementMixPct)}% value-based mix, and ${levers.clinicianMinutesPerEncounter.toFixed(1)} min clinician review ` +
    `set full-scale run rate at ${formatUsdCompact(bridge.actualMonthlyNetUsd)}/mo.`;

  const npvText = formatUsdCompact(schedule.npv3YearUsd);
  const unitPositive = schedule.fullScaleMonthly.netContributionUsd > 0;
  let standfirstVerdict = '';
  if (finance.gateCode === 'scale') {
    const paybackStr = schedule.paybackMonths !== null ? `${schedule.paybackMonths.toFixed(1)} months` : 'under 24 months';
    standfirstVerdict = `Three-year NPV reaches ${npvText} (${finance.gate}) with ${paybackStr} payback across ${footprint.fullScaleClinics} clinics and ${footprint.fullScalePharmacies} pharmacies.`;
  } else if (finance.gateCode === 'retire') {
    standfirstVerdict = `Three-year NPV drops to ${npvText} (${finance.gate}) as steady-state monthly unit margin turns negative before rollout capex.`;
  } else {
    standfirstVerdict = unitPositive
      ? `Three-year NPV drops to ${npvText} (${finance.gate}) even while steady-state unit margin stays positive at ${formatUsdCompact(schedule.fullScaleMonthly.netContributionUsd)}/mo.`
      : `Three-year NPV drops to ${npvText} (${finance.gate}) under current pilot drags.`;
  }

  const narrowLabelById = {
    completion: 'Clinic completion',
    pullThrough: '30-day pull-through',
    reimbursementMix: 'Value-based mix',
    clinicianTime: 'Clinician review'
  };

  const waterfallRows = [
    {
      id: 'plan',
      label: 'Pilot plan',
      narrowLabel: 'Pilot plan',
      sublabel: `${footprint.fullScaleClinics}-clinic baseline`,
      narrowSublabel: `${footprint.fullScaleClinics}-clinic plan`,
      start: 0,
      end: bridge.planMonthlyNetUsd,
      delta: bridge.planMonthlyNetUsd,
      kind: 'anchor',
      display: `${formatUsdCompact(bridge.planMonthlyNetUsd)}/mo`
    },
    ...bridge.steps.map((st) => ({
      id: st.id,
      label: st.label,
      narrowLabel: narrowLabelById[st.id] || st.label,
      sublabel: `${st.actualDisplay} vs ${st.planDisplay} plan`,
      narrowSublabel: `${st.actualDisplay.replace(' min', '')} vs ${st.planDisplay}`,
      start: st.runningTotalUsd - st.deltaUsd,
      end: st.runningTotalUsd,
      delta: st.deltaUsd,
      kind: st.deltaUsd >= 0 ? 'pos' : 'neg',
      display: formatUsdCompact(st.deltaUsd)
    })),
    {
      id: 'actual',
      label: 'Simulated run rate',
      narrowLabel: 'Simulated rate',
      sublabel: 'Monthly net before capex',
      narrowSublabel: 'Monthly net',
      start: 0,
      end: bridge.actualMonthlyNetUsd,
      delta: bridge.actualMonthlyNetUsd,
      kind: bridge.actualMonthlyNetUsd >= 0 ? 'anchor' : 'neg',
      display: `${formatUsdCompact(bridge.actualMonthlyNetUsd)}/mo`
    }
  ];

  const paybackSummary =
    schedule.paybackMonths === null
      ? 'No payback in 36 mo'
      : `${schedule.paybackMonths.toFixed(1)} mo payback`;

  return {
    headlineHtml,
    headlinePlain,
    standfirstLead,
    standfirstVerdict,
    waterfallRows,
    replayAgreementPct: governance.replay.meanAgreementPct.toFixed(1),
    paybackSummary,
    npvText
  };
}

let appState = {
  ...createInitialState('month6-actuals'),
  activeLens: 'overview',
  raidFilter: 'All'
};

function isNarrowViewport() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(max-width: 640px)').matches;
}

export function computeWaterfallTicks(domainMin, domainMax, xFn, minPixelGap = 48) {
  const kept = [0];
  const candidates = [];
  if (domainMax > 0) candidates.push(domainMax);
  if (domainMin < 0) candidates.push(domainMin);

  for (const cand of candidates) {
    const cx = xFn(cand);
    const tooClose = kept.some((k) => Math.abs(xFn(k) - cx) < minPixelGap);
    if (!tooClose) kept.push(cand);
  }
  return kept.sort((a, b) => a - b);
}

export function renderWaterfallSvg(rows, narrow) {
  const values = [0, ...rows.flatMap((r) => [r.start, r.end])];
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(100_000, rawMax - rawMin);
  const domainMin = rawMin < 0 ? rawMin - span * 0.04 : 0;
  const domainMax = rawMax > 0 ? rawMax + span * 0.04 : 0;
  const domainSpan = Math.max(1, domainMax - domainMin);

  if (narrow) {
    const W = 358;
    const labelEnd = 114;
    const plotLeft = 178;
    const plotRight = 296;
    const plotWidth = plotRight - plotLeft;
    const x = (v) => plotLeft + ((v - domainMin) / domainSpan) * plotWidth;
    const T = 24;
    const rowH = 52;
    const H = T + rows.length * rowH + 6;

    const gridTicks = computeWaterfallTicks(domainMin, domainMax, x, 48);

    const barsHtml = rows
      .map((row, idx) => {
        const y = T + idx * rowH;
        const barY = y + 14;
        const barH = 20;
        const x1 = x(Math.min(row.start, row.end));
        const x2 = x(Math.max(row.start, row.end));
        const barW = Math.max(4, x2 - x1);
        const cls = row.kind === 'anchor' ? 'wf-bar-anchor' : row.kind === 'pos' ? 'wf-bar-pos' : 'wf-bar-neg';
        const valCls = row.kind === 'anchor' ? 'is-anchor' : row.kind === 'pos' ? 'is-pos' : 'is-neg';
        const zeroX = x(0);
        const placeLeft = row.delta < 0;
        const textVal = placeLeft && row.id === 'actual' ? formatUsdCompact(row.end) : row.display;
        const estWidth = textVal.length * 6.8 + 4;
        const crossesZeroFromRight = placeLeft && x1 >= zeroX && x1 - estWidth - 8 < zeroX;

        let textX = placeLeft ? x1 - 6 : x2 + 6;
        let anchor = placeLeft ? 'end' : 'start';
        let insideClass = '';

        if (crossesZeroFromRight) {
          if (x2 + estWidth + 8 <= W) {
            textX = x2 + 6;
            anchor = 'start';
          } else if (barW >= estWidth + 12) {
            textX = x1 + 8;
            anchor = 'start';
            insideClass = 'is-inside';
          }
        }

        let connector = '';
        if (idx < rows.length - 1) {
          const cx = x(row.end);
          connector = `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${barY + barH}" y2="${y + rowH + 14}" class="wf-connector" />`;
        }

        const narrowLabel = row.narrowLabel || row.label;
        const narrowSub = row.narrowSublabel || row.sublabel;

        return `
          <g>
            ${idx > 0 ? `<line x1="0" x2="${W}" y1="${y}" y2="${y}" class="wf-row-rule" />` : ''}
            <text x="0" y="${y + 20}" class="wf-label wf-label-sm">${escapeHtml(narrowLabel)}</text>
            <text x="0" y="${y + 35}" class="wf-sublabel wf-sublabel-sm">${escapeHtml(narrowSub)}</text>
            ${connector}
            <rect x="${x1.toFixed(1)}" y="${barY}" width="${barW.toFixed(1)}" height="${barH}" class="${cls}" />
            <text x="${textX.toFixed(1)}" y="${barY + 14}" text-anchor="${anchor}" class="wf-val wf-val-sm ${valCls} ${insideClass}">${escapeHtml(textVal)}</text>
          </g>
        `;
      })
      .join('');

    return `
      <svg viewBox="0 0 ${W} ${H}" class="waterfall-svg" role="img" aria-label="Monthly run-rate variance bridge from pilot plan to simulated run rate" data-label-end="${labelEnd}">
        ${gridTicks
          .map((t) => {
            const tx = x(t);
            const label = t === 0 ? '$0' : formatUsdCompact(t);
            return `<line x1="${tx.toFixed(1)}" x2="${tx.toFixed(1)}" y1="${T - 4}" y2="${H}" class="${t === 0 ? 'wf-zero' : 'wf-grid'}" />
                    <text x="${tx.toFixed(1)}" y="14" text-anchor="middle" class="wf-tick">${escapeHtml(label)}</text>`;
          })
          .join('')}
        ${barsHtml}
      </svg>
    `;
  }

  const W = 680;
  const labelEnd = 226;
  const plotLeft = 298;
  const plotRight = 604;
  const plotWidth = plotRight - plotLeft;
  const x = (v) => plotLeft + ((v - domainMin) / domainSpan) * plotWidth;
  const T = 26;
  const rowH = 54;
  const H = T + rows.length * rowH + 8;

  const ticks = computeWaterfallTicks(domainMin, domainMax, x, 56);

  const barsHtml = rows
    .map((row, idx) => {
      const y = T + idx * rowH;
      const barY = y + 14;
      const barH = 22;
      const x1 = x(Math.min(row.start, row.end));
      const x2 = x(Math.max(row.start, row.end));
      const barW = Math.max(4, x2 - x1);
      const cls = row.kind === 'anchor' ? 'wf-bar-anchor' : row.kind === 'pos' ? 'wf-bar-pos' : 'wf-bar-neg';
      const valCls = row.kind === 'anchor' ? 'is-anchor' : row.kind === 'pos' ? 'is-pos' : 'is-neg';
      const placeLeft = row.delta < 0;
      const textX = placeLeft ? x1 - 8 : x2 + 8;
      const anchor = placeLeft ? 'end' : 'start';

      let connector = '';
      if (idx < rows.length - 1) {
        const cx = x(row.end);
        connector = `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${barY + barH}" y2="${y + rowH + 14}" class="wf-connector" />`;
      }

      return `
        <g>
          ${idx > 0 ? `<line x1="0" x2="${W}" y1="${y}" y2="${y}" class="wf-row-rule" />` : ''}
          <text x="0" y="${y + 21}" class="wf-label">${escapeHtml(row.label)}</text>
          <text x="0" y="${y + 38}" class="wf-sublabel">${escapeHtml(row.sublabel)}</text>
          ${connector}
          <rect x="${x1.toFixed(1)}" y="${barY}" width="${barW.toFixed(1)}" height="${barH}" class="${cls}" />
          <text x="${textX.toFixed(1)}" y="${barY + 15}" text-anchor="${anchor}" class="wf-val ${valCls}">${escapeHtml(row.display)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${W} ${H}" class="waterfall-svg" role="img" aria-label="Monthly run-rate variance bridge from pilot plan to simulated run rate" data-label-end="${labelEnd}">
      ${ticks
        .map((t) => {
          const tx = x(t);
          const label = t === 0 ? '$0' : formatUsdCompact(t);
          return `<line x1="${tx.toFixed(1)}" x2="${tx.toFixed(1)}" y1="${T - 4}" y2="${H}" class="${t === 0 ? 'wf-zero' : 'wf-grid'}" />
                  <text x="${tx.toFixed(1)}" y="15" text-anchor="middle" class="wf-tick">${escapeHtml(label)}</text>`;
        })
        .join('')}
      ${barsHtml}
    </svg>
  `;
}

function renderOverviewView(model, viewRootEl) {
  const { finance, backlog, governance, footprint } = model;
  const ov = buildOverviewModel(model);
  const narrow = isNarrowViewport();
  const waterfallSvg = renderWaterfallSvg(ov.waterfallRows, narrow);

  viewRootEl.innerHTML = `
    <section class="overview-open" aria-label="Executive pilot-to-scale finding">
      <div class="overview-copy">
        <p class="overview-kicker">${escapeHtml(footprint.systemName)} <span>· ${footprint.fullScaleClinics} clinics, ${footprint.fullScalePharmacies} pharmacies</span></p>
        <h1 class="overview-headline">${ov.headlineHtml}</h1>
        <p class="overview-standfirst">${escapeHtml(ov.standfirstLead)}</p>
        <p class="overview-standfirst-sub">${escapeHtml(ov.standfirstVerdict)}</p>
        <div class="overview-actions">
          <button type="button" class="cta-primary" id="btn-overview-cfo" data-goto-lens="cfo">Test operating levers</button>
          <button type="button" class="cta-link" id="link-overview-pm" data-goto-lens="pm">Check PM dependency gate</button>
        </div>
      </div>

      <figure class="overview-figure">
        <figcaption class="figure-head">
          <div>
            <strong class="figure-title">Monthly run-rate variance bridge from pilot plan to current levers</strong>
            <span class="figure-sub">Sequential full-scale contribution before capex (${formatUsdCompact(finance.bridge.planMonthlyNetUsd)}/mo plan to ${formatUsdCompact(finance.bridge.actualMonthlyNetUsd)}/mo simulated)</span>
          </div>
        </figcaption>
        <div class="waterfall-wrap">${waterfallSvg}</div>
        <div class="figure-footnote">
          <span>${footprint.fullScaleClinics} clinics, ${footprint.fullScalePharmacies} pharmacies, 9.0% annual hurdle, $2.10M staged capex.</span>
          <span>Net variance: <strong class="mono">${escapeHtml(formatUsdCompact(finance.bridge.totalVarianceUsd))}/mo</strong></span>
        </div>
      </figure>
    </section>

    <section class="overview-gates" aria-label="Stage-gate status across CFO, PM, and PMO">
      <article class="gate-col">
        <div class="gate-col-head">
          <span class="gate-col-kicker">CFO business case</span>
          <span class="pill ${gatePillClass(finance.gateCode)}">${escapeHtml(finance.gate)}</span>
        </div>
        <div class="gate-col-stat mono">${escapeHtml(ov.npvText)} NPV</div>
        <p class="gate-col-copy">${escapeHtml(ov.paybackSummary)} against a 24.0-month cap and $1.50M hurdle across 36 months.</p>
        <button type="button" class="gate-col-link" data-goto-lens="cfo">Open CFO business case →</button>
      </article>

      <article class="gate-col">
        <div class="gate-col-head">
          <span class="gate-col-kicker">PM backlog</span>
          <span class="pill ${backlog.blockedAiCount === 0 ? 'pill-ok' : 'pill-warn'}">${backlog.readyFeedCount} of ${backlog.totalFeedCount} feeds verified</span>
        </div>
        <div class="gate-col-stat">${escapeHtml(backlog.topPick.id)} leads</div>
        <p class="gate-col-copy">${escapeHtml(backlog.topPick.title)} ranks first while ${backlog.blockedAiCount} AI ${backlog.blockedAiCount === 1 ? 'wrapper stays' : 'wrappers stay'} held on provenance.</p>
        <button type="button" class="gate-col-link" data-goto-lens="pm">Check PM dependency gate →</button>
      </article>

      <article class="gate-col">
        <div class="gate-col-head">
          <span class="gate-col-kicker">PMO cutover</span>
          <span class="pill ${gatePillClass(governance.gateCode)}">${escapeHtml(governance.gate)}</span>
        </div>
        <div class="gate-col-stat mono">${escapeHtml(ov.replayAgreementPct)}% replay agreement</div>
        <p class="gate-col-copy">${governance.openCriticalCount} critical RAID ${governance.openCriticalCount === 1 ? 'blocker' : 'blockers'} and ${governance.failedSafetyCount} failed safety ${governance.failedSafetyCount === 1 ? 'check' : 'checks'} across 1,840 encounters.</p>
        <button type="button" class="gate-col-link" data-goto-lens="pmo">Inspect PMO cutover →</button>
      </article>
    </section>
  `;

  viewRootEl.querySelectorAll('[data-goto-lens]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.activeLens = btn.dataset.gotoLens;
      renderAll();
      if (typeof window !== 'undefined' && window.scrollTo) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    });
  });
}

function renderLensTabs(model, lensTabsEl) {
  lensTabsEl.innerHTML = LENS_DEFS.map((lens) => {
    const active = appState.activeLens === lens.id;
    return `
      <button
        type="button"
        role="tab"
        class="mast-tab ${active ? 'is-active' : ''}"
        data-lens="${lens.id}"
        aria-selected="${active ? 'true' : 'false'}"
      >${escapeHtml(lens.title)}</button>
    `;
  }).join('');

  lensTabsEl.querySelectorAll('[data-lens]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.activeLens = btn.dataset.lens;
      renderAll();
      if (typeof window !== 'undefined' && window.scrollTo) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    });
  });
}

function renderDecisionBanner(model, decisionBannerEl) {
  if (appState.activeLens === 'overview') {
    decisionBannerEl.hidden = true;
    decisionBannerEl.innerHTML = '';
    return;
  }

  decisionBannerEl.hidden = false;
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
          <span class="metric-value ${finance.schedule.paybackMonths === null ? 'metric-value-text' : ''}">${escapeHtml(paybackText)}</span>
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

function renderCfoView(model, viewRootEl) {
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
      <section class="panel panel-lead" aria-label="Operating assumptions">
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

      <section class="panel panel-lead" aria-label="Monthly variance bridge and run-rate funnel">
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
                    <span><span class="sens-rank">Rank ${s.rank}</span>${escapeHtml(s.fullLabel)}</span>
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

function renderPmView(model, viewRootEl) {
  const { backlog } = model;
  const allReady = backlog.readyFeedCount === backlog.totalFeedCount;

  viewRootEl.innerHTML = `
    <div class="workspace-split stretch-pair">
      <div class="column-stack">
        <section class="panel panel-lead" aria-label="Upstream EHR and data provenance readiness">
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

      <section class="panel panel-lead" aria-label="Dependency-weighted product backlog">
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

              const depTagsHtml =
                item.dependencyPills.length === 0
                  ? `<span class="meta-dep is-ok">Native EHR (0 blockers)</span>`
                  : item.dependencyPills
                      .map(
                        (dp) =>
                          `<span class="meta-dep ${dp.ready ? 'is-ok' : 'is-missing'}">${escapeHtml(dp.label)}${dp.ready ? '' : ' (pending)'}</span>`
                      )
                      .join('');

              return `
                <article class="backlog-row ${item.rank === 1 ? 'is-top' : ''}">
                  <div class="backlog-rank-col">
                    <span class="rank-num">Rank ${item.rank}</span>
                    <span class="rank-shift ${shiftCls}">${escapeHtml(shiftText)}</span>
                  </div>

                  <div class="backlog-main">
                    <div class="backlog-header-line">
                      <div class="backlog-title-group">
                        <span class="backlog-id">${escapeHtml(item.id)}</span>
                        <span class="backlog-title">${escapeHtml(item.title)}</span>
                        <span class="meta-tag ${item.category === 'ai_wrapper' ? 'is-ai' : ''}">${escapeHtml(item.categoryLabel)}</span>
                      </div>
                      <div class="backlog-status-group">
                        <span class="pill ${gatePillClass(item.statusCode)}">${escapeHtml(item.status)}</span>
                        <span class="score-line">
                          <span>${item.weightedScore.toFixed(1)} pts</span>
                          <span class="score-naive">(naive ${item.naiveScore.toFixed(1)})</span>
                        </span>
                      </div>
                    </div>
                    <p class="backlog-rationale">${escapeHtml(item.rationale)}</p>
                    <div class="backlog-deps-line" aria-label="Required upstream feeds">
                      <span class="backlog-deps-label">Feeds:</span>
                      ${depTagsHtml}
                    </div>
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
          Naive roadmap scoring divides Base Impact by Effort Weeks, placing generative summaries (Rank 1, 26.6 pts) and PA drafters (Rank 2, 21.3 pts) ahead of data plumbing. Dependency-weighted scoring multiplies naive ROI by feed readiness confidence and subtracts rework drag when required provenance feeds are missing.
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

function renderPmoView(model, viewRootEl) {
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
      <section class="panel panel-lead" aria-label="Interactive RAID governance log">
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
                    <div class="raid-id-group">
                      <span class="mono raid-id">${escapeHtml(row.id)}</span>
                      <span class="meta-tag">${escapeHtml(row.type)}</span>
                    </div>
                    <span class="pill ${sevCls}">${escapeHtml(sevLabel)} · ${escapeHtml(statusLabel)}</span>
                  </div>
                  <div class="raid-title">${escapeHtml(row.title)}</div>
                  <p class="raid-copy">Mitigation: ${escapeHtml(row.mitigation)}</p>
                  <div class="raid-foot">
                    <span class="raid-meta">Owner: ${escapeHtml(row.owner)} · Gate window: ${escapeHtml(row.dueWindow)}</span>
                    ${
                      canToggle
                        ? `<button type="button" class="btn-inline" data-raid-toggle="${escapeHtml(row.id)}">
                            ${row.status === 'open' ? 'Mark mitigated' : 'Reopen item'}
                          </button>`
                        : ''
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>

      <div class="column-stack">
        <section class="panel panel-lead" aria-label="8-week shadow replay and clinical safety cutover checks">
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
                    <div class="safety-top">
                      <div class="safety-info">
                        <span class="safety-name">${escapeHtml(chk.label)}</span>
                        <span class="safety-meta">Measured: ${escapeHtml(chk.measured)} · Gate rule: ${escapeHtml(chk.threshold)}</span>
                      </div>
                      <span class="pill ${chk.passed ? 'pill-ok' : 'pill-err'}">${chk.passed ? 'Pass' : 'Hold'}</span>
                    </div>
                    ${actionBtn ? `<div class="safety-foot">${actionBtn}</div>` : ''}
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
  const scenarioSelect = document.getElementById('scenario-select');
  const lensTabsEl = document.getElementById('lens-tabs');
  const decisionBannerEl = document.getElementById('decision-banner');
  const viewRootEl = document.getElementById('view-root');
  if (!scenarioSelect || !lensTabsEl || !decisionBannerEl || !viewRootEl) return;

  scenarioSelect.value = appState.presetId;
  const model = evaluateDeskState({
    ...appState,
    levers: appState.levers,
    dependencies: appState.dependencies,
    raidStatuses: appState.raidStatuses,
    replaySafety: appState.replaySafety
  });

  renderLensTabs(model, lensTabsEl);
  renderDecisionBanner(model, decisionBannerEl);

  if (appState.activeLens === 'overview') renderOverviewView(model, viewRootEl);
  else if (appState.activeLens === 'cfo') renderCfoView(model, viewRootEl);
  else if (appState.activeLens === 'pm') renderPmView(model, viewRootEl);
  else renderPmoView(model, viewRootEl);
}

function initApp() {
  const scenarioSelect = document.getElementById('scenario-select');
  if (!scenarioSelect) return;

  scenarioSelect.innerHTML = SCENARIO_PRESETS.map(
    (p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.shortLabel)}</option>`
  ).join('');

  scenarioSelect.addEventListener('change', (e) => {
    const nextPreset = createInitialState(e.target.value);
    appState = {
      ...appState,
      ...nextPreset
    };
    renderAll();
  });

  document.getElementById('brand-home')?.addEventListener('click', (e) => {
    e.preventDefault();
    appState.activeLens = 'overview';
    renderAll();
  });

  if (typeof window !== 'undefined' && window.matchMedia) {
    const mq = window.matchMedia('(max-width: 640px)');
    mq.addEventListener?.('change', () => {
      if (appState.activeLens === 'overview') renderAll();
    });
  }

  renderAll();
}

if (typeof document !== 'undefined') {
  initApp();
}
