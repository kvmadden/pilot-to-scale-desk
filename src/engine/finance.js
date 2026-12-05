// Deterministic 3-year P&L, discounted cash flow (NPV), payback interpolation,
// telescoping monthly variance bridge, sensitivity ranking, and CFO stage-gate rules.

import {
  SYSTEM_FOOTPRINT,
  FINANCIAL_MODEL_CONSTANTS,
  PILOT_PLAN_ASSUMPTIONS,
  LEVER_SPECS
} from './scenarios.js';

export function clampLevers(raw = {}) {
  const out = {};
  for (const spec of LEVER_SPECS) {
    const fallback = PILOT_PLAN_ASSUMPTIONS[spec.key];
    const num = Number.isFinite(Number(raw[spec.key])) ? Number(raw[spec.key]) : fallback;
    out[spec.key] = Math.min(spec.max, Math.max(spec.min, num));
  }
  return out;
}

export function computeFullScaleMonthlyEconomics(rawLevers) {
  const levers = clampLevers(rawLevers);
  const c = FINANCIAL_MODEL_CONSTANTS;

  const eligibleEncounters = SYSTEM_FOOTPRINT.fullScaleClinics * c.eligibleEncountersPerClinicMonth;
  const completedEncounters = eligibleEncounters * (levers.clinicCompletionPct / 100);
  const referredPatients = completedEncounters * c.referralEligibleShare;
  const initiatedStarts = referredPatients * (levers.referralPullThroughPct / 100);

  const intakeRevenueUsd = completedEncounters * c.intakeCareManagementUsd;
  const mixShare = levers.reimbursementMixPct / 100;
  const blendedStartMarginUsd =
    mixShare * c.valueBasedSpecialtyStartUsd + (1 - mixShare) * c.feeForServiceStartUsd;
  const specialtyRevenueUsd = initiatedStarts * blendedStartMarginUsd;
  const grossRevenueUsd = intakeRevenueUsd + specialtyRevenueUsd;

  const excessMinutes = Math.max(0, levers.clinicianMinutesPerEncounter - c.clinicianSlotCeilingMinutes);
  const laborPerEncounterUsd =
    levers.clinicianMinutesPerEncounter * c.clinicianCostPerMinuteUsd +
    excessMinutes * c.overtimeFrictionPerExcessMinuteUsd;
  const clinicianLaborUsd = completedEncounters * laborPerEncounterUsd;

  const fixedOpsUsd = c.fullScaleMonthlyFixedOpsUsd;
  const netContributionUsd = grossRevenueUsd - clinicianLaborUsd - fixedOpsUsd;

  return {
    levers,
    eligibleEncounters,
    completedEncounters,
    referredPatients,
    initiatedStarts,
    blendedStartMarginUsd,
    intakeRevenueUsd,
    specialtyRevenueUsd,
    grossRevenueUsd,
    laborPerEncounterUsd,
    clinicianLaborUsd,
    fixedOpsUsd,
    netContributionUsd
  };
}

function findWaveForMonth(month) {
  return (
    SYSTEM_FOOTPRINT.waveSchedule.find(
      (w) => month >= w.months[0] && month <= w.months[1]
    ) || SYSTEM_FOOTPRINT.waveSchedule[SYSTEM_FOOTPRINT.waveSchedule.length - 1]
  );
}

export function computeThreeYearSchedule(rawLevers) {
  const full = computeFullScaleMonthlyEconomics(rawLevers);
  const c = FINANCIAL_MODEL_CONSTANTS;
  const monthlyRate = Math.pow(1 + c.annualDiscountRate, 1 / 12) - 1;

  const months = [];
  let cumulativeCashFlowUsd = 0;
  let npv3YearUsd = 0;
  let totalCapexUsd = 0;

  for (let m = 1; m <= c.horizonMonths; m += 1) {
    const wave = findWaveForMonth(m);
    const grossRevenueUsd = full.grossRevenueUsd * wave.footprintShare;
    const clinicianLaborUsd = full.clinicianLaborUsd * wave.footprintShare;
    const fixedOpsUsd = full.fixedOpsUsd * wave.fixedOpsFactor;
    const capexUsd = wave.capexOutlayMonth === m ? wave.capexUsd : 0;
    totalCapexUsd += capexUsd;

    const netCashFlowUsd = grossRevenueUsd - clinicianLaborUsd - fixedOpsUsd - capexUsd;
    const prevCumulative = cumulativeCashFlowUsd;
    cumulativeCashFlowUsd += netCashFlowUsd;

    const discountFactor = 1 / Math.pow(1 + monthlyRate, m);
    const discountedCashFlowUsd = netCashFlowUsd * discountFactor;
    npv3YearUsd += discountedCashFlowUsd;

    months.push({
      month: m,
      waveId: wave.id,
      waveLabel: wave.label,
      activeClinics: wave.clinics,
      activePharmacies: wave.pharmacies,
      grossRevenueUsd,
      clinicianLaborUsd,
      fixedOpsUsd,
      capexUsd,
      netCashFlowUsd,
      prevCumulativeUsd: prevCumulative,
      cumulativeCashFlowUsd,
      discountedCashFlowUsd
    });
  }

  let paybackMonths = null;
  if (cumulativeCashFlowUsd >= 0) {
    let lastNegativeIdx = -1;
    for (let i = 0; i < months.length; i += 1) {
      if (months[i].cumulativeCashFlowUsd < 0) {
        lastNegativeIdx = i;
      }
    }
    if (lastNegativeIdx === -1) {
      paybackMonths = 1.0;
    } else if (lastNegativeIdx + 1 < months.length) {
      const crossing = months[lastNegativeIdx + 1];
      const deficit = Math.abs(crossing.prevCumulativeUsd);
      const fraction = crossing.netCashFlowUsd > 0 ? deficit / crossing.netCashFlowUsd : 1;
      paybackMonths = Math.round((crossing.month - 1 + fraction) * 10) / 10;
    }
  }

  const years = [1, 2, 3].map((yr) => {
    const slice = months.slice((yr - 1) * 12, yr * 12);
    const sum = (key) => slice.reduce((acc, row) => acc + row[key], 0);
    return {
      year: yr,
      label:
        yr === 1
          ? 'Year 1 (Waves 1 & 2 ramp)'
          : yr === 2
            ? 'Year 2 (180-clinic run rate)'
            : 'Year 3 (Steady-state scale)',
      grossRevenueUsd: sum('grossRevenueUsd'),
      clinicianLaborUsd: sum('clinicianLaborUsd'),
      fixedOpsUsd: sum('fixedOpsUsd'),
      capexUsd: sum('capexUsd'),
      netCashFlowUsd: sum('netCashFlowUsd'),
      discountedCashFlowUsd: sum('discountedCashFlowUsd')
    };
  });

  return {
    levers: full.levers,
    fullScaleMonthly: full,
    months,
    years,
    totalCapexUsd,
    cumulative3YearPnlUsd: cumulativeCashFlowUsd,
    npv3YearUsd,
    paybackMonths
  };
}

export function computeVarianceBridge(rawLevers, planLevers = PILOT_PLAN_ASSUMPTIONS) {
  const actual = clampLevers(rawLevers);
  const plan = clampLevers(planLevers);

  const s0 = computeFullScaleMonthlyEconomics(plan).netContributionUsd;
  const s1 = computeFullScaleMonthlyEconomics({
    ...plan,
    clinicCompletionPct: actual.clinicCompletionPct
  }).netContributionUsd;
  const s2 = computeFullScaleMonthlyEconomics({
    ...plan,
    clinicCompletionPct: actual.clinicCompletionPct,
    referralPullThroughPct: actual.referralPullThroughPct
  }).netContributionUsd;
  const s3 = computeFullScaleMonthlyEconomics({
    ...plan,
    clinicCompletionPct: actual.clinicCompletionPct,
    referralPullThroughPct: actual.referralPullThroughPct,
    reimbursementMixPct: actual.reimbursementMixPct
  }).netContributionUsd;
  const s4 = computeFullScaleMonthlyEconomics(actual).netContributionUsd;

  const steps = [
    {
      id: 'completion',
      leverKey: 'clinicCompletionPct',
      label: 'Clinic completion volume',
      planDisplay: `${plan.clinicCompletionPct}%`,
      actualDisplay: `${actual.clinicCompletionPct}%`,
      deltaUsd: s1 - s0,
      runningTotalUsd: s1
    },
    {
      id: 'pullThrough',
      leverKey: 'referralPullThroughPct',
      label: '30-day specialty pull-through',
      planDisplay: `${plan.referralPullThroughPct}%`,
      actualDisplay: `${actual.referralPullThroughPct}%`,
      deltaUsd: s2 - s1,
      runningTotalUsd: s2
    },
    {
      id: 'reimbursementMix',
      leverKey: 'reimbursementMixPct',
      label: 'Value-based & pharmacy mix',
      planDisplay: `${plan.reimbursementMixPct}%`,
      actualDisplay: `${actual.reimbursementMixPct}%`,
      deltaUsd: s3 - s2,
      runningTotalUsd: s3
    },
    {
      id: 'clinicianTime',
      leverKey: 'clinicianMinutesPerEncounter',
      label: 'Clinician encounter duration',
      planDisplay: `${plan.clinicianMinutesPerEncounter.toFixed(1)} min`,
      actualDisplay: `${actual.clinicianMinutesPerEncounter.toFixed(1)} min`,
      deltaUsd: s4 - s3,
      runningTotalUsd: s4
    }
  ];

  const negativeSteps = [...steps].filter((st) => st.deltaUsd < -500).sort((a, b) => a.deltaUsd - b.deltaUsd);
  const primaryDrag = negativeSteps[0] || null;

  return {
    planMonthlyNetUsd: s0,
    actualMonthlyNetUsd: s4,
    totalVarianceUsd: s4 - s0,
    steps,
    primaryDrag
  };
}

export function computeSensitivityRanking(rawLevers) {
  const baseLevers = clampLevers(rawLevers);
  const baseNpv = computeThreeYearSchedule(baseLevers).npv3YearUsd;

  const rows = LEVER_SPECS.map((spec) => {
    const lowInput = Math.max(spec.min, baseLevers[spec.key] - spec.shockDelta);
    const highInput = Math.min(spec.max, baseLevers[spec.key] + spec.shockDelta);

    const lowNpv = computeThreeYearSchedule({ ...baseLevers, [spec.key]: lowInput }).npv3YearUsd;
    const highNpv = computeThreeYearSchedule({ ...baseLevers, [spec.key]: highInput }).npv3YearUsd;

    const inverse = spec.key === 'clinicianMinutesPerEncounter';
    const downsideNpvUsd = inverse ? highNpv : lowNpv;
    const upsideNpvUsd = inverse ? lowNpv : highNpv;
    const downsideLabel = inverse ? `${highInput.toFixed(1)} min` : `${lowInput}%`;
    const upsideLabel = inverse ? `${lowInput.toFixed(1)} min` : `${highInput}%`;

    return {
      key: spec.key,
      label: spec.shortLabel,
      fullLabel: spec.label,
      baseValue: baseLevers[spec.key],
      unit: spec.unit,
      downsideLabel,
      upsideLabel,
      downsideDeltaUsd: downsideNpvUsd - baseNpv,
      upsideDeltaUsd: upsideNpvUsd - baseNpv,
      swingUsd: Math.abs(upsideNpvUsd - downsideNpvUsd)
    };
  });

  rows.sort((a, b) => b.swingUsd - a.swingUsd);
  return rows.map((row, idx) => ({
    ...row,
    rank: idx + 1
  }));
}

export function evaluateFinancialCase(rawLevers) {
  const schedule = computeThreeYearSchedule(rawLevers);
  const planSchedule = computeThreeYearSchedule(PILOT_PLAN_ASSUMPTIONS);
  const bridge = computeVarianceBridge(schedule.levers, PILOT_PLAN_ASSUMPTIONS);
  const sensitivity = computeSensitivityRanking(schedule.levers);
  const c = FINANCIAL_MODEL_CONSTANTS;

  const steadyStateNet = schedule.fullScaleMonthly.netContributionUsd;
  const npv = schedule.npv3YearUsd;
  const payback = schedule.paybackMonths;
  const minutes = schedule.levers.clinicianMinutesPerEncounter;

  let gate = 'Redesign Workflow';
  let gateCode = 'redesign';
  let headline = '';
  let nextMove = '';

  if (steadyStateNet <= 0 || npv <= c.retireFloorNpvUsd) {
    gate = 'Retire';
    gateCode = 'retire';
    headline = 'Retire rollout and reallocate capital before Wave 1 commitment';
    nextMove =
      'Full-scale unit margin is negative under current conversion and payer mix, so workflow tuning alone cannot recover fixed clinical overhead.';
  } else if (
    npv >= c.scaleGateMinNpvUsd &&
    payback !== null &&
    payback <= c.scaleGateMaxPaybackMonths &&
    minutes <= c.scaleGateMaxClinicianMinutes
  ) {
    gate = 'Scale';
    gateCode = 'scale';
    headline = 'Approve $1.25M Wave 1 capital release across 60 clinics and 80 pharmacies';
    nextMove =
      'Economics clear the 9% hurdle rate, payback lands inside 24 months, and encounter time stays within the 12-minute visit slot.';
  } else {
    gate = 'Redesign Workflow';
    gateCode = 'redesign';
    const topDragText = bridge.primaryDrag
      ? `${bridge.primaryDrag.label.toLowerCase()} (${bridge.primaryDrag.actualDisplay} vs ${bridge.primaryDrag.planDisplay} plan)`
      : 'encounter duration and referral pull-through';
    headline = 'Hold Wave 1 capex and redesign pilot workflow before scaling';
    nextMove = `Steady-state margin is positive, proving clinical viability, yet ${topDragText} keeps 3-year return below the $1.50M hurdle.`;
  }

  return {
    gate,
    gateCode,
    headline,
    nextMove,
    levers: schedule.levers,
    planComparison: {
      planNpv3YearUsd: planSchedule.npv3YearUsd,
      planCumulative3YearPnlUsd: planSchedule.cumulative3YearPnlUsd,
      planPaybackMonths: planSchedule.paybackMonths
    },
    schedule,
    bridge,
    sensitivity
  };
}
