#!/usr/bin/env node
// Executive CLI for Harborline Health Pilot-to-Scale Desk.

import {
  SCENARIO_PRESETS,
  createInitialState,
  evaluateDeskState
} from '../src/engine/index.js';

function formatUsdCompact(usd) {
  const sign = usd < 0 ? '-' : '+';
  const abs = Math.abs(usd);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`;
  return `${sign}$${Math.round(abs)}`;
}

function parseArgs(argv) {
  const opts = {
    all: false,
    json: false,
    help: false,
    scenario: 'month6-actuals',
    overrides: {}
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--all') opts.all = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--scenario' && argv[i + 1]) {
      opts.scenario = argv[i + 1];
      i += 1;
    } else if (arg === '--completion' && argv[i + 1]) {
      opts.overrides.clinicCompletionPct = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--pull-through' && argv[i + 1]) {
      opts.overrides.referralPullThroughPct = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--mix' && argv[i + 1]) {
      opts.overrides.reimbursementMixPct = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--minutes' && argv[i + 1]) {
      opts.overrides.clinicianMinutesPerEncounter = Number(argv[i + 1]);
      i += 1;
    }
  }
  return opts;
}

function renderScenarioReport(presetLabel, result) {
  const { finance, backlog, governance, footprint } = result;
  const paybackText =
    finance.schedule.paybackMonths === null
      ? 'No payback in 36 mo'
      : `${finance.schedule.paybackMonths.toFixed(1)} mo`;

  const lines = [
    `${footprint.systemName} · ${presetLabel}`,
    `  Footprint: ${footprint.pilotClinics} pilot clinics -> ${footprint.fullScaleClinics} clinics / ${footprint.fullScalePharmacies} pharmacies`,
    `  CFO Gate:  [${finance.gate.toUpperCase()}]  3-yr NPV ${formatUsdCompact(finance.schedule.npv3YearUsd)} | 3-yr P&L ${formatUsdCompact(finance.schedule.cumulative3YearPnlUsd)} | Payback ${paybackText}`,
    `  Bridge:    Plan ${formatUsdCompact(finance.bridge.planMonthlyNetUsd)}/mo -> Current ${formatUsdCompact(finance.bridge.actualMonthlyNetUsd)}/mo (Delta ${formatUsdCompact(finance.bridge.totalVarianceUsd)}/mo)`,
    `  PM Rank #1: ${backlog.topPick.id} ${backlog.topPick.title} (score ${backlog.topPick.weightedScore.toFixed(1)} | ${backlog.readyFeedCount}/${backlog.totalFeedCount} feeds verified | ${backlog.blockedAiCount} AI wrappers held)`,
    `  PMO Gate:  [${governance.gate.toUpperCase()}]  ${governance.openCriticalCount} critical RAID blockers | ${governance.failedSafetyCount} failed safety checks`,
    `  Next move: ${finance.nextMove}`
  ];
  return lines.join('\n');
}

function printHelp() {
  const helpText = [
    'Pilot-to-Scale Desk CLI (Harborline Health synthetic rollout)',
    '',
    'Usage:',
    '  node ./bin/pilot-desk.mjs --all',
    '  node ./bin/pilot-desk.mjs --scenario month6-actuals',
    '  node ./bin/pilot-desk.mjs --scenario wave1-remediated --json',
    '  node ./bin/pilot-desk.mjs --completion 74 --pull-through 68 --mix 54 --minutes 9.5',
    '',
    'Scenarios:',
    ...SCENARIO_PRESETS.map((p) => `  ${p.id.padEnd(20)} ${p.label}`)
  ].join('\n');
  console.log(helpText);
}

const opts = parseArgs(process.argv.slice(2));

if (opts.help) {
  printHelp();
  process.exit(0);
}

if (opts.all) {
  const reports = SCENARIO_PRESETS.map((preset) => {
    const state = createInitialState(preset.id);
    return {
      preset,
      result: evaluateDeskState(state)
    };
  });

  if (opts.json) {
    console.log(JSON.stringify(reports.map((r) => r.result), null, 2));
  } else {
    console.log(
      reports.map((r) => renderScenarioReport(r.preset.label, r.result)).join('\n\n')
    );
  }
  process.exit(0);
}

const state = createInitialState(opts.scenario);
state.levers = {
  ...state.levers,
  ...opts.overrides
};
const matchingPreset = SCENARIO_PRESETS.find((p) => p.id === state.presetId) || SCENARIO_PRESETS[0];
const evaluation = evaluateDeskState(state);

if (opts.json) {
  console.log(JSON.stringify(evaluation, null, 2));
} else {
  console.log(renderScenarioReport(matchingPreset.label, evaluation));
}
