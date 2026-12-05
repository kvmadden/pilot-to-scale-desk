// Deterministic Per-1,000-Starts GLP-1 & Chronic-Care Pharmacy Scale-Gate Simulator.
// Anchors on published persistence and payer studies (Samuels 2025, Prime Apr 2026,
// PHTI Dec 2025, BHI May 2024, Gasoyan 2026, Evernorth EnReachRx May 2025, CNBC/Marsh Oct 2026)
// and separates published baselines from illustrative store unit-economics sliders.

import {
  SCALE_GATE_CONSTANTS,
  SCALE_GATE_SLIDER_SPECS,
  SCALE_GATE_PATHS
} from './scenarios.js';

export function getScaleGatePathById(pathId) {
  return SCALE_GATE_PATHS.find((p) => p.id === pathId) || SCALE_GATE_PATHS[0];
}

export function clampScaleGateSliders(raw = {}) {
  const defaults = SCALE_GATE_PATHS[0].sliders;
  const out = {};
  for (const spec of SCALE_GATE_SLIDER_SPECS) {
    const fallback = defaults[spec.key];
    const num = Number.isFinite(Number(raw[spec.key])) ? Number(raw[spec.key]) : fallback;
    out[spec.key] = Math.min(spec.max, Math.max(spec.min, num));
  }
  return out;
}

export function evaluateScaleGate({
  pathId = 'naive',
  workflowMode,
  sliders = {}
} = {}) {
  const pathSpec = getScaleGatePathById(pathId);
  const mode = workflowMode === 'gated' || workflowMode === 'naive' ? workflowMode : pathSpec.workflowMode;
  const clamped = clampScaleGateSliders({ ...pathSpec.sliders, ...sliders });
  const c = SCALE_GATE_CONSTANTS;

  const achievedPersistence12MoPct = c.publishedPersistence12MoPct + clamped.persistenceLiftPts;
  const retainedFills = Math.round(c.retainedFillsPerLiftPoint * clamped.persistenceLiftPts);
  const activeMemberMonths = c.publishedBaselineActiveMonthsPer1000 + retainedFills;

  const retainedRxMarginUsd = retainedFills * c.illustrativeGrossMarginPerFillUsd;
  const payerFeeRevenueUsd = activeMemberMonths * clamped.payerPersistenceFeePepm;
  const coldChainRtsDragUsd =
    mode === 'gated' ? c.gatedColdChainRtsDragUsd : c.naiveColdChainRtsDragUsd;

  const totalCheckpoints = c.cohortStarts * c.titrationCheckpointsPerStart;
  const excessBenchMinutes = Math.max(0, clamped.benchMinutesPerIntervention - c.benchCeilingMinutes);
  const costPerCheckpointUsd =
    clamped.benchMinutesPerIntervention * c.benchCostPerMinuteUsd +
    excessBenchMinutes * c.benchOverloadPenaltyPerMinuteUsd;
  const benchLaborUsd = -Math.round(totalCheckpoints * costPerCheckpointUsd);

  const storeHoursPer1000Starts = Math.round(
    (totalCheckpoints * clamped.benchMinutesPerIntervention) / 60
  );

  const netMarginPer1000Usd =
    retainedRxMarginUsd + payerFeeRevenueUsd + coldChainRtsDragUsd + benchLaborUsd;
  const netMarginPerStartUsd = Math.round(netMarginPer1000Usd / c.cohortStarts);

  const benchClearsCeiling = clamped.benchMinutesPerIntervention <= c.benchCeilingMinutes;
  const marginClearsHurdle = netMarginPer1000Usd >= c.goMinNetMarginPer1000Usd;

  let verdict = 'HOLD';
  let verdictCode = 'hold';
  let badgeLabel = 'HOLD · REDESIGN WORKFLOW';
  let headline = '';
  let rationale = '';

  if (netMarginPer1000Usd <= c.stopFloorNetMarginPer1000Usd) {
    verdict = 'STOP';
    verdictCode = 'stop';
    badgeLabel = 'STOP · DO NOT SCALE';
    headline = 'Stop enterprise scale-up: cohort economics lose money on every 1,000 starts';
    rationale =
      `At $${clamped.payerPersistenceFeePepm} PEPM payer fee and ${clamped.benchMinutesPerIntervention.toFixed(1)} bench minutes per touch, ` +
      `every 1,000 starts lose $${Math.round(Math.abs(netMarginPer1000Usd) / 1000)}k after store labor and 14-day cold-chain returns.`;
  } else if (marginClearsHurdle && benchClearsCeiling) {
    verdict = 'GO';
    verdictCode = 'go';
    badgeLabel = 'GO · WAVE-1 SCALE';
    headline = 'Cleared for Wave-1 matched-store scale: bench load and Year-1 margin pass gate';
    rationale =
      `Exception-only touches stay at ${clamped.benchMinutesPerIntervention.toFixed(1)} min (within the 6.0 min store ceiling) ` +
      `while retained fills and $${clamped.payerPersistenceFeePepm} PEPM persistence fees generate +$${Math.round(netMarginPer1000Usd / 1000)}k per 1,000 starts.`;
  } else {
    verdict = 'HOLD';
    verdictCode = 'hold';
    badgeLabel = 'HOLD · REDESIGN WORKFLOW';
    if (!benchClearsCeiling && marginClearsHurdle) {
      headline = 'Hold scale-up: margin is positive, but bench minutes overload store staffing';
      rationale =
        `Cohort margin reaches +$${Math.round(netMarginPer1000Usd / 1000)}k per 1,000 starts, yet ` +
        `${clamped.benchMinutesPerIntervention.toFixed(1)} min per touch breaches the 6.0 min store bench ceiling (${storeHoursPer1000Starts.toLocaleString('en-US')} store hrs/1,000 starts).`;
    } else if (!benchClearsCeiling) {
      headline = 'Hold scale-up: manual counter chases and cold-chain RTS erase pilot margin';
      rationale =
        `${clamped.benchMinutesPerIntervention.toFixed(1)} bench minutes per touch consume ${storeHoursPer1000Starts.toLocaleString('en-US')} store hours per 1,000 starts ` +
        `against the 6.0 min ceiling. Gate rollout behind automated Day-18 pre-check and PA readiness first.`;
    } else {
      headline = 'Hold scale-up: workflow clears store bench cap, but payer wrap or retention trails hurdle';
      rationale =
        `Bench time clears at ${clamped.benchMinutesPerIntervention.toFixed(1)} min, yet net contribution ` +
        `(${netMarginPer1000Usd >= 0 ? '+' : '-'}$${Math.round(Math.abs(netMarginPer1000Usd) / 1000)}k) trails the +$75k per-1,000-starts hurdle without higher persistence or payer fee coverage.`;
    }
  }

  const bridgeRows = [
    {
      id: 'retained-rx',
      label: 'Retained Year-1 Rx fill margin',
      detail: `+${retainedFills.toLocaleString('en-US')} retained fills (${achievedPersistence12MoPct}% vs 50% baseline) × $48 illustrative GP`,
      sourceType: 'Illustrative GP × slider lift',
      amountUsd: retainedRxMarginUsd,
      kind: 'pos'
    },
    {
      id: 'payer-fee',
      label: 'Payer clinical persistence fees',
      detail: `${activeMemberMonths.toLocaleString('en-US')} active member-months × $${clamped.payerPersistenceFeePepm} PEPM`,
      sourceType: 'EnReachRx-style wrap slider',
      amountUsd: payerFeeRevenueUsd,
      kind: payerFeeRevenueUsd > 0 ? 'pos' : 'neutral'
    },
    {
      id: 'cold-chain-rts',
      label: '14-day cold-chain return-to-stock (RTS)',
      detail:
        mode === 'gated'
          ? 'Day-18 pre-check blocks unscreened refrigerated fills ($22k waste avoided)'
          : 'Unscreened refrigerated pens reversed after 14-day copay or PA abandon',
      sourceType: mode === 'gated' ? 'Gated pre-dispense check' : 'Naive manual workflow drag',
      amountUsd: coldChainRtsDragUsd,
      kind: 'neg'
    },
    {
      id: 'bench-labor',
      label: 'Store pharmacist & tech bench labor',
      detail: `6,000 Year-1 escalation touches × ${clamped.benchMinutesPerIntervention.toFixed(1)} min (${storeHoursPer1000Starts.toLocaleString('en-US')} store hrs)`,
      sourceType: benchClearsCeiling ? 'Clears <= 6.0 min ceiling' : 'Breaches 6.0 min store ceiling',
      amountUsd: benchLaborUsd,
      kind: 'neg'
    }
  ];

  return {
    pathId: pathSpec.id,
    workflowMode: mode,
    sliders: clamped,
    verdict,
    verdictCode,
    badgeLabel,
    headline,
    rationale,
    publishedPersistence12MoPct: c.publishedPersistence12MoPct,
    achievedPersistence12MoPct,
    retainedFills,
    activeMemberMonths,
    storeHoursPer1000Starts,
    benchClearsCeiling,
    marginClearsHurdle,
    retainedRxMarginUsd,
    payerFeeRevenueUsd,
    coldChainRtsDragUsd,
    benchLaborUsd,
    netMarginPer1000Usd,
    netMarginPerStartUsd,
    bridgeRows
  };
}
