// Public entry point for the Published-Evidence Pharmacy Pilot-to-Scale Desk engine.

import {
  PUBLISHED_EVIDENCE_STUDIES,
  SCALE_GATE_CONSTANTS,
  SCALE_GATE_SLIDER_SPECS,
  SCALE_GATE_PATHS,
  WEEK1_DATA_BUCKETS,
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
  getScaleGatePathById,
  clampScaleGateSliders,
  evaluateScaleGate
} from './scale-gate.js';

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

function mapPresetToPathId(presetId) {
  if (presetId === 'wave1-remediated') return 'gated';
  if (presetId === 'adverse-stress') return 'stress';
  return 'naive';
}

export function createInitialState(presetId = 'month6-actuals') {
  const preset = getPresetById(presetId);
  const pathId = mapPresetToPathId(preset.id);
  const pathSpec = getScaleGatePathById(pathId);
  return {
    presetId: preset.id,
    scalePathId: pathSpec.id,
    workflowMode: pathSpec.workflowMode,
    scaleSliders: { ...pathSpec.sliders },
    levers: { ...preset.levers },
    dependencies: { ...preset.dependencies },
    raidStatuses: { ...preset.raidStatuses },
    replaySafety: { ...preset.replaySafety }
  };
}

export function evaluateDeskState(state = {}) {
  const fallback = createInitialState(state.presetId);
  const scaleGate = evaluateScaleGate({
    pathId: state.scalePathId || fallback.scalePathId,
    workflowMode: state.workflowMode || fallback.workflowMode,
    sliders: state.scaleSliders || fallback.scaleSliders
  });
  const finance = evaluateFinancialCase(state.levers || fallback.levers);
  const backlog = evaluateBacklog(state.dependencies || fallback.dependencies);
  const governance = evaluateGovernance({
    raidStatuses: state.raidStatuses || fallback.raidStatuses,
    replaySafety: state.replaySafety || fallback.replaySafety
  });

  return {
    footprint: SYSTEM_FOOTPRINT,
    presetId: state.presetId || fallback.presetId,
    scaleGate,
    finance,
    backlog,
    governance,
    evidence: PUBLISHED_EVIDENCE_STUDIES,
    week1Buckets: WEEK1_DATA_BUCKETS
  };
}

export {
  PUBLISHED_EVIDENCE_STUDIES,
  SCALE_GATE_CONSTANTS,
  SCALE_GATE_SLIDER_SPECS,
  SCALE_GATE_PATHS,
  WEEK1_DATA_BUCKETS,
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
  getScaleGatePathById,
  clampScaleGateSliders,
  evaluateScaleGate,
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
