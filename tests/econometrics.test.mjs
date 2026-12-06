import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateClusterRobustDiD,
  computeClusteredMdePower,
  computeBiopharmaGrossToNetWaterfall,
  simulatePilotValueOfInformation,
} from '../src/engine/index.js';

function buildSyntheticStorePanel({
  storesPerArm = 20,
  prePeriods = [-4, -3, -2, -1],
  postPeriods = [1, 2, 3, 4, 5, 6],
  trueDidLift = 0.08,
  treatedPreSlope = 0.0,
  storeEffectScale = 0.02,
  storePostShockScale = 0.0,
}) {
  const rows = [];
  for (let arm = 0; arm <= 1; arm += 1) {
    for (let s = 0; s < storesPerArm; s += 1) {
      const clusterId = `${arm === 1 ? 'T' : 'C'}-${String(s + 1).padStart(2, '0')}`;
      // Deterministic persistent store intercept + store-specific post-regime serial correlation
      const storeIntercept = ((s % 7) - 3) * (storeEffectScale / 3);
      const storePostShock = (((s % 8) - 3.5) / 3.5) * storePostShockScale;
      const allPeriods = [...prePeriods, ...postPeriods];
      for (const t of allPeriods) {
        const post = t > 0 ? 1 : 0;
        const commonTrend = 0.003 * t;
        const preDivergence = arm === 1 && post === 0 ? treatedPreSlope * (t - prePeriods[0]) : 0;
        const microJitter = (((s * 13 + (t + 10) * 7) % 11) - 5) * 0.0015;
        const outcome =
          0.52 +
          0.015 * arm +
          commonTrend +
          storeIntercept +
          (post === 1 ? storePostShock : 0) +
          preDivergence +
          (arm === 1 && post === 1 ? trueDidLift : 0) +
          microJitter;
        rows.push({
          clusterId,
          treated: arm,
          period: t,
          post,
          outcome,
        });
      }
    }
  }
  return rows;
}

describe('Difference-in-Differences (DiD) with Liang-Zeger CR1 cluster-robust SEs and parallel-trends gate', () => {
  it('recovers the true treatment effect, inflates cluster-robust SE above naive i.i.d. OLS SE under store serial correlation, and clears parallel trends', () => {
    const panel = buildSyntheticStorePanel({
      storesPerArm: 24,
      trueDidLift: 0.075,
      treatedPreSlope: 0.0,
      storeEffectScale: 0.005,
      storePostShockScale: 0.045,
    });

    const res = estimateClusterRobustDiD(panel);
    assert.equal(res.clusterCount, 48);
    assert.ok(Math.abs(res.didEstimate - 0.075) < 0.004);
    assert.ok(res.clusterRobustSe > 1.4 * res.naiveOlsSe);
    assert.ok(res.tStat > 4.0);
    assert.ok(res.pValueTwoSided < 0.001);
    assert.equal(res.preTrendTest.parallelTrendsPass, true);
    assert.equal(res.gateVerdict, 'GO');
    assert.equal(res.rationale.includes(';'), false);
    assert.equal(/\u2014/.test(res.rationale), false);
  });

  it('flags pre-intervention slope divergence and flips DiD gateVerdict to HOLD even when post lift looks positive', () => {
    const violatedPanel = buildSyntheticStorePanel({
      storesPerArm: 24,
      trueDidLift: 0.09,
      treatedPreSlope: 0.025, // steep pre-intervention divergence in treatment arm
      storeEffectScale: 0.03,
    });

    const res = estimateClusterRobustDiD(violatedPanel);
    assert.equal(res.preTrendTest.parallelTrendsPass, false);
    assert.ok(Math.abs(res.preTrendTest.tStat) > 2.5);
    assert.equal(res.gateVerdict, 'HOLD');
    assert.match(res.rationale, /parallel/i);
  });

  it('reproduces exact 2x2 cell-mean difference-in-differences algebra on balanced panels', () => {
    const panel = buildSyntheticStorePanel({
      storesPerArm: 12,
      trueDidLift: 0.062,
      treatedPreSlope: 0.0,
    });
    const res = estimateClusterRobustDiD(panel);

    const mean = (arr) => arr.reduce((s, r) => s + r.outcome, 0) / arr.length;
    const tPost = mean(panel.filter((r) => r.treated === 1 && r.post === 1));
    const tPre = mean(panel.filter((r) => r.treated === 1 && r.post === 0));
    const cPost = mean(panel.filter((r) => r.treated === 0 && r.post === 1));
    const cPre = mean(panel.filter((r) => r.treated === 0 && r.post === 0));
    const manualDid = (tPost - tPre) - (cPost - cPre);

    assert.ok(Math.abs(res.didEstimate - manualDid) < 1e-10);
  });

  it('triggers STOP when post-intervention DiD estimate is statistically negative with parallel pre-trends intact', () => {
    const adversePanel = buildSyntheticStorePanel({
      storesPerArm: 20,
      trueDidLift: -0.055,
      treatedPreSlope: 0.0,
    });
    const res = estimateClusterRobustDiD(adversePanel);
    assert.equal(res.preTrendTest.parallelTrendsPass, true);
    assert.ok(res.didEstimate < -0.04);
    assert.equal(res.gateVerdict, 'STOP');
  });

  it('computes Kish design effect 1 + (m - 1)*rho and increases MDE monotonically with ICC', () => {
    const iccZero = computeClusteredMdePower({
      clustersPerArm: 46,
      startsPerCluster: 30,
      icc: 0.0,
      baselineRate: 0.40,
      alpha: 0.05,
      power: 0.80,
      targetEffect: 0.08,
    });
    const iccTwoPct = computeClusteredMdePower({
      clustersPerArm: 46,
      startsPerCluster: 30,
      icc: 0.02,
      baselineRate: 0.40,
      alpha: 0.05,
      power: 0.80,
      targetEffect: 0.08,
    });
    const iccEightPct = computeClusteredMdePower({
      clustersPerArm: 46,
      startsPerCluster: 30,
      icc: 0.08,
      baselineRate: 0.40,
      alpha: 0.05,
      power: 0.80,
      targetEffect: 0.08,
    });

    assert.ok(Math.abs(iccZero.designEffect - 1.0) < 1e-12);
    assert.ok(Math.abs(iccTwoPct.designEffect - 1.58) < 1e-12); // 1 + 29 * 0.02 = 1.58
    assert.ok(iccTwoPct.mdeAbsolute > iccZero.mdeAbsolute);
    assert.ok(iccEightPct.mdeAbsolute > iccTwoPct.mdeAbsolute);
    assert.ok(iccTwoPct.achievedPowerAtTarget > 0.80);
  });
});

describe('Biopharma Gross-to-Net (GTN) waterfall and 340B duplicate-discount guard', () => {
  it('reconciles every WAC-to-Net waterfall step identically and blocks 340B Medicaid duplicate discounts', () => {
    const gtn = computeBiopharmaGrossToNetWaterfall({
      wacPerUnitUsd: 1050,
      promptPayDiscountPct: 2.0,
      commercialRebatePct: 42.0,
      pbmAdminFeePct: 3.5,
      partDRebatePct: 38.0,
      medicaidStatutoryRebatePct: 23.1,
      medicaidInflationPenaltyPct: 12.0,
      ceiling340bDiscountPct: 35.1,
      copayCardAvgBenefitUsd: 150,
      copayAccumulatorLeakageFactor: 1.25,
      channelUnits: {
        commercialNon340b: 500,
        commercial340b: 80,
        medicarePartDNon340b: 200,
        medicaidNon340b: 120,
        medicaid340bCarveIn: 100, // Must receive 340B ceiling discount ONLY, zero Medicaid rebate!
      },
    });

    assert.equal(gtn.totalUnits, 1000);
    assert.equal(gtn.grossWacUsd, 1050000);

    const sumDeductions =
      gtn.promptPayDiscountUsd +
      gtn.formularyRebateUsd +
      gtn.pbmAdminFeeUsd +
      gtn.copayAssistanceUsd +
      gtn.discount340bUsd +
      gtn.medicaidRebateUsd;

    assert.ok(Math.abs(gtn.grossWacUsd - sumDeductions - gtn.netRevenueUsd) < 1e-6);
    assert.ok(gtn.duplicateDiscountGuard.medicaid340bUnitsProtected === 100);
    assert.ok(gtn.duplicateDiscountGuard.duplicateMedicaidRebatePreventedUsd > 35000);
    assert.equal(gtn.federalCopayExclusionCompliant, true);
    assert.ok(gtn.netToGrossRatio > 0.35 && gtn.netToGrossRatio < 0.75);
  });

  it('enforces zero copay-card spend when all units are federal Medicare Part D or Medicaid', () => {
    const federalOnly = computeBiopharmaGrossToNetWaterfall({
      wacPerUnitUsd: 1000,
      copayCardAvgBenefitUsd: 200,
      channelUnits: {
        commercialNon340b: 0,
        commercial340b: 0,
        medicarePartDNon340b: 600,
        medicaidNon340b: 400,
        medicaid340bCarveIn: 0,
      },
    });
    assert.equal(federalOnly.copayAssistanceUsd, 0);
    assert.equal(federalOnly.federalCopayExclusionCompliant, true);
  });

  it('carves commercial 340B units out of commercial formulary rebates so ceiling discounts never double-count', () => {
    const pure340b = computeBiopharmaGrossToNetWaterfall({
      wacPerUnitUsd: 1000,
      commercialRebatePct: 45,
      pbmAdminFeePct: 4,
      ceiling340bDiscountPct: 34,
      copayCardAvgBenefitUsd: 0,
      channelUnits: {
        commercialNon340b: 0,
        commercial340b: 250,
        medicarePartDNon340b: 0,
        medicaidNon340b: 0,
        medicaid340bCarveIn: 0,
      },
    });
    assert.equal(pure340b.formularyRebateUsd, 0);
    assert.equal(pure340b.pbmAdminFeeUsd, 0);
    assert.equal(pure340b.discount340bUsd, 250 * 1000 * 0.34);
    assert.equal(pure340b.duplicateDiscountGuard.duplicateCommercialRebatePreventedUsd, 250 * 1000 * 0.45);
  });
});

describe('Deterministic seeded Monte Carlo Value-of-Information (EVPI / EVSI) pilot stage-gate simulator', () => {
  it('is 100% deterministic for a fixed seed, satisfies 0 <= EVSI <= EVPI, and recommends a 12-week pilot when ENGS > 0', () => {
    const params = {
      seed: 20261206,
      draws: 4000,
      priorMeanLift: 0.045,
      priorSdLift: 0.045,
      enterpriseCapexUsd: 1450000,
      valuePerLiftPoint3YrPvUsd: 340000, // e.g., 4.5 pts * $340k = $1.53M PV vs $1.45M capex -> high decision uncertainty!
      pilotCostUsd: 95000,
      pilotStoresPerArm: 25,
      pilotStartsPerStore: 30,
      pilotIcc: 0.02,
    };

    const runA = simulatePilotValueOfInformation(params);
    const runB = simulatePilotValueOfInformation(params);

    assert.equal(runA.evpiUsd, runB.evpiUsd);
    assert.equal(runA.evsiUsd, runB.evsiUsd);
    assert.equal(runA.engsUsd, runB.engsUsd);

    // Fundamental Raiffa-Schlaifer Value-of-Information ordering: 0 <= EVSI <= EVPI
    assert.ok(runA.evpiUsd > 150000);
    assert.ok(runA.evsiUsd > 0);
    assert.ok(runA.evsiUsd <= runA.evpiUsd + 1e-6);
    assert.ok(Math.abs(runA.engsUsd - (runA.evsiUsd - params.pilotCostUsd)) < 1e-9);
    assert.equal(runA.engsUsd > 0, true);
    assert.equal(runA.recommendPilotBeforeCapex, true);
  });

  it('drives EVSI toward EVPI as pilot sample size grows large and shrinks EVPI toward zero when prior uncertainty vanishes', () => {
    const smallPilot = simulatePilotValueOfInformation({
      seed: 42,
      draws: 3000,
      priorMeanLift: 0.042,
      priorSdLift: 0.04,
      enterpriseCapexUsd: 1450000,
      valuePerLiftPoint3YrPvUsd: 340000,
      pilotCostUsd: 80000,
      pilotStoresPerArm: 8,
      pilotStartsPerStore: 20,
      pilotIcc: 0.02,
    });
    const largePilot = simulatePilotValueOfInformation({
      seed: 42,
      draws: 3000,
      priorMeanLift: 0.042,
      priorSdLift: 0.04,
      enterpriseCapexUsd: 1450000,
      valuePerLiftPoint3YrPvUsd: 340000,
      pilotCostUsd: 80000,
      pilotStoresPerArm: 120,
      pilotStartsPerStore: 60,
      pilotIcc: 0.02,
    });
    assert.ok(largePilot.evsiUsd > smallPilot.evsiUsd);
    assert.ok(largePilot.evsiUsd <= largePilot.evpiUsd + 1e-6);

    const nearCertainSuccess = simulatePilotValueOfInformation({
      seed: 42,
      draws: 1000,
      priorMeanLift: 0.12,
      priorSdLift: 0.001,
      enterpriseCapexUsd: 1000000,
      valuePerLiftPoint3YrPvUsd: 340000,
      pilotCostUsd: 80000,
    });
    assert.equal(nearCertainSuccess.evpiUsd, 0);
    assert.equal(nearCertainSuccess.recommendPilotBeforeCapex, false);
  });
});
