// Dependency-weighted product backlog ranker demonstrating mathematically why clearing
// upstream data and provenance dependencies beats shipping fragile AI wrappers first.

import {
  UPSTREAM_DEPENDENCIES,
  PRD_SPEC,
  BACKLOG_FEATURES
} from './scenarios.js';

export function normalizeDependencies(raw = {}) {
  const out = {};
  for (const dep of UPSTREAM_DEPENDENCIES) {
    out[dep.id] = Boolean(raw[dep.id]);
  }
  return out;
}

export function evaluateBacklog(rawDependencies = {}) {
  const dependencies = normalizeDependencies(rawDependencies);
  const depLookup = Object.fromEntries(UPSTREAM_DEPENDENCIES.map((d) => [d.id, d]));

  const naiveSorted = [...BACKLOG_FEATURES]
    .map((f) => ({
      id: f.id,
      naiveRoi: f.baseImpact / f.effortWeeks
    }))
    .sort((a, b) => b.naiveRoi - a.naiveRoi);
  const naiveRankById = Object.fromEntries(naiveSorted.map((item, idx) => [item.id, idx + 1]));

  const scored = BACKLOG_FEATURES.map((feature) => {
    const totalDeps = feature.requiredDeps.length;
    const clearedIds = feature.requiredDeps.filter((id) => dependencies[id]);
    const missingIds = feature.requiredDeps.filter((id) => !dependencies[id]);
    const depCoverage = totalDeps === 0 ? 1 : clearedIds.length / totalDeps;
    const naiveScore = Math.round((feature.baseImpact / feature.effortWeeks) * 10) / 10;

    let readinessFactor = 1;
    let reworkPenalty = 0;
    let status = 'Ready to build';
    let statusCode = 'ready';
    let rationale = 'All required EHR and provenance feeds are verified.';

    if (feature.category === 'ai_wrapper') {
      if (depCoverage === 1) {
        readinessFactor = 1.0;
        reworkPenalty = 0;
        status = 'Cleared for shadow eval';
        statusCode = 'ready';
        rationale = 'Provenance and audit feeds are live, clearing generative output for governed clinician review.';
      } else {
        readinessFactor = 0.22 + 0.38 * Math.pow(depCoverage, 2);
        reworkPenalty = 6.5 * (1 - depCoverage);
        status = 'Blocked: provenance gap';
        statusCode = 'blocked';
        const missingLabels = missingIds.map((id) => depLookup[id]?.shortLabel || id).join(', ');
        rationale = `Unverified inputs (${missingLabels}) create hallucination risk and clinician verification drag.`;
      }
    } else if (depCoverage < 1) {
      readinessFactor = 0.48 + 0.37 * depCoverage;
      reworkPenalty = 2.0 * (1 - depCoverage);
      status = 'Scoped behind interface';
      statusCode = 'conditional';
      const missingLabels = missingIds.map((id) => depLookup[id]?.shortLabel || id).join(', ');
      rationale = `Delivers partial workflow relief manually until ${missingLabels} connects.`;
    } else if (totalDeps === 0) {
      rationale = 'Zero external feed dependencies. Ships immediately on native EHR order sets.';
    }

    const rawWeighted = (feature.baseImpact / feature.effortWeeks) * readinessFactor - reworkPenalty;
    const weightedScore = Math.round(Math.max(0.8, rawWeighted) * 10) / 10;

    return {
      ...feature,
      naiveScore,
      naiveRank: naiveRankById[feature.id],
      depCoverage,
      clearedDeps: clearedIds,
      missingDeps: missingIds,
      dependencyPills: feature.requiredDeps.map((id) => ({
        id,
        label: depLookup[id]?.shortLabel || id,
        ready: Boolean(dependencies[id])
      })),
      readinessFactor: Math.round(readinessFactor * 100) / 100,
      reworkPenalty: Math.round(reworkPenalty * 10) / 10,
      weightedScore,
      status,
      statusCode,
      rationale
    };
  });

  scored.sort((a, b) => {
    if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
    return b.baseImpact - a.baseImpact;
  });

  const ranked = scored.map((item, idx) => {
    const rank = idx + 1;
    const rankShift = item.naiveRank - rank;
    return {
      ...item,
      rank,
      rankShift
    };
  });

  const readyFeedCount = UPSTREAM_DEPENDENCIES.filter((d) => dependencies[d.id]).length;
  const blockedAiCount = ranked.filter(
    (item) => item.category === 'ai_wrapper' && item.statusCode === 'blocked'
  ).length;
  const topPick = ranked[0];

  let headline = '';
  let nextMove = '';
  if (blockedAiCount > 0) {
    headline = `Sequence ${topPick.title.toLowerCase()} (#1) while ${blockedAiCount} AI wrapper${blockedAiCount === 1 ? '' : 's'} wait on provenance`;
    nextMove =
      'Clearing HL7 lab provenance and clinician override logs removes rework penalties before generative summaries touch clinic queues.';
  } else {
    headline = `All 4 data and provenance feeds verified: ${topPick.title.toLowerCase()} leads Wave 1 build`;
    nextMove =
      'With LOINC recency, formulary tiers, dispense webhooks, and audit telemetry live, AI-assisted briefs safely earn top priority.';
  }

  return {
    dependencies,
    upstreamCatalog: UPSTREAM_DEPENDENCIES.map((d) => ({
      ...d,
      ready: Boolean(dependencies[d.id])
    })),
    readyFeedCount,
    totalFeedCount: UPSTREAM_DEPENDENCIES.length,
    blockedAiCount,
    topPick,
    headline,
    nextMove,
    ranked,
    prd: PRD_SPEC
  };
}
