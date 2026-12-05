// Verifies the unified 3-lens GLP-1 Desk architecture:
// - Top-level SUITE_LENSES switcher (Store Day-18 Continuity, Payer Scale Gate, Starter Pricing Math)
// - Lens 1 Store Day-18 Continuity queue across all 5 counter blockers and 4 FDA DailyMed labels
// - Lens 3 Starter Pricing Math ($349 x 2 -> $499 usual price) exact fourth-fill break-even invariants

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GLP1_FDA_LABELS,
  CONTINUITY_FILTER_TABS,
  CONTINUITY_QUEUE_CASES,
  evaluateContinuityQueue,
  PRICING_ASSUMPTIONS,
  PRICING_SCENARIOS,
  forecastPricingOffer,
  computePricingBreakEvens,
  evaluatePricingState
} from '../src/engine/index.js';
import { SUITE_LENSES } from '../src/ui/app.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('Unified 3-Lens GLP-1 Desk: Store Day-18 Continuity, Payer Scale Gate, and Starter Pricing Math', () => {
  it('exposes the 3 top-level GLP-1 Desk lenses and punchy plain-English brand subtitle in index.html', () => {
    assert.deepEqual(
      SUITE_LENSES.map((l) => l.id),
      ['continuity', 'scale-gate', 'pricing']
    );

    const html = readFileSync(join(rootDir, 'index.html'), 'utf8');
    assert.match(html, /GLP-1 Desk/);
    assert.match(html, /First-90-day refill continuity, payer scale gates, and starter pricing math/);
    assert.match(html, /id="suite-lens-tabs"/);
    assert.match(html, /id="lens-tabs"/);
  });

  it('models all 4 FDA DailyMed GLP-1 dose ladders and missed-dose windows accurately', () => {
    assert.deepEqual(GLP1_FDA_LABELS.wegovy.stepsMg, [0.25, 0.5, 1.0, 1.7, 2.4]);
    assert.deepEqual(GLP1_FDA_LABELS.zepbound.stepsMg, [2.5, 5, 7.5, 10, 12.5, 15]);
    assert.deepEqual(GLP1_FDA_LABELS.ozempic.stepsMg, [0.25, 0.5, 1.0, 2.0]);
    assert.deepEqual(GLP1_FDA_LABELS.mounjaro.stepsMg, [2.5, 5, 7.5, 10, 12.5, 15]);

    assert.match(GLP1_FDA_LABELS.wegovy.missedDoseRule, /48 hours/);
    assert.match(GLP1_FDA_LABELS.zepbound.missedDoseRule, /96 hours/);
    assert.match(GLP1_FDA_LABELS.zepbound.contraceptiveNote, /4 weeks/);
    assert.match(GLP1_FDA_LABELS.ozempic.missedDoseRule, /5 days/);
  });

  it('covers all 5 store Day-18 continuity blockers with 6 clocks each and filters deterministically', () => {
    assert.equal(CONTINUITY_QUEUE_CASES.length, 5);
    assert.deepEqual(
      CONTINUITY_FILTER_TABS.map((t) => t.id),
      ['all', 'titration', 'pa-cliff', 'coupon-cap', 'stockout', 'gi-check']
    );

    for (const c of CONTINUITY_QUEUE_CASES) {
      assert.equal(c.clocks.length, 6, `${c.id} should define 6 continuity clocks`);
      assert.equal(c.steps.today.length, 4, `${c.id} should define 4 legacy steps`);
      assert.equal(c.steps.scan.length, 4, `${c.id} should define 4 Day-18 scan steps`);
    }

    const paFiltered = evaluateContinuityQueue({ filterCategory: 'pa-cliff', mode: 'scan' });
    assert.equal(paFiltered.filteredCases.length, 1);
    assert.equal(paFiltered.activeCase.id, 'pa-cliff');
    assert.ok(paFiltered.flaggedClockCount >= 3);
  });

  it('computes exact fourth-fill break-even thresholds: 80% min Fill-3 return and 9% max insurance switching', () => {
    assert.equal(PRICING_ASSUMPTIONS.offerPrice, 349);
    assert.equal(PRICING_ASSUMPTIONS.cashPrice, 499);
    assert.equal(PRICING_ASSUMPTIONS.refillReturnPct, 85);

    const be = computePricingBreakEvens();
    assert.equal(be.minFillThreeWholePct, 80);
    assert.equal(be.maxSwitchingWholePct, 9);
    assert.equal(be.baseYearOneNetUsd, 258_478);
    assert.equal(be.stress25YearOneNetUsd, -402_250);
    assert.equal(be.return70YearOneNetUsd, -100_717);
    assert.equal(be.return90YearOneNetUsd, 406_975);
    assert.equal(be.usualFourthPer1000, 123);
    assert.equal(be.starterFourthPer1000, 172);
  });

  it('reconciles Starter (+$258,478, Month 7 payback), Hold ($0), and 25% Switching (-$402,250) forecasts', () => {
    const baseState = evaluatePricingState({ selectedOfferId: 'starter', scenarioId: 'base' });
    assert.equal(baseState.verdict, 'PAYS BACK');
    assert.equal(baseState.starter.yearOneNetUsd, 258_478);
    assert.equal(baseState.starter.settledCashFills, 32_425);
    assert.equal(baseState.starter.paybackMonth, 7);
    assert.equal(baseState.starter.paybackMonthNetUsd, 42_543);
    assert.equal(baseState.starter.patientFourFillTotalUsd, 1_696);
    assert.equal(baseState.starter.pharmacyMarginPerFillUsd, 27);
    assert.equal(baseState.starter.firstFillManufacturerNetUsd, 209);
    assert.equal(baseState.starter.regularNetPerFillUsd, 359);
    assert.equal(baseState.hold.yearOneNetUsd, 0);
    assert.equal(baseState.hold.settledCashFills, 23_900);

    const stressPreset = PRICING_SCENARIOS.find((s) => s.id === 'insurance-25');
    const stressState = evaluatePricingState({
      selectedOfferId: 'starter',
      scenarioId: 'insurance-25',
      settings: stressPreset.overrides
    });
    assert.equal(stressState.verdict, 'LOSES MONEY');
    assert.equal(stressState.starter.yearOneNetUsd, -402_250);
    assert.ok(stressState.starter.insuredDisplacedFills > 2_000);
  });

  it('shows permanent $349 price cut loses money (-$424k) despite higher volume (39,026 fills)', () => {
    const cutRes = forecastPricingOffer('cut');
    assert.equal(cutRes.settledCashFills, 39_026);
    assert.ok(cutRes.yearOneNetUsd < -420_000);
  });
});
