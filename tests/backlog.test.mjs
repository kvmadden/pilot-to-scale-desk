// Tests dependency-weighted product backlog re-ranking, AI provenance penalties,
// PRD guardrails, and matched-cohort structure.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKLOG_FEATURES,
  UPSTREAM_DEPENDENCIES,
  evaluateBacklog
} from '../src/engine/index.js';

describe('PM Dependency-Weighted Backlog Ranker and Guardrails', () => {
  it('blocks fragile AI wrappers and ranks deterministic workflow foundations first when provenance feeds are off', () => {
    const res = evaluateBacklog({
      hl7LabProvenance: false,
      rxnormFormularySync: false,
      dispenseWebhook: false,
      auditTelemetry: false
    });

    assert.equal(res.readyFeedCount, 0);
    assert.equal(res.blockedAiCount, 3);
    assert.equal(res.topPick.id, 'BL-01', 'Zero-dependency missing-lab router leads when external feeds are unverified');

    const aiItems = res.ranked.filter((item) => item.category === 'ai_wrapper');
    for (const ai of aiItems) {
      assert.equal(ai.statusCode, 'blocked');
      assert.ok(ai.rank >= 5, `Expected blocked AI wrapper ${ai.id} in bottom ranks, saw rank ${ai.rank}`);
      assert.ok(ai.rankShift < 0, `Expected negative rank shift vs naive ROI for ${ai.id}`);
    }
  });

  it('promotes cited AI clinical brief to Rank #1 once HL7 lab provenance and override audit telemetry are verified', () => {
    const before = evaluateBacklog({
      hl7LabProvenance: false,
      rxnormFormularySync: true,
      dispenseWebhook: false,
      auditTelemetry: false
    });
    const briefBefore = before.ranked.find((f) => f.id === 'BL-05');
    assert.equal(briefBefore.statusCode, 'blocked');
    assert.ok(briefBefore.rank >= 5);

    const after = evaluateBacklog({
      hl7LabProvenance: true,
      rxnormFormularySync: true,
      dispenseWebhook: false,
      auditTelemetry: true
    });
    const briefAfter = after.ranked.find((f) => f.id === 'BL-05');
    assert.equal(briefAfter.statusCode, 'ready');
    assert.equal(briefAfter.rank, 1);
  });

  it('clears all 3 AI wrappers and aligns weighted scores with full ROI when all 4 upstream feeds are ready', () => {
    const allReady = evaluateBacklog({
      hl7LabProvenance: true,
      rxnormFormularySync: true,
      dispenseWebhook: true,
      auditTelemetry: true
    });

    assert.equal(allReady.readyFeedCount, UPSTREAM_DEPENDENCIES.length);
    assert.equal(allReady.blockedAiCount, 0);
    assert.equal(allReady.ranked.length, BACKLOG_FEATURES.length);

    for (const item of allReady.ranked) {
      assert.equal(item.statusCode, 'ready');
      assert.equal(item.reworkPenalty, 0);
      assert.equal(item.weightedScore, item.naiveScore);
    }
  });

  it('lifts Point-of-Prescribing Plan Tier Card ahead of unverified features when RxNorm formulary sync alone is ready', () => {
    const m6 = evaluateBacklog({
      hl7LabProvenance: false,
      rxnormFormularySync: true,
      dispenseWebhook: false,
      auditTelemetry: false
    });

    assert.equal(m6.ranked[0].id, 'BL-03');
    assert.equal(m6.ranked[1].id, 'BL-01');
  });

  it('monotonically increases weighted priority score for every dependent feature as its required feeds turn on', () => {
    const none = evaluateBacklog({});
    const partial = evaluateBacklog({ hl7LabProvenance: true });
    const full = evaluateBacklog({
      hl7LabProvenance: true,
      rxnormFormularySync: true,
      dispenseWebhook: true,
      auditTelemetry: true
    });

    const paNone = none.ranked.find((f) => f.id === 'BL-06').weightedScore;
    const paPartial = partial.ranked.find((f) => f.id === 'BL-06').weightedScore;
    const paFull = full.ranked.find((f) => f.id === 'BL-06').weightedScore;

    assert.ok(paNone < paPartial, `Expected partial provenance (${paPartial}) > none (${paNone})`);
    assert.ok(paPartial < paFull, `Expected full provenance (${paFull}) > partial (${paPartial})`);
  });

  it('includes matched-cohort difference-in-differences metrics and 3 clinical safety stop guardrails in PRD spec', () => {
    const res = evaluateBacklog({});
    assert.equal(res.prd.cohortComparison.length, 4);
    assert.equal(res.prd.safetyGuardrails.length, 3);
    assert.ok(res.prd.nonGoals.length >= 3);
  });
});
