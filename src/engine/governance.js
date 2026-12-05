// Program delivery critical path, RAID log filtering and state transitions,
// RACI single-accountable verification, 8-week shadow replay checks, and Cutover Gate.

import {
  CRITICAL_PATH_MILESTONES,
  BASE_RAID_LOG,
  RACI_MATRIX,
  REPLAY_WEEKLY_BASELINE
} from './scenarios.js';

const RACI_ROLES = ['Clinical', 'Product', 'Engineering', 'Compliance', 'FieldOps'];

export function verifyRaciGovernance(matrix = RACI_MATRIX) {
  const violations = [];
  const rows = matrix.map((row) => {
    const accountableRoles = RACI_ROLES.filter((role) => row[role] === 'A');
    const responsibleRoles = RACI_ROLES.filter((role) => row[role] === 'R');
    const valid = accountableRoles.length === 1 && responsibleRoles.length >= 1;
    if (!valid) {
      violations.push(
        `${row.workstream}: expected 1 Accountable and >=1 Responsible, saw A=${accountableRoles.length}, R=${responsibleRoles.length}`
      );
    }
    return {
      ...row,
      accountableCount: accountableRoles.length,
      responsibleCount: responsibleRoles.length,
      valid
    };
  });

  return {
    valid: violations.length === 0,
    violations,
    rows
  };
}

export function evaluateGovernance({
  raidStatuses = {},
  replaySafety = {},
  raciMatrix = RACI_MATRIX
} = {}) {
  const raidRows = BASE_RAID_LOG.map((item) => {
    const defaultStatus = item.type === 'Decision' ? 'locked' : 'open';
    const status = raidStatuses[item.id] || defaultStatus;
    const isCriticalOpen = item.severity === 'critical' && status === 'open';
    return {
      ...item,
      status,
      isCriticalOpen
    };
  });

  const openCriticalItems = raidRows.filter((r) => r.isCriticalOpen);
  const openHighItems = raidRows.filter((r) => r.severity === 'high' && r.status === 'open');

  const staleLabEscapes = Number.isFinite(Number(replaySafety.staleLabEscapes))
    ? Math.max(0, Math.round(Number(replaySafety.staleLabEscapes)))
    : 3;
  const urgentFalseHoldPct = Number.isFinite(Number(replaySafety.urgentFalseHoldPct))
    ? Math.max(0, Number(replaySafety.urgentFalseHoldPct))
    : 1.4;
  const clinicianSignoffComplete = Boolean(replaySafety.clinicianSignoffComplete);

  const raci = verifyRaciGovernance(raciMatrix);

  const totalReplayEncounters = REPLAY_WEEKLY_BASELINE.reduce((acc, w) => acc + w.encounters, 0);
  const meanAgreementPct =
    Math.round(
      (REPLAY_WEEKLY_BASELINE.reduce((acc, w) => acc + w.ruleAgreementPct, 0) /
        REPLAY_WEEKLY_BASELINE.length) *
        10
    ) / 10;

  const safetyChecks = [
    {
      id: 'stale-lab-zero',
      label: 'Zero expired (>90d) renal lab escapes in 8-week replay',
      measured: `${staleLabEscapes} escapes`,
      threshold: '0 escapes',
      passed: staleLabEscapes === 0
    },
    {
      id: 'urgent-false-hold',
      label: 'Urgent cardiometabolic referral false-hold rate',
      measured: `${urgentFalseHoldPct.toFixed(1)}%`,
      threshold: '<= 1.0%',
      passed: urgentFalseHoldPct <= 1.0
    },
    {
      id: 'clinical-committee-signoff',
      label: 'Medical & Pharmacy Governance Committee sign-off',
      measured: clinicianSignoffComplete ? 'Signed' : 'Pending',
      threshold: 'Signed',
      passed: clinicianSignoffComplete
    },
    {
      id: 'raci-single-accountable',
      label: 'Single Accountable (A) owner across all 5 workstreams',
      measured: raci.valid ? '5 of 5 valid' : `${5 - raci.violations.length} of 5 valid`,
      threshold: '5 of 5 valid',
      passed: raci.valid
    }
  ];

  const failedSafetyChecks = safetyChecks.filter((c) => !c.passed);
  const cutoverReady = openCriticalItems.length === 0 && failedSafetyChecks.length === 0;

  const milestones = CRITICAL_PATH_MILESTONES.map((m) => {
    let state = 'scheduled';
    let stateLabel = 'Scheduled';
    if (m.id === 'M1') {
      const m1Open = raidRows.find((r) => r.id === 'ISS-01')?.status === 'open';
      state = m1Open ? 'blocked' : 'complete';
      stateLabel = m1Open ? 'Blocked' : 'Complete';
    } else if (m.id === 'M2') {
      const replayClean = staleLabEscapes === 0 && urgentFalseHoldPct <= 1.0;
      state = replayClean ? 'complete' : 'blocked';
      stateLabel = replayClean ? 'Verified' : 'Action needed';
    } else if (m.id === 'M3') {
      state = cutoverReady ? 'ready' : 'hold';
      stateLabel = cutoverReady ? 'Cleared' : 'Hold gate';
    }
    return {
      ...m,
      state,
      stateLabel
    };
  });

  let gate = 'Hold Cutover';
  let gateCode = 'hold';
  let headline = '';
  let nextMove = '';

  if (cutoverReady) {
    gate = 'Go for Wave 1 Cutover';
    gateCode = 'go';
    headline = 'Wave 1 cutover gate is green for 60 clinics and 80 pharmacies';
    nextMove =
      'Zero critical RAID blockers remain open and 1,840 replayed encounters cleared every clinical safety check.';
  } else {
    const primaryBlocker =
      openCriticalItems[0]?.title ||
      failedSafetyChecks[0]?.label ||
      'open pre-cutover safety verification';
    const reasonParts = [];
    if (openCriticalItems.length > 0) {
      reasonParts.push(
        `${openCriticalItems.length} critical RAID blocker${openCriticalItems.length === 1 ? '' : 's'}`
      );
    }
    if (failedSafetyChecks.length > 0) {
      reasonParts.push(
        `${failedSafetyChecks.length} clinical safety check${failedSafetyChecks.length === 1 ? '' : 's'}`
      );
    }
    headline = `Hold Wave 1 cutover: ${reasonParts.join(' and ')} unresolved`;
    nextMove = `Clear next: ${primaryBlocker}.`;
  }

  return {
    gate,
    gateCode,
    cutoverReady,
    headline,
    nextMove,
    milestones,
    raidRows,
    openCriticalCount: openCriticalItems.length,
    openHighCount: openHighItems.length,
    safetyChecks,
    failedSafetyCount: failedSafetyChecks.length,
    replay: {
      weeks: REPLAY_WEEKLY_BASELINE,
      totalEncounters: totalReplayEncounters,
      meanAgreementPct,
      staleLabEscapes,
      urgentFalseHoldPct,
      clinicianSignoffComplete
    },
    raci
  };
}
