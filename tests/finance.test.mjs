// Tests deterministic 3-year P&L, NPV discounting, payback interpolation,
// exact additive variance bridge identity, sensitivity ranking, and CFO gates.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PILOT_PLAN_ASSUMPTIONS,
  SCENARIO_PRESETS,
  clampLevers,
  computeFullScaleMonthlyEconomics,
  computeThreeYearSchedule,
  computeVarianceBridge,
  computeSensitivityRanking,
  evaluateFinancialCase
} from '../src/engine/index.js';

describe('CFO Business Case, NPV, Payback, and Variance Gate', () => {
  it('evaluates Pilot Plan baseline to a positive Scale verdict with sub-24-month payback', () => {
    const res = evaluateFinancialCase(PILOT_PLAN_ASSUMPTIONS);
    assert.equal(res.gate, 'Scale');
    assert.equal(res.gateCode, 'scale');
    assert.ok(res.schedule.npv3YearUsd > 1_500_000, `Expected NPV > $1.5M, got ${res.schedule.npv3YearUsd}`);
    assert.ok(res.schedule.cumulative3YearPnlUsd > res.schedule.npv3YearUsd);
    assert.ok(res.schedule.paybackMonths !== null && res.schedule.paybackMonths <= 24.0);
    assert.equal(res.schedule.totalCapexUsd, 2_100_000);
  });

  it('triggers Redesign Workflow on Month 6 pilot actuals and names the primary variance drag', () => {
    const m6 = SCENARIO_PRESETS.find((p) => p.id === 'month6-actuals');
    const res = evaluateFinancialCase(m6.levers);
    assert.equal(res.gate, 'Redesign Workflow');
    assert.equal(res.gateCode, 'redesign');
    assert.ok(res.schedule.fullScaleMonthly.netContributionUsd > 0, 'Steady-state monthly unit margin remains positive');
    assert.ok(res.schedule.npv3YearUsd < 1_500_000, 'Current drag keeps 3-year NPV below Scale hurdle');
    assert.ok(res.bridge.primaryDrag !== null);
  });

  it('triggers Scale on Wave 1 post-remediation target assumptions', () => {
    const w1 = SCENARIO_PRESETS.find((p) => p.id === 'wave1-remediated');
    const res = evaluateFinancialCase(w1.levers);
    assert.equal(res.gate, 'Scale');
    assert.ok(res.schedule.npv3YearUsd > 3_500_000);
    assert.ok(res.schedule.paybackMonths !== null && res.schedule.paybackMonths < 20.0);
  });

  it('triggers Retire when adverse payer mix and conversion drive full-scale monthly margin negative', () => {
    const stress = SCENARIO_PRESETS.find((p) => p.id === 'adverse-stress');
    const res = evaluateFinancialCase(stress.levers);
    assert.equal(res.gate, 'Retire');
    assert.equal(res.gateCode, 'retire');
    assert.ok(res.schedule.fullScaleMonthly.netContributionUsd < 0);
    assert.equal(res.schedule.paybackMonths, null);
  });

  it('holds Scale to Redesign Workflow if clinician encounter time exceeds 12.0 minutes despite high revenue', () => {
    const overloaded = evaluateFinancialCase({
      clinicCompletionPct: 84,
      referralPullThroughPct: 78,
      reimbursementMixPct: 66,
      clinicianMinutesPerEncounter: 13.5
    });
    assert.ok(overloaded.schedule.npv3YearUsd > 1_500_000);
    assert.equal(overloaded.gate, 'Redesign Workflow');
  });

  it('preserves exact telescoping additive identity across the 4-step monthly variance bridge', () => {
    const testCases = [
      SCENARIO_PRESETS[0].levers,
      SCENARIO_PRESETS[1].levers,
      SCENARIO_PRESETS[2].levers,
      { clinicCompletionPct: 88, referralPullThroughPct: 41, reimbursementMixPct: 72, clinicianMinutesPerEncounter: 19.5 },
      { clinicCompletionPct: 52, referralPullThroughPct: 81, reimbursementMixPct: 29, clinicianMinutesPerEncounter: 6.5 }
    ];

    for (const sample of testCases) {
      const bridge = computeVarianceBridge(sample, PILOT_PLAN_ASSUMPTIONS);
      const sumDeltas = bridge.steps.reduce((acc, s) => acc + s.deltaUsd, 0);
      assert.ok(
        Math.abs(bridge.planMonthlyNetUsd + sumDeltas - bridge.actualMonthlyNetUsd) < 1e-6,
        'Plan plus four sequential variance steps must equal actual monthly net contribution'
      );
      assert.ok(Math.abs(sumDeltas - bridge.totalVarianceUsd) < 1e-6);
    }
  });

  it('produces zero variance across all 4 bridge steps when levers match Pilot Plan', () => {
    const bridge = computeVarianceBridge(PILOT_PLAN_ASSUMPTIONS, PILOT_PLAN_ASSUMPTIONS);
    assert.equal(bridge.totalVarianceUsd, 0);
    for (const step of bridge.steps) {
      assert.equal(step.deltaUsd, 0);
    }
  });

  it('applies overtime capacity friction above the 12-minute clinician encounter slot ceiling', () => {
    const atCeiling = computeFullScaleMonthlyEconomics({
      ...PILOT_PLAN_ASSUMPTIONS,
      clinicianMinutesPerEncounter: 12.0
    });
    const aboveCeiling = computeFullScaleMonthlyEconomics({
      ...PILOT_PLAN_ASSUMPTIONS,
      clinicianMinutesPerEncounter: 14.0
    });
    const perMinuteBelow = atCeiling.laborPerEncounterUsd / 12.0;
    const marginalPerMinuteAbove = (aboveCeiling.laborPerEncounterUsd - atCeiling.laborPerEncounterUsd) / 2.0;
    assert.ok(Math.abs(perMinuteBelow - 1.65) < 1e-6);
    assert.ok(Math.abs(marginalPerMinuteAbove - 2.10) < 1e-6);
  });

  it('clamps out-of-range financial inputs safely to valid domain bounds', () => {
    const clamped = clampLevers({
      clinicCompletionPct: 999,
      referralPullThroughPct: -20,
      reimbursementMixPct: 'not-a-number',
      clinicianMinutesPerEncounter: 2.0
    });
    assert.equal(clamped.clinicCompletionPct, 90);
    assert.equal(clamped.referralPullThroughPct, 35);
    assert.equal(clamped.reimbursementMixPct, PILOT_PLAN_ASSUMPTIONS.reimbursementMixPct);
    assert.equal(clamped.clinicianMinutesPerEncounter, 6.0);
  });

  it('ranks all 4 operating levers in strictly non-increasing order of 3-year NPV swing', () => {
    const ranked = computeSensitivityRanking(SCENARIO_PRESETS[0].levers);
    assert.equal(ranked.length, 4);
    assert.deepEqual(ranked.map((r) => r.rank), [1, 2, 3, 4]);
    for (let i = 0; i < ranked.length - 1; i += 1) {
      assert.ok(ranked[i].swingUsd >= ranked[i + 1].swingUsd);
      assert.ok(ranked[i].upsideDeltaUsd > 0);
      assert.ok(ranked[i].downsideDeltaUsd < 0);
    }
  });

  it('reconciles 36 monthly cash flows to the 3 annual rollup totals without drift', () => {
    const sched = computeThreeYearSchedule(PILOT_PLAN_ASSUMPTIONS);
    assert.equal(sched.months.length, 36);
    assert.equal(sched.years.length, 3);
    const sumYearsNet = sched.years.reduce((acc, y) => acc + y.netCashFlowUsd, 0);
    const sumYearsNpv = sched.years.reduce((acc, y) => acc + y.discountedCashFlowUsd, 0);
    assert.ok(Math.abs(sumYearsNet - sched.cumulative3YearPnlUsd) < 1e-6);
    assert.ok(Math.abs(sumYearsNpv - sched.npv3YearUsd) < 1e-6);
  });
});
