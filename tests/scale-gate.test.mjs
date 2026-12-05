// Tests Published-Evidence Per-1,000-Starts Scale-Gate Simulator,
// Path A (HOLD) vs Path B (GO) vs Stress (STOP) verdicts, bridge reconciliation,
// published study citations, and Dave's 3-bucket Week-1 Data Ask.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PUBLISHED_EVIDENCE_STUDIES,
  SCALE_GATE_PATHS,
  WEEK1_DATA_BUCKETS,
  clampScaleGateSliders,
  evaluateScaleGate
} from '../src/engine/index.js';

describe('Published-Evidence Scale-Gate Simulator, Citations, and Week-1 Data Ask', () => {
  it('evaluates Path A (Scale Manual Counter Chases Now) to HOLD / REDESIGN WORKFLOW', () => {
    const res = evaluateScaleGate({ pathId: 'naive' });
    assert.equal(res.verdict, 'HOLD');
    assert.equal(res.verdictCode, 'hold');
    assert.equal(res.badgeLabel, 'HOLD · REDESIGN WORKFLOW');
    assert.equal(res.benchClearsCeiling, false);
    assert.equal(res.coldChainRtsDragUsd, -28_000);
  });

  it('evaluates Path B (Gate Behind Day-18 Pre-Check & EHR/PA Readiness) to GO / WAVE-1 SCALE', () => {
    const res = evaluateScaleGate({ pathId: 'gated' });
    assert.equal(res.verdict, 'GO');
    assert.equal(res.verdictCode, 'go');
    assert.equal(res.badgeLabel, 'GO · WAVE-1 SCALE');
    assert.equal(res.benchClearsCeiling, true);
    assert.equal(res.marginClearsHurdle, true);
    assert.ok(res.netMarginPer1000Usd >= 75_000);
    assert.equal(res.coldChainRtsDragUsd, -6_000);
  });

  it('evaluates $0-fee high-bench-drag stress preset to STOP / DO NOT SCALE', () => {
    const res = evaluateScaleGate({ pathId: 'stress' });
    assert.equal(res.verdict, 'STOP');
    assert.equal(res.verdictCode, 'stop');
    assert.equal(res.badgeLabel, 'STOP · DO NOT SCALE');
    assert.ok(res.netMarginPer1000Usd <= -65_000);
  });

  it('flips Path B from GO to HOLD when bench minutes exceed the 6.0-minute store staffing ceiling', () => {
    const overloaded = evaluateScaleGate({
      pathId: 'gated',
      sliders: {
        persistenceLiftPts: 18,
        benchMinutesPerIntervention: 9.5,
        payerPersistenceFeePepm: 24
      }
    });
    assert.ok(overloaded.netMarginPer1000Usd >= 75_000, 'Margin still clears +$75k hurdle');
    assert.equal(overloaded.benchClearsCeiling, false);
    assert.equal(overloaded.verdict, 'HOLD');
  });

  it('reconciles all 4 Per-1,000-Starts Margin Bridge rows identically to netMarginPer1000Usd', () => {
    for (const path of SCALE_GATE_PATHS) {
      const res = evaluateScaleGate({ pathId: path.id });
      const sumBridge = res.bridgeRows.reduce((acc, r) => acc + r.amountUsd, 0);
      assert.equal(sumBridge, res.netMarginPer1000Usd);
      assert.equal(res.achievedPersistence12MoPct, 50 + res.sliders.persistenceLiftPts);
    }
  });

  it('clamps out-of-bounds slider values safely to valid domain ranges', () => {
    const clamped = clampScaleGateSliders({
      persistenceLiftPts: 99,
      benchMinutesPerIntervention: -4,
      payerPersistenceFeePepm: 'invalid'
    });
    assert.equal(clamped.persistenceLiftPts, 25);
    assert.equal(clamped.benchMinutesPerIntervention, 2.0);
    assert.equal(clamped.payerPersistenceFeePepm, SCALE_GATE_PATHS[0].sliders.payerPersistenceFeePepm);
  });

  it('includes all required published GLP-1 studies and exact public figures', () => {
    const flatText = JSON.stringify(PUBLISHED_EVIDENCE_STUDIES);
    for (const token of [
      '10.1111/dom.70004',
      '2,306',
      '50%',
      '14%',
      '24%',
      '35%',
      '12%',
      '18%',
      '14.4%',
      'Blue Health Intelligence',
      '>30%',
      'Gasoyan',
      '47.6%',
      '11.8%',
      '14.6%',
      'PHTI',
      '$6,829',
      '$7,973',
      'Prime Therapeutics',
      '+$4,490',
      'EnReachRx',
      '$65 to $100 PEPM'
    ]) {
      assert.ok(flatText.includes(token), `Expected published evidence token "${token}"`);
    }
  });

  it('structures Week-1 Data Ask into Dave 3 buckets: Likely already has, Could find, Would have to pull', () => {
    assert.deepEqual(
      WEEK1_DATA_BUCKETS.map((b) => b.title),
      ['Likely already has', 'Could find', 'Would have to pull']
    );
    const askText = JSON.stringify(WEEK1_DATA_BUCKETS);
    assert.match(askText, /return-to-stock/);
    assert.match(askText, /EnReachRx/);
    assert.match(askText, /Surescripts RxChange/);
    assert.match(askText, /25 test vs 25 control stores/);
  });
});
