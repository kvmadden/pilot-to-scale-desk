// Public entry point for Harborline Health Pilot-to-Scale Desk engine.

import {
  SYSTEM_FOOTPRINT,
  FINANCIAL_MODEL_CONSTANTS,
  PILOT_PLAN_ASSUMPTIONS,
  LEVER_SPECS,
  UPSTREAM_DEPENDENCIES,
  PRD_SPEC,
  BACKLOG_FEATURES,
  CRITICAL_PATH_MILESTONES,
  BASE_RAID_LOG,
  RACI_MATRIX,
  REPLAY_WEEKLY_BASELINE,
  SCENARIO_PRESETS
} from './scenarios.js';

import {
  clampLevers,
  computeFullScaleMonthlyEconomics,
  computeThreeYearSchedule,
  computeVarianceBridge,
  computeSensitivityRanking,
  evaluateFinancialCase
} from './finance.js';

import {
  normalizeDependencies,
  evaluateBacklog
} from './backlog.js';

import {
  verifyRaciGovernance,
  evaluateGovernance
} from './governance.js';

export function getPresetById(presetId) {
  return SCENARIO_PRESETS.find((p) => p.id === presetId) || SCENARIO_PRESETS[0];
}

export function createInitialState(presetId = 'month6-actuals') {
  const preset = getPresetById(presetId);
  return {
    presetId: preset.id,
    levers: { ...preset.levers },
    dependencies: { ...preset.dependencies },
    raidStatuses: { ...preset.raidStatuses },
    replaySafety: { ...preset.replaySafety }
  };
}

export function evaluateDeskState(state = {}) {
  const fallback = createInitialState(state.presetId);
  const finance = evaluateFinancialCase(state.levers || fallback.levers);
  const backlog = evaluateBacklog(state.dependencies || fallback.dependencies);
  const governance = evaluateGovernance({
    raidStatuses: state.raidStatuses || fallback.raidStatuses,
    replaySafety: state.replaySafety || fallback.replaySafety
  });

  return {
    footprint: SYSTEM_FOOTPRINT,
    presetId: state.presetId || fallback.presetId,
    finance,
    backlog,
    governance
  };
}

export {
  SYSTEM_FOOTPRINT,
  FINANCIAL_MODEL_CONSTANTS,
  PILOT_PLAN_ASSUMPTIONS,
  LEVER_SPECS,
  UPSTREAM_DEPENDENCIES,
  PRD_SPEC,
  BACKLOG_FEATURES,
  CRITICAL_PATH_MILESTONES,
  BASE_RAID_LOG,
  RACI_MATRIX,
  REPLAY_WEEKLY_BASELINE,
  SCENARIO_PRESETS,
  clampLevers,
  computeFullScaleMonthlyEconomics,
  computeThreeYearSchedule,
  computeVarianceBridge,
  computeSensitivityRanking,
  evaluateFinancialCase,
  normalizeDependencies,
  evaluateBacklog,
  verifyRaciGovernance,
  evaluateGovernance
};
