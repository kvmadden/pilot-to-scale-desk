// Interactive browser ledger for Pilot-to-Scale Desk.
// Organizes the executive pitch around Dave's 4-question framework:
// 1. Pitch & Scale Gate (Today's naive manual scale vs gated Day-18 scale + live simulator)
// 2. Published Evidence (Samuels 2025, BHI May 2024, Gasoyan 2026, PHTI Dec 2025, Prime Apr 2026, EnReachRx, CNBC/Marsh)
// 3. Week-1 Data Ask (Likely already has / Could find / Would have to pull)
// 4. PM & Cutover Workbench (Dependency-weighted AI vs workflow ranker, RAID, RACI, 8-wk replay, 3-yr wave DCF)

import {
  PUBLISHED_EVIDENCE_STUDIES,
  SCALE_GATE_SLIDER_SPECS,
  SCALE_GATE_PATHS,
  WEEK1_DATA_BUCKETS,
  SCENARIO_PRESETS,
  LEVER_SPECS,
  createInitialState,
  getScaleGatePathById,
  evaluateDeskState
} from '../engine/index.js';

export const LENS_DEFS = [
  { id: 'pitch', title: '1 · Pitch & Scale Gate' },
  { id: 'evidence', title: '2 · Published Evidence' },
  { id: 'data-ask', title: '3 · Week-1 Data Ask' },
  { id: 'workbench', title: '4 · PM & Cutover Workbench' }
];

export const WORKBENCH_TABS = [
  { id: 'pm', title: 'PM Backlog & AI Gate' },
  { id: 'pmo', title: 'PMO RAID, RACI & Replay' },
  { id: 'cfo', title: '3-Year Wave DCF Schedule' }
];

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
  if (code === 'go' || code === 'scale' || code === 'ready') return 'pill-ok';
  if (code === 'hold' || code === 'redesign' || code === 'conditional' || code === 'warn') return 'pill-warn';
  if (code === 'stop' || code === 'retire' || code === 'blocked') return 'pill-err';
  if (code === 'accent') return 'pill-accent';
  return 'pill-neutral';
}

export function buildPitchSummary(model) {
  const { scaleGate } = model;
  return {
    verdict: scaleGate.verdict,
    verdictCode: scaleGate.verdictCode,
    badgeLabel: scaleGate.badgeLabel,
    headline: scaleGate.headline,
    rationale: scaleGate.rationale,
    netPer1000Display: formatUsdCompact(scaleGate.netMarginPer1000Usd),
    netPerStartDisplay: `${formatUsdCompact(scaleGate.netMarginPerStartUsd)} / start`,
    persistenceDisplay: `${scaleGate.achievedPersistence12MoPct}% kept at 12 mo`,
    storeHoursDisplay: `${scaleGate.storeHoursPer1000Starts.toLocaleString('en-US')} hrs / 1,000 starts`
  };
}

function readInitialLensFromHash() {
  if (typeof window === 'undefined' || !window.location.hash) return 'pitch';
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (LENS_DEFS.some((l) => l.id === raw)) return raw;
  return 'pitch';
}

let appState = {
  ...createInitialState('month6-actuals'),
  activeLens: readInitialLensFromHash(),
  workbenchSubTab: 'pm',
  raidFilter: 'All'
};

function renderLensTabs(lensTabsEl) {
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
      switchLens(btn.dataset.lens);
    });
  });
}

function switchLens(lensId) {
  if (!LENS_DEFS.some((l) => l.id === lensId)) return;
  appState.activeLens = lensId;
  if (typeof window !== 'undefined' && window.history?.replaceState) {
    window.history.replaceState(null, '', `#${lensId}`);
  }
  renderAll();
  if (typeof window !== 'undefined' && window.scrollTo) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

function bindGotoLensButtons(rootEl) {
  rootEl.querySelectorAll('[data-goto-lens]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchLens(btn.dataset.gotoLens);
    });
  });
}

function formatScaleSliderReadout(spec, val, scaleGate) {
  if (spec.unit === 'pts') {
    return `+${Math.round(val)} pts (${scaleGate.achievedPersistence12MoPct}% at 12 mo)`;
  }
  if (spec.unit === 'min') {
    return `${Number(val).toFixed(1)} min / touch`;
  }
  return `$${Math.round(val)} PEPM`;
}

function renderPitchView(model, viewRootEl) {
  const { scaleGate } = model;
  const activePath = getScaleGatePathById(appState.scalePathId);
  const primaryPaths = SCALE_GATE_PATHS.filter((p) => p.id === 'naive' || p.id === 'gated');

  const maxBridgeAbs = Math.max(
    160_000,
    ...scaleGate.bridgeRows.map((r) => Math.abs(r.amountUsd)),
    Math.abs(scaleGate.netMarginPer1000Usd)
  );

  const stepFlowHtml = activePath.steps
    .map((st, idx) => {
      const arrow =
        idx < activePath.steps.length - 1
          ? `<div class="flow-arrow flow-arrow-h" aria-hidden="true">→</div><div class="flow-arrow flow-arrow-v" aria-hidden="true">↓</div>`
          : '';
      return `
        <div class="flow-step">
          <div class="flow-step-name">${escapeHtml(st.step)}</div>
          <div class="flow-step-detail">${escapeHtml(st.detail)}</div>
        </div>
        ${arrow}
      `;
    })
    .join('');

  viewRootEl.innerHTML = `
    <section class="pitch-hero" aria-label="Plain-English problem and executive pitch">
      <div class="pitch-hero-top">
        <span class="pill pill-accent">Published-Evidence Scale Gate</span>
        <span class="hero-context">10-store GLP-1 &amp; chronic-care pilot to enterprise pharmacy network</span>
      </div>

      <h1 class="pitch-headline">Why 10-store GLP-1 pilots stall at scale, and what clears Wave 1</h1>

      <div class="anchor-strip" aria-label="Three published baseline constraints">
        <div class="anchor-card">
          <span class="anchor-stat mono">50% stop by 12 mo</span>
          <span class="anchor-copy">at <strong>$0 copay</strong> (<em>Samuels, DOM 2025</em>, n = 2,306), and only 12% to 18% reach top dose by fill 6.</span>
        </div>
        <div class="anchor-card">
          <span class="anchor-stat mono">$0 medical offset</span>
          <span class="anchor-copy">at 3 years with <strong>+$4,490 net cost</strong> (<em>Prime, Apr 2026</em>), ruling out fake medical-savings pitches.</span>
        </div>
        <div class="anchor-card">
          <span class="anchor-stat">Bench staffing cliff</span>
          <span class="anchor-copy">as manual PA fax chases and 14-day cold-chain returns overload store counters at scale.</span>
        </div>
      </div>
    </section>

    <section class="ledger-centerpiece" aria-label="Today vs Gated Scale-Up Simulator and Margin Bridge">
      <div class="centerpiece-head">
        <div>
          <span class="section-kicker">Interactive Scale-Gate Simulator · One Cohort = 1,000 GLP-1 Starts</span>
          <h2 class="centerpiece-title">Compare naive manual scale-up against gated Day-18 backend readiness</h2>
        </div>
      </div>

      <div class="path-grid" role="group" aria-label="Choose rollout architecture">
        ${primaryPaths
          .map((p) => {
            const isSelected = appState.scalePathId === p.id;
            const badgeCls = p.id === 'gated' ? 'pill-ok' : 'pill-warn';
            return `
              <button
                type="button"
                class="path-card ${isSelected ? 'is-selected' : ''}"
                data-scale-path="${escapeHtml(p.id)}"
                aria-pressed="${isSelected ? 'true' : 'false'}"
              >
                <div class="path-card-top">
                  <span class="path-code mono">${escapeHtml(p.code)}</span>
                  <span class="pill ${badgeCls}">${escapeHtml(p.expectedBadge)}</span>
                </div>
                <div class="path-card-title">${escapeHtml(p.title)}</div>
                <p class="path-card-desc">${escapeHtml(p.summary)}</p>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="verdict-band verdict-${escapeHtml(scaleGate.verdictCode)}" id="live-verdict-band" aria-live="polite">
        <div class="verdict-copy">
          <div class="verdict-badge-row">
            <span class="pill ${gatePillClass(scaleGate.verdictCode)}" id="verdict-pill">${escapeHtml(scaleGate.badgeLabel)}</span>
            <span class="verdict-mode-tag mono">Workflow: ${scaleGate.workflowMode === 'gated' ? 'Automated Day-18 pre-check' : 'Manual counter chase'}</span>
          </div>
          <h3 class="verdict-headline" id="verdict-headline">${escapeHtml(scaleGate.headline)}</h3>
          <p class="verdict-rationale" id="verdict-rationale">${escapeHtml(scaleGate.rationale)}</p>
        </div>

        <div class="verdict-kpis">
          <div class="verdict-kpi">
            <span class="verdict-kpi-label">Year-1 net / 1,000 starts</span>
            <span class="verdict-kpi-val mono ${scaleGate.netMarginPer1000Usd >= 0 ? 'tone-go' : 'tone-stop'}" id="kpi-net-1000">
              ${escapeHtml(formatUsdCompact(scaleGate.netMarginPer1000Usd))}
            </span>
            <span class="verdict-kpi-sub mono" id="kpi-net-start">${escapeHtml(formatUsdCompact(scaleGate.netMarginPerStartUsd))} per start (gate +$75k)</span>
          </div>
          <div class="verdict-kpi">
            <span class="verdict-kpi-label">12-month persistence</span>
            <span class="verdict-kpi-val mono" id="kpi-persistence">${scaleGate.achievedPersistence12MoPct}%</span>
            <span class="verdict-kpi-sub" id="kpi-retained-fills">+${scaleGate.retainedFills.toLocaleString('en-US')} retained fills vs 50% base</span>
          </div>
          <div class="verdict-kpi">
            <span class="verdict-kpi-label">Store bench load</span>
            <span class="verdict-kpi-val mono ${scaleGate.benchClearsCeiling ? 'tone-go' : 'tone-warn'}" id="kpi-store-hours">
              ${scaleGate.storeHoursPer1000Starts.toLocaleString('en-US')} hrs
            </span>
            <span class="verdict-kpi-sub" id="kpi-bench-min">${scaleGate.sliders.benchMinutesPerIntervention.toFixed(1)} min/touch (cap 6.0 min)</span>
          </div>
        </div>
      </div>

      <div class="sim-split">
        <div class="sim-sliders-col" aria-label="Three plain-English operating sliders">
          <div class="subpanel-head">
            <h3 class="subpanel-title">Operating &amp; payer sliders</h3>
            <span class="pill pill-neutral">Illustrative inputs</span>
          </div>

          <div class="lever-list">
            ${SCALE_GATE_SLIDER_SPECS.map((spec) => {
              const val = scaleGate.sliders[spec.key];
              const readout = formatScaleSliderReadout(spec, val, scaleGate);
              return `
                <div class="lever-item">
                  <div class="lever-top">
                    <label class="lever-label" for="scale-slider-${spec.key}">${escapeHtml(spec.label)}</label>
                    <span class="lever-val mono" id="readout-${spec.key}">${escapeHtml(readout)}</span>
                  </div>
                  <input
                    id="scale-slider-${spec.key}"
                    class="lever-slider"
                    type="range"
                    min="${spec.min}"
                    max="${spec.max}"
                    step="${spec.step}"
                    value="${val}"
                    data-scale-slider="${spec.key}"
                  >
                  <div class="lever-baseline-tag">${escapeHtml(spec.baselineTag)}</div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="btn-row">
            <button
              type="button"
              class="btn-ghost ${appState.scalePathId === 'stress' ? 'is-selected-stress' : ''}"
              data-scale-path="stress"
            >Test $0-fee stress case (STOP)</button>
          </div>
        </div>

        <div class="sim-bridge-col" aria-label="Per-1,000-starts Year-1 margin bridge">
          <div class="subpanel-head">
            <h3 class="subpanel-title">Per-1,000-starts Year-1 margin bridge</h3>
            <span class="pill pill-accent">Unit economics ledger</span>
          </div>

          <div class="bridge-list" id="scale-bridge-list">
            ${scaleGate.bridgeRows
              .map((row) => {
                const widthPct = Math.max(4, Math.min(100, (Math.abs(row.amountUsd) / maxBridgeAbs) * 100));
                const fillCls =
                  row.amountUsd > 0 ? 'fill-pos' : row.amountUsd < 0 ? 'fill-neg' : 'fill-neutral';
                const amtCls =
                  row.amountUsd > 0 ? 'amount-pos' : row.amountUsd < 0 ? 'amount-neg' : '';
                return `
                  <div class="bridge-row">
                    <div class="bridge-meta">
                      <div class="bridge-label-wrap">
                        <span class="bridge-name">${escapeHtml(row.label)}</span>
                        <span class="bridge-detail">${escapeHtml(row.detail)}</span>
                      </div>
                      <span class="bridge-amount mono ${amtCls}">${escapeHtml(formatUsdCompact(row.amountUsd))}</span>
                    </div>
                    <div class="bridge-track">
                      <div class="bridge-fill ${fillCls}" style="width: ${widthPct.toFixed(1)}%"></div>
                    </div>
                  </div>
                `;
              })
              .join('')}

            <div class="bridge-total-row">
              <div>
                <span class="bridge-total-label">Net Year-1 program margin (per 1,000 starts)</span>
                <span class="bridge-detail">Hurdle: +$75k net contribution and &lt;= 6.0 bench min per touch</span>
              </div>
              <span class="bridge-total-val mono ${scaleGate.netMarginPer1000Usd >= 0 ? 'amount-pos' : 'amount-neg'}">
                ${escapeHtml(formatUsdCompact(scaleGate.netMarginPer1000Usd))}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="workflow-strip-box">
        <div class="workflow-strip-head">
          <span class="workflow-strip-title">Operational flow · ${escapeHtml(activePath.shortTitle)}</span>
          <span class="workflow-strip-note">14-day cold-chain RTS drag: <strong class="mono">${escapeHtml(formatUsdCompact(scaleGate.coldChainRtsDragUsd))}</strong> per 1,000 starts</span>
        </div>
        <div class="flow-strip-4">${stepFlowHtml}</div>
      </div>

      <div class="provenance-footer">
        <p class="provenance-line">
          <strong>Published baselines vs illustrative inputs:</strong> 50% 12-month discontinuation at $0 copay (<em>Samuels 2025</em>), $0 3-year medical offset (<em>Prime Apr 2026</em>), $6,829 to $7,973 net drug spend (<em>PHTI Dec 2025</em>), and $65 to $100 PEPM employer budgets (<em>CNBC/Marsh Oct 2026</em>) are published facts. $48 gross profit per fill, $1.40/min bench cost, and RTS drag are illustrative placeholders replaced in Week 1.
        </p>
        <div class="next-step-row">
          <button type="button" class="btn-primary" id="btn-goto-evidence" data-goto-lens="evidence">2 · Inspect Published Evidence →</button>
          <button type="button" class="btn-ghost" id="btn-goto-data-ask" data-goto-lens="data-ask">3 · View Week-1 Data Ask →</button>
        </div>
      </div>
    </section>
  `;

  viewRootEl.querySelectorAll('[data-scale-path]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextPath = getScaleGatePathById(btn.dataset.scalePath);
      appState.scalePathId = nextPath.id;
      appState.workflowMode = nextPath.workflowMode;
      appState.scaleSliders = { ...nextPath.sliders };
      renderAll();
    });
  });

  viewRootEl.querySelectorAll('[data-scale-slider]').forEach((input) => {
    input.addEventListener('input', (e) => {
      const key = e.target.dataset.scaleSlider;
      const activeId = document.activeElement?.id;
      appState.scaleSliders = {
        ...appState.scaleSliders,
        [key]: Number(e.target.value)
      };
      renderAll();
      if (activeId) {
        document.getElementById(activeId)?.focus();
      }
    });
  });

  bindGotoLensButtons(viewRootEl);
}

function renderEvidenceView(model, viewRootEl) {
  const studiesHtml = PUBLISHED_EVIDENCE_STUDIES.map((study) => {
    const barsHtml = study.bars
      .map((bar) => {
        const fillCls =
          bar.tone === 'go'
            ? 'fill-pos'
            : bar.tone === 'stop'
              ? 'fill-neg'
              : bar.tone === 'warn'
                ? 'fill-warn'
                : bar.tone === 'accent'
                  ? 'fill-anchor'
                  : 'fill-neutral';
        const valCls =
          bar.tone === 'go'
            ? 'amount-pos'
            : bar.tone === 'stop'
              ? 'amount-neg'
              : '';
        return `
          <div class="ev-bar-row">
            <div class="ev-bar-top">
              <span class="ev-bar-label">${escapeHtml(bar.label)}</span>
              <span class="ev-bar-val mono ${valCls}">${escapeHtml(bar.display)}</span>
            </div>
            <div class="bridge-track">
              <div class="bridge-fill ${fillCls}" style="width: ${Math.max(6, Math.min(100, bar.valuePct)).toFixed(1)}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <article class="ledger-card evidence-card">
        <div class="evidence-card-head">
          <span class="pill pill-neutral">${escapeHtml(study.cohortTag)}</span>
          <h2 class="evidence-citation">${escapeHtml(study.citation)}</h2>
        </div>

        <p class="evidence-headline">${escapeHtml(study.headline)}</p>

        <div class="ev-bars-wrap" aria-label="Published study metrics for ${escapeHtml(study.shortCite)}">
          ${barsHtml}
        </div>

        <p class="evidence-takeaway">${escapeHtml(study.takeaway)}</p>

        <div class="evidence-card-foot">
          <a class="cite-btn" href="${escapeHtml(study.url)}" target="_blank" rel="noopener noreferrer">
            Source · ${escapeHtml(study.shortCite)} →
          </a>
        </div>
      </article>
    `;
  }).join('');

  viewRootEl.innerHTML = `
    <section class="section-intro">
      <div class="pitch-hero-top">
        <span class="pill pill-accent">Q3 · Published Clinical &amp; Payer Evidence</span>
        <span class="hero-context">Named public cohorts only</span>
      </div>
      <h1 class="section-headline">Honest GLP-1 scale economics from published studies</h1>
      <div class="callout-ledger">
        <strong>Executive takeaway:</strong> Never pitch fake medical-cost offsets. Three-year claims (<em>Prime Therapeutics, Apr 2026</em>) show <strong>$0 offset</strong> (+$4,490 higher cost) on <strong>$6,829 to $7,973</strong> net drug spend (<em>PHTI, Dec 2025</em>). Honest scale return comes from <strong>retaining Year-1 fills</strong>, <strong>cutting 14-day cold-chain RTS</strong>, and <strong>EnReachRx-style persistence fees</strong> inside <strong>$65 to $100 PEPM</strong> employer budgets (<em>CNBC/Marsh, Oct 2026</em>).
      </div>
    </section>

    <div class="evidence-stack">
      ${studiesHtml}
    </div>

    <div class="section-footer-nav">
      <button type="button" class="btn-primary" data-goto-lens="data-ask">3 · See Exact Week-1 Internal Data Ask →</button>
      <button type="button" class="btn-ghost" data-goto-lens="pitch">← Back to Scale-Gate Simulator</button>
    </div>
  `;

  bindGotoLensButtons(viewRootEl);
}

function renderDataAskView(model, viewRootEl) {
  const bucketsHtml = WEEK1_DATA_BUCKETS.map((b) => {
    const pillCls = b.tone === 'go' ? 'pill-ok' : b.tone === 'accent' ? 'pill-accent' : 'pill-warn';
    const itemsHtml = b.items
      .map(
        (it) => `
          <li class="bucket-item">
            <div class="bucket-item-title">${escapeHtml(it.metric)}</div>
            <p class="bucket-item-detail">${escapeHtml(it.detail)}</p>
          </li>
        `
      )
      .join('');

    return `
      <article class="ledger-card bucket-card">
        <div class="bucket-top">
          <span class="bucket-kicker mono">${escapeHtml(b.bucketNumber)} · ${escapeHtml(b.windowTag)}</span>
          <span class="pill ${pillCls}">${escapeHtml(b.title)}</span>
        </div>
        <h2 class="bucket-title">${escapeHtml(b.title)}</h2>
        <div class="bucket-source">${escapeHtml(b.sourceTag)}</div>
        <p class="bucket-why">${escapeHtml(b.whyItMatters)}</p>
        <ul class="bucket-list">
          ${itemsHtml}
        </ul>
      </article>
    `;
  }).join('');

  const validationSteps = [
    { code: 'WEEK 1', name: 'Pull internal SQL & RTS logs', detail: 'Baseline Wk-4, Wk-12, Mo-12 persistence & 14-day cold RTS' },
    { code: 'WEEKS 2-3', name: 'Verify payer fees & RxChange SLA', detail: 'EnReachRx-tier fee schedules, voucher caps & clinic response' },
    { code: 'WEEKS 4-15', name: 'Run 25 vs 25 matched store pilot', detail: 'Stopwatch bench minutes & DiD lift with safety stop rules' },
    { code: 'SCALE GATE', name: 'Re-score Per-1,000-Starts Gate', detail: 'Approve Wave 1 only if net >= +$75k & bench <= 6.0 min' }
  ];

  const validationFlowHtml = validationSteps
    .map((st, idx) => {
      const arrow =
        idx < validationSteps.length - 1
          ? `<div class="flow-arrow flow-arrow-h" aria-hidden="true">→</div><div class="flow-arrow flow-arrow-v" aria-hidden="true">↓</div>`
          : '';
      return `
        <div class="flow-step">
          <div class="flow-step-top">
            <span class="flow-step-code mono">${escapeHtml(st.code)}</span>
          </div>
          <div class="flow-step-name">${escapeHtml(st.name)}</div>
          <div class="flow-step-detail">${escapeHtml(st.detail)}</div>
        </div>
        ${arrow}
      `;
    })
    .join('');

  viewRootEl.innerHTML = `
    <section class="section-intro">
      <div class="pitch-hero-top">
        <span class="pill pill-accent">Q4 · Week-1 Internal Data Ask</span>
        <span class="hero-context">Dave's 3-bucket scoping framework before engineering commitment</span>
      </div>
      <h1 class="section-headline">Exact internal data ask across SQL logs, contracts, and store time-motion</h1>
      <p class="pitch-lead">
        Separates what finance and pharmacy analytics already hold on Day 1 from partner contract terms and a 12-week propensity-matched store trial (25 test vs 25 control stores).
      </p>
    </section>

    <div class="bucket-grid">
      ${bucketsHtml}
    </div>

    <section class="ledger-card">
      <div class="workflow-strip-head">
        <span class="workflow-strip-title">From Week-1 SQL pull to matched-store Wave-1 gate</span>
        <span class="workflow-strip-note">Pre-registered safety and financial futility stop rules</span>
      </div>
      <div class="flow-strip-4">${validationFlowHtml}</div>
    </section>

    <div class="section-footer-nav">
      <button type="button" class="btn-primary" data-goto-lens="workbench">4 · Open PM &amp; Cutover Workbench →</button>
      <button type="button" class="btn-ghost" data-goto-lens="evidence">← Back to Published Evidence</button>
    </div>
  `;

  bindGotoLensButtons(viewRootEl);
}

function renderWorkbenchPmSubView(model) {
  const { backlog } = model;
  const allReady = backlog.readyFeedCount === backlog.totalFeedCount;

  return `
    <div class="wb-banner">
      <div class="wb-banner-copy">
        <span class="pill ${backlog.blockedAiCount === 0 ? 'pill-ok' : 'pill-warn'}">
          ${backlog.blockedAiCount === 0 ? 'All 4 upstream feeds verified' : `${backlog.blockedAiCount} AI wrappers held on provenance`}
        </span>
        <h2 class="wb-banner-title">${escapeHtml(backlog.headline)}</h2>
        <p class="wb-banner-sub">${escapeHtml(backlog.nextMove)}</p>
      </div>
      <div class="wb-banner-stats">
        <div>
          <span class="verdict-kpi-label">Rank #1 build epic</span>
          <span class="verdict-kpi-val mono">${escapeHtml(backlog.topPick.id)}</span>
          <span class="verdict-kpi-sub">${backlog.topPick.weightedScore.toFixed(1)} pts weighted</span>
        </div>
        <div>
          <span class="verdict-kpi-label">Verified feeds</span>
          <span class="verdict-kpi-val mono">${backlog.readyFeedCount} / ${backlog.totalFeedCount}</span>
          <span class="verdict-kpi-sub">HL7, RxNorm, RTS, audit</span>
        </div>
      </div>
    </div>

    <div class="workspace-split">
      <div class="column-stack">
        <section class="ledger-card" aria-label="Upstream EHR and data provenance readiness">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Upstream PA, EHR &amp; RTS feeds</h3>
              <p class="panel-sub">Toggle feed readiness to watch deterministic Day-18 workflow tools vs generative AI wrappers re-rank live.</p>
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
              ${allReady ? 'Reset to unverified pilot feeds' : 'Verify all 4 upstream feeds'}
            </button>
          </div>
        </section>

        <section class="ledger-card" aria-label="Clinical safety stop rules">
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

      <section class="ledger-card" aria-label="Dependency-weighted product backlog">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Dependency-weighted PM backlog ranker</h3>
            <p class="panel-sub">Proves why shipping an AI PA drafter (BL-06) before HL7 lab provenance and RxNorm PA rules fails in store queues.</p>
          </div>
          <span class="pill pill-accent">${backlog.ranked.length} epics</span>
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
                    <span class="rank-num mono">Rank ${item.rank}</span>
                    <span class="rank-shift mono ${shiftCls}">${escapeHtml(shiftText)}</span>
                  </div>

                  <div class="backlog-main">
                    <div class="backlog-header-line">
                      <div class="backlog-title-group">
                        <span class="backlog-id mono">${escapeHtml(item.id)}</span>
                        <span class="backlog-title">${escapeHtml(item.title)}</span>
                        <span class="meta-tag ${item.category === 'ai_wrapper' ? 'is-ai' : ''}">${escapeHtml(item.categoryLabel)}</span>
                      </div>
                      <div class="backlog-status-group">
                        <span class="pill ${gatePillClass(item.statusCode)}">${escapeHtml(item.status)}</span>
                        <span class="score-line mono">
                          <span>${item.weightedScore.toFixed(1)} pts</span>
                          <span class="score-naive">(naive ${item.naiveScore.toFixed(1)})</span>
                        </span>
                      </div>
                    </div>
                    <p class="backlog-rationale">${escapeHtml(item.rationale)}</p>
                    <div class="backlog-deps-line">
                      <span class="backlog-deps-label">Feeds:</span>
                      ${depTagsHtml}
                    </div>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>

        <details class="method-drawer">
          <summary>How dependency-weighted scoring penalizes unverified AI wrappers</summary>
          <div class="method-body">
            <p>
              Naive impact-over-effort scoring ranks generative summaries (BL-05, 26.6 pts) and AI prior-authorization drafters (BL-06, 21.3 pts) ahead of Day-18 workflow routing. Dependency-weighted scoring applies quadratic readiness decay plus up to 6.5 rework penalty points until HL7 lab timestamps, RxNorm PA rules, and override audit telemetry are verified.
            </p>
            <p>
              PRD explicit non-goals: ${escapeHtml(backlog.prd.nonGoals.join(' '))}
            </p>
          </div>
        </details>
      </section>
    </div>
  `;
}

function renderWorkbenchPmoSubView(model) {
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
            <span class="flow-step-code mono">${escapeHtml(m.id)}</span>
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

  return `
    <div class="wb-banner">
      <div class="wb-banner-copy">
        <span class="pill ${gatePillClass(governance.gateCode)}">PMO Cutover · ${escapeHtml(governance.gate)}</span>
        <h2 class="wb-banner-title">${escapeHtml(governance.headline)}</h2>
        <p class="wb-banner-sub">${escapeHtml(governance.nextMove)}</p>
      </div>
      <div class="wb-banner-stats">
        <div>
          <span class="verdict-kpi-label">Critical RAID holds</span>
          <span class="verdict-kpi-val mono">${governance.openCriticalCount}</span>
          <span class="verdict-kpi-sub">0 required for cutover</span>
        </div>
        <div>
          <span class="verdict-kpi-label">8-wk shadow replay</span>
          <span class="verdict-kpi-val mono">${governance.replay.meanAgreementPct.toFixed(1)}%</span>
          <span class="verdict-kpi-sub">1,840 encounters</span>
        </div>
      </div>
    </div>

    <section class="ledger-card" aria-label="Critical path milestone flow">
      <div class="workflow-strip-head">
        <span class="workflow-strip-title">Critical-path rollout milestones</span>
        <span class="workflow-strip-note">Wave 1 holds automatically if any critical RAID blocker or stale-lab escape is open</span>
      </div>
      <div class="flow-strip-5">${milestoneHtml}</div>
    </section>

    <div class="workspace-split-pmo">
      <section class="ledger-card" aria-label="Interactive RAID governance log">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">RAID governance log</h3>
            <p class="panel-sub">Risks, Assumptions, Issues, and Decisions governing Wave 1 store activation.</p>
          </div>
          <button type="button" class="btn-primary" id="btn-clear-cutover">
            ${governance.cutoverReady ? 'Restore pilot holds' : 'Clear all Wave 1 blockers'}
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
                >${escapeHtml(label)}</button>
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
                row.status === 'locked' ? 'Locked' : row.status === 'mitigated' ? 'Mitigated' : 'Open';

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
                    <span class="raid-meta">Owner: ${escapeHtml(row.owner)} · Window: ${escapeHtml(row.dueWindow)}</span>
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
        <section class="ledger-card" aria-label="8-week shadow replay and clinical safety cutover checks">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">8-week shadow replay &amp; safety gate</h3>
              <p class="panel-sub">1,840 de-identified encounters replayed against pharmacist and physician adjudication.</p>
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
                    <span class="replay-pct mono">${w.ruleAgreementPct.toFixed(1)}%</span>
                    <div class="replay-bar-wrap">
                      <div class="replay-bar" style="height: ${Math.max(18, Math.min(100, barHeight))}%"></div>
                    </div>
                    <span class="replay-wk mono">${escapeHtml(w.week)}</span>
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
                        <span class="safety-meta">Measured: ${escapeHtml(chk.measured)} · Rule: ${escapeHtml(chk.threshold)}</span>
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

        <section class="ledger-card" aria-label="Cross-functional RACI matrix">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Single-Accountable RACI governance</h3>
              <p class="panel-sub">Enforces exactly one Accountable (A) executive owner per workstream.</p>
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
                          return `<td><span class="raci-badge mono ${cls}">${escapeHtml(code)}</span></td>`;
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
}

function renderWorkbenchCfoSubView(model) {
  const { finance } = model;
  const { bridge, schedule, levers } = finance;
  const maxBridgeAbs = Math.max(
    360_000,
    Math.abs(bridge.planMonthlyNetUsd),
    Math.abs(bridge.actualMonthlyNetUsd),
    ...bridge.steps.map((s) => Math.abs(s.deltaUsd))
  );

  const bridgeRows = [
    {
      name: 'Illustrative wave plan monthly contribution',
      detail: 'Steady-state baseline before capex',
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
      name: 'Simulated steady-state monthly contribution',
      detail: 'Run rate before staged Wave 1 & 2 capex',
      amount: bridge.actualMonthlyNetUsd,
      fillCls: bridge.actualMonthlyNetUsd >= 0 ? 'fill-anchor' : 'fill-neg'
    }
  ];

  const paybackText =
    schedule.paybackMonths === null ? 'No payback in 36 mo' : `${schedule.paybackMonths.toFixed(1)} mo`;

  return `
    <div class="wb-banner">
      <div class="wb-banner-copy">
        <span class="pill ${gatePillClass(finance.gateCode)}">Illustrative 3-Yr Wave DCF · ${escapeHtml(finance.gate)}</span>
        <h2 class="wb-banner-title">${escapeHtml(finance.headline)}</h2>
        <p class="wb-banner-sub">${escapeHtml(finance.nextMove)}</p>
      </div>
      <div class="wb-banner-stats">
        <div>
          <span class="verdict-kpi-label">3-yr NPV (9% hurdle)</span>
          <span class="verdict-kpi-val mono">${escapeHtml(formatUsdCompact(schedule.npv3YearUsd))}</span>
          <span class="verdict-kpi-sub">Net of $2.10M staged capex</span>
        </div>
        <div>
          <span class="verdict-kpi-label">Payback window</span>
          <span class="verdict-kpi-val mono">${escapeHtml(paybackText)}</span>
          <span class="verdict-kpi-sub">Cap 24.0 months</span>
        </div>
      </div>
    </div>

    <div class="workspace-split">
      <section class="ledger-card" aria-label="Multi-wave capital schedule levers">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Illustrative 36-month wave levers</h3>
            <p class="panel-sub">Staged multi-wave capital budgeting engine (replace parameters after Week-1 finance pull).</p>
          </div>
        </div>

        <div class="lever-list">
          ${LEVER_SPECS.map((spec) => {
            const val = levers[spec.key];
            const valText = spec.unit === 'min' ? `${val.toFixed(1)} min` : `${Math.round(val)}%`;
            const planText = spec.unit === 'min' ? `${spec.plan.toFixed(1)} min` : `${spec.plan}%`;
            return `
              <div class="lever-item">
                <div class="lever-top">
                  <label class="lever-label" for="slider-${spec.key}">${escapeHtml(spec.label)}</label>
                  <span class="lever-readout">
                    <span class="lever-val mono">${escapeHtml(valText)}</span>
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

        <div class="btn-row">
          <button type="button" class="btn-primary" id="btn-apply-wave1-levers">Apply Wave 1 target</button>
          <button type="button" class="btn-ghost" id="btn-reset-m6-levers">Reset bottleneck levers</button>
        </div>
      </section>

      <section class="ledger-card" aria-label="Telescoping monthly variance bridge">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Telescoping monthly variance bridge</h3>
            <p class="panel-sub">Exact sequential decomposition from plan (${formatUsdCompact(bridge.planMonthlyNetUsd)}/mo) to simulated run rate (${formatUsdCompact(bridge.actualMonthlyNetUsd)}/mo).</p>
          </div>
          <span class="pill ${bridge.totalVarianceUsd >= 0 ? 'pill-ok' : 'pill-err'}">
            Delta ${escapeHtml(formatUsdCompact(bridge.totalVarianceUsd))}/mo
          </span>
        </div>

        <div class="bridge-list">
          ${bridgeRows
            .map((row, idx) => {
              const widthPct = Math.max(4, Math.min(100, (Math.abs(row.amount) / maxBridgeAbs) * 100));
              const isEndpoint = idx === 0 || idx === bridgeRows.length - 1;
              const amtCls = isEndpoint ? '' : row.amount >= 0 ? 'amount-pos' : 'amount-neg';
              return `
                <div class="bridge-row">
                  <div class="bridge-meta">
                    <div class="bridge-label-wrap">
                      <span class="bridge-name">${escapeHtml(row.name)}</span>
                      <span class="bridge-detail">${escapeHtml(row.detail)}</span>
                    </div>
                    <span class="bridge-amount mono ${amtCls}">${escapeHtml(formatUsdCompact(row.amount))}/mo</span>
                  </div>
                  <div class="bridge-track">
                    <div class="bridge-fill ${row.fillCls}" style="width: ${widthPct.toFixed(1)}%"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;
}

function renderWorkbenchView(model, viewRootEl) {
  let subBodyHtml = '';
  if (appState.workbenchSubTab === 'pmo') {
    subBodyHtml = renderWorkbenchPmoSubView(model);
  } else if (appState.workbenchSubTab === 'cfo') {
    subBodyHtml = renderWorkbenchCfoSubView(model);
  } else {
    subBodyHtml = renderWorkbenchPmSubView(model);
  }

  viewRootEl.innerHTML = `
    <section class="section-intro">
      <div class="workbench-top-bar">
        <div>
          <div class="pitch-hero-top">
            <span class="pill pill-accent">Section 4 · PM &amp; Cutover Workbench</span>
            <span class="hero-context">AI-vs-workflow sequencing, RAID, single-A RACI &amp; 8-week replay</span>
          </div>
          <h1 class="section-headline">Sequence data plumbing before AI wrappers, and gate store cutover</h1>
        </div>

        <div class="scenario-picker">
          <label class="scenario-label" for="scenario-select">State preset</label>
          <select id="scenario-select" class="scenario-select" aria-label="Select workbench readout preset">
            ${SCENARIO_PRESETS.map(
              (p) =>
                `<option value="${escapeHtml(p.id)}" ${p.id === appState.presetId ? 'selected' : ''}>${escapeHtml(p.shortLabel)}</option>`
            ).join('')}
          </select>
        </div>
      </div>

      <div class="subtab-bar" role="tablist" aria-label="Workbench views">
        ${WORKBENCH_TABS.map((tab) => {
          const active = appState.workbenchSubTab === tab.id;
          return `
            <button
              type="button"
              role="tab"
              class="subtab-btn ${active ? 'is-active' : ''}"
              data-wb-tab="${escapeHtml(tab.id)}"
              aria-selected="${active ? 'true' : 'false'}"
            >${escapeHtml(tab.title)}</button>
          `;
        }).join('')}
      </div>
    </section>

    ${subBodyHtml}
  `;

  viewRootEl.querySelector('#scenario-select')?.addEventListener('change', (e) => {
    const nextPreset = createInitialState(e.target.value);
    appState = {
      ...appState,
      ...nextPreset
    };
    renderAll();
  });

  viewRootEl.querySelectorAll('[data-wb-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.workbenchSubTab = btn.dataset.wbTab;
      renderAll();
    });
  });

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
    const allReady = model.backlog.readyFeedCount === model.backlog.totalFeedCount;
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
    if (model.governance.cutoverReady) {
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

  viewRootEl.querySelectorAll('[data-lever]').forEach((input) => {
    input.addEventListener('input', (e) => {
      const key = e.target.dataset.lever;
      const activeId = document.activeElement?.id;
      appState.levers = {
        ...appState.levers,
        [key]: Number(e.target.value)
      };
      renderAll();
      if (activeId) {
        document.getElementById(activeId)?.focus();
      }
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

function renderAll() {
  const lensTabsEl = document.getElementById('lens-tabs');
  const viewRootEl = document.getElementById('view-root');
  if (!lensTabsEl || !viewRootEl) return;

  const model = evaluateDeskState(appState);
  renderLensTabs(lensTabsEl);

  if (appState.activeLens === 'evidence') {
    renderEvidenceView(model, viewRootEl);
  } else if (appState.activeLens === 'data-ask') {
    renderDataAskView(model, viewRootEl);
  } else if (appState.activeLens === 'workbench') {
    renderWorkbenchView(model, viewRootEl);
  } else {
    renderPitchView(model, viewRootEl);
  }
}

function initApp() {
  document.getElementById('brand-home')?.addEventListener('click', (e) => {
    e.preventDefault();
    switchLens('pitch');
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', () => {
      const next = readInitialLensFromHash();
      if (next !== appState.activeLens) {
        appState.activeLens = next;
        renderAll();
      }
    });
  }

  renderAll();
}

if (typeof document !== 'undefined') {
  initApp();
}
