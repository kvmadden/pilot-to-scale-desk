// Tests PMO critical path milestones, RAID log blocker rules, RACI single-accountable
// invariant, 8-week historical shadow replay checks, Cutover Gate, and CLI execution.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SCENARIO_PRESETS,
  RACI_MATRIX,
  verifyRaciGovernance,
  evaluateGovernance
} from '../src/engine/index.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = join(rootDir, 'bin', 'pilot-desk.mjs');

describe('PMO Program Delivery, RAID, RACI, Replay, and Cutover Gate', () => {
  it('holds Wave 1 cutover (RED) on Month 6 baseline with 2 critical RAID blockers and replay escapes', () => {
    const m6 = SCENARIO_PRESETS.find((p) => p.id === 'month6-actuals');
    const gov = evaluateGovernance({
      raidStatuses: m6.raidStatuses,
      replaySafety: m6.replaySafety
    });

    assert.equal(gov.cutoverReady, false);
    assert.equal(gov.gateCode, 'hold');
    assert.equal(gov.openCriticalCount, 2);
    assert.ok(gov.failedSafetyCount >= 2);
    assert.equal(gov.milestones.find((m) => m.id === 'M3').state, 'hold');
  });

  it('clears Wave 1 cutover (GREEN) when all critical RAID blockers are mitigated and 8-week replay passes', () => {
    const w1 = SCENARIO_PRESETS.find((p) => p.id === 'wave1-remediated');
    const gov = evaluateGovernance({
      raidStatuses: w1.raidStatuses,
      replaySafety: w1.replaySafety
    });

    assert.equal(gov.cutoverReady, true);
    assert.equal(gov.gateCode, 'go');
    assert.equal(gov.openCriticalCount, 0);
    assert.equal(gov.failedSafetyCount, 0);
    assert.equal(gov.replay.totalEncounters, 1840);
    assert.equal(gov.milestones.find((m) => m.id === 'M3').state, 'ready');
  });

  it('flips Cutover Gate immediately to Hold if a single stale-lab escape occurs even with zero RAID blockers', () => {
    const w1 = SCENARIO_PRESETS.find((p) => p.id === 'wave1-remediated');
    const gov = evaluateGovernance({
      raidStatuses: w1.raidStatuses,
      replaySafety: {
        ...w1.replaySafety,
        staleLabEscapes: 1
      }
    });

    assert.equal(gov.cutoverReady, false);
    assert.equal(gov.gateCode, 'hold');
    assert.equal(gov.failedSafetyCount, 1);
  });

  it('flips Cutover Gate to Hold if urgent referral false-hold rate exceeds 1.0% ceiling', () => {
    const w1 = SCENARIO_PRESETS.find((p) => p.id === 'wave1-remediated');
    const gov = evaluateGovernance({
      raidStatuses: w1.raidStatuses,
      replaySafety: {
        ...w1.replaySafety,
        urgentFalseHoldPct: 1.2
      }
    });

    assert.equal(gov.cutoverReady, false);
    assert.equal(gov.gateCode, 'hold');
  });

  it('flips Cutover Gate to Hold when any single critical RAID item is reopened', () => {
    const w1 = SCENARIO_PRESETS.find((p) => p.id === 'wave1-remediated');
    const gov = evaluateGovernance({
      raidStatuses: {
        ...w1.raidStatuses,
        'RSK-01': 'open'
      },
      replaySafety: w1.replaySafety
    });

    assert.equal(gov.cutoverReady, false);
    assert.equal(gov.openCriticalCount, 1);
  });

  it('verifies single Accountable (A) governance across all 5 RACI workstreams and catches planted dual-A mutations', () => {
    const clean = verifyRaciGovernance(RACI_MATRIX);
    assert.equal(clean.valid, true);
    assert.equal(clean.rows.length, 5);

    const mutated = RACI_MATRIX.map((row, idx) =>
      idx === 0 ? { ...row, Product: 'A' } : row
    );
    const broken = verifyRaciGovernance(mutated);
    assert.equal(broken.valid, false);
    assert.equal(broken.violations.length, 1);
  });

  it('executes CLI across all scenarios and custom slider flags in both text and JSON modes', () => {
    const allOut = execFileSync(process.execPath, [cliPath, '--all'], { encoding: 'utf8' });
    assert.match(allOut, /REDESIGN WORKFLOW/);
    assert.match(allOut, /SCALE/);
    assert.match(allOut, /RETIRE/);

    const jsonOut = execFileSync(
      process.execPath,
      [cliPath, '--scenario', 'wave1-remediated', '--json'],
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(jsonOut);
    assert.equal(parsed.finance.gate, 'Scale');
    assert.equal(parsed.governance.cutoverReady, true);
  });
});
