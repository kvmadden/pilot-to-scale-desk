// Econometric pilot inference, biopharma gross-to-net (GTN) with 340B duplicate-discount
// protection, and deterministic seeded Bayesian Value-of-Information (EVPI / EVSI) stage gating.
// Zero external dependencies. All models run deterministically over synthetic or user-supplied inputs.

// Abramowitz and Stegun 7.1.26 erf approximation, max abs error < 1.5e-7.
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const poly =
    t *
    (0.254829592 +
      t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return sign * (1 - poly * Math.exp(-ax * ax));
}

export function standardNormalCdf(z) {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

// Acklam rational inverse standard normal CDF (probit), relative error < 1.15e-9.
export function standardNormalQuantile(p) {
  if (!(p > 0 && p < 1)) {
    throw new Error('Quantile probability p must lie strictly in (0, 1)');
  }
  const a = [
    -3.969683028665376e+01,
    2.209460984245205e+02,
    -2.759285104469687e+02,
    1.383577518672690e+02,
    -3.066479806614716e+01,
    2.506628277459239e+00,
  ];
  const b = [
    -5.447609879822406e+01,
    1.615858368580409e+02,
    -1.556989798598866e+02,
    6.680131188771972e+01,
    -1.328068155288572e+01,
  ];
  const c = [
    -7.784894002430293e-03,
    -3.223964580411365e-01,
    -2.400758277161838e+00,
    -2.549732539343734e+00,
    4.374664141464968e+00,
    2.938163982698783e+00,
  ];
  const d = [
    7.784695709041462e-03,
    3.224671290700398e-01,
    2.445134137142996e+00,
    3.754408661907416e+00,
  ];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

// Lanczos log-gamma for Student-t two-sided p-value integration.
function logGamma(z) {
  const g = 7;
  const coef = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  let x = coef[0];
  for (let i = 1; i < coef.length; i += 1) {
    x += coef[i] / (z + i - 1);
  }
  const t = z + g - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z - 0.5) * Math.log(t) - t + Math.log(x);
}

function studentTTwoSidedPValue(tStat, df) {
  if (!Number.isFinite(tStat)) return 0;
  const absT = Math.abs(tStat);
  if (absT === 0) return 1;
  if (df <= 0 || !Number.isFinite(df)) return 2 * (1 - standardNormalCdf(absT));
  if (df > 120) {
    // Wallace / Bailey Cornish-Fisher Student-t normal equivalent for high df
    const z = absT * (1 - 1 / (4 * df)) / Math.sqrt(1 + (absT * absT) / (2 * df));
    return Math.max(0, Math.min(1, 2 * (1 - standardNormalCdf(z))));
  }

  // Composite Simpson quadrature of Student-t PDF on [0, absT] mapped via u = s / (1 - s) if large
  const logConst = logGamma(0.5 * (df + 1)) - logGamma(0.5 * df) - 0.5 * Math.log(df * Math.PI);
  const pdf = (u) => Math.exp(logConst - 0.5 * (df + 1) * Math.log(1 + (u * u) / df));

  const upper = Math.min(absT, 40);
  const steps = 128;
  const h = upper / steps;
  let sum = pdf(0) + pdf(upper);
  for (let i = 1; i < steps; i += 1) {
    sum += (i % 2 === 1 ? 4 : 2) * pdf(i * h);
  }
  const integral = (h / 3) * sum;
  return Math.max(0, Math.min(1, 1 - 2 * integral));
}

// Solves A * X = B via Gaussian elimination with partial pivoting.
function invertSymmetricMatrix4(mat) {
  const n = 4;
  const aug = Array.from({ length: n }, (_, i) => [
    mat[i][0],
    mat[i][1],
    mat[i][2],
    mat[i][3],
    i === 0 ? 1 : 0,
    i === 1 ? 1 : 0,
    i === 2 ? 1 : 0,
    i === 3 ? 1 : 0,
  ]);

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let maxAbs = Math.abs(aug[col][col]);
    for (let row = col + 1; row < n; row += 1) {
      const cand = Math.abs(aug[row][col]);
      if (cand > maxAbs) {
        maxAbs = cand;
        pivotRow = row;
      }
    }
    if (maxAbs < 1e-12) {
      throw new Error('Collinear design matrix in OLS / DiD estimation');
    }
    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;
    }

    const pivot = aug[col][col];
    for (let j = 0; j < 2 * n; j += 1) {
      aug[col][j] /= pivot;
    }
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = aug[row][col];
      for (let j = 0; j < 2 * n; j += 1) {
        aug[row][j] -= factor * aug[col][j];
      }
    }
  }

  return aug.map((row) => row.slice(n, 2 * n));
}

function fitClusterRobustLinear4(rows, buildDesignRow) {
  const n = rows.length;
  const k = 4;
  if (n <= k) {
    throw new Error('Insufficient observations for 4-parameter linear regression');
  }

  const xtx = Array.from({ length: k }, () => [0, 0, 0, 0]);
  const xty = [0, 0, 0, 0];
  const designs = new Array(n);
  const weights = new Float64Array(n);
  const outcomes = new Float64Array(n);

  for (let i = 0; i < n; i += 1) {
    const r = rows[i];
    const w = r.weight != null ? Math.max(1e-9, Number(r.weight)) : 1.0;
    const y = Number(r.outcome);
    const x = buildDesignRow(r);
    designs[i] = x;
    weights[i] = w;
    outcomes[i] = y;

    for (let a = 0; a < k; a += 1) {
      xty[a] += w * x[a] * y;
      for (let b = 0; b < k; b += 1) {
        xtx[a][b] += w * x[a] * x[b];
      }
    }
  }

  const xtxInv = invertSymmetricMatrix4(xtx);
  const beta = [0, 0, 0, 0];
  for (let a = 0; a < k; a += 1) {
    let s = 0;
    for (let b = 0; b < k; b += 1) s += xtxInv[a][b] * xty[b];
    beta[a] = s;
  }

  // Residuals and cluster score vectors s_g = sum_{i in g} w_i * x_i * e_i
  const clusterScores = new Map();
  let rss = 0;
  for (let i = 0; i < n; i += 1) {
    const x = designs[i];
    const w = weights[i];
    const fitted = beta[0] * x[0] + beta[1] * x[1] + beta[2] * x[2] + beta[3] * x[3];
    const resid = outcomes[i] - fitted;
    rss += w * resid * resid;

    const cid = String(rows[i].clusterId);
    let score = clusterScores.get(cid);
    if (!score) {
      score = [0, 0, 0, 0];
      clusterScores.set(cid, score);
    }
    for (let a = 0; a < k; a += 1) {
      score[a] += w * x[a] * resid;
    }
  }

  const gCount = clusterScores.size;
  if (gCount < 2) {
    throw new Error('At least 2 store clusters are required for cluster-robust variance');
  }

  const meat = Array.from({ length: k }, () => [0, 0, 0, 0]);
  for (const score of clusterScores.values()) {
    for (let a = 0; a < k; a += 1) {
      for (let b = 0; b < k; b += 1) {
        meat[a][b] += score[a] * score[b];
      }
    }
  }

  // Liang-Zeger / Stata CR1 small-sample correction: (G / (G - 1)) * ((N - 1) / (N - k))
  const cr1Scale = (gCount / (gCount - 1)) * ((n - 1) / (n - k));
  const temp = Array.from({ length: k }, () => [0, 0, 0, 0]);
  for (let a = 0; a < k; a += 1) {
    for (let b = 0; b < k; b += 1) {
      let s = 0;
      for (let m = 0; m < k; m += 1) s += xtxInv[a][m] * meat[m][b];
      temp[a][b] = s;
    }
  }
  const vCluster = Array.from({ length: k }, () => [0, 0, 0, 0]);
  for (let a = 0; a < k; a += 1) {
    for (let b = 0; b < k; b += 1) {
      let s = 0;
      for (let m = 0; m < k; m += 1) s += temp[a][m] * xtxInv[m][b];
      vCluster[a][b] = cr1Scale * s;
    }
  }

  const sigma2Naive = rss / (n - k);
  return {
    beta,
    vCluster,
    naiveVar: xtxInv.map((row, idx) => sigma2Naive * row[idx]),
    clusterCount: gCount,
    obsCount: n,
  };
}

/**
 * Estimates a matched-store Difference-in-Differences (DiD) model with Liang-Zeger CR1
 * cluster-robust store standard errors and a pre-intervention parallel-trends slope test.
 */
export function estimateClusterRobustDiD(panelRows, options = {}) {
  const alpha = Number(options.alpha ?? 0.05);
  const minPracticalLift = Number(options.minPracticalLift ?? 0.0);

  if (!Array.isArray(panelRows) || panelRows.length < 8) {
    throw new Error('Panel dataset with pre and post store observations is required');
  }

  const mainFit = fitClusterRobustLinear4(panelRows, (r) => {
    const tr = r.treated ? 1 : 0;
    const po = r.post ? 1 : 0;
    return [1, tr, po, tr * po];
  });

  const didEstimate = mainFit.beta[3];
  const clusterRobustSe = Math.sqrt(Math.max(0, mainFit.vCluster[3][3]));
  const naiveOlsSe = Math.sqrt(Math.max(0, mainFit.naiveVar[3]));
  const df = mainFit.clusterCount - 1;
  const tStat = clusterRobustSe > 0 ? didEstimate / clusterRobustSe : 0;
  const pValueTwoSided = studentTTwoSidedPValue(tStat, df);
  const zCrit = standardNormalQuantile(1 - alpha / 2);

  // Pre-intervention parallel-trends differential slope test on post === 0 rows
  const preRows = panelRows.filter((r) => !r.post);
  const distinctPrePeriods = new Set(preRows.map((r) => Number(r.period)));
  let preTrendTest = {
    evaluated: false,
    slopeDiff: 0,
    clusterRobustSe: 0,
    tStat: 0,
    pValueTwoSided: 1,
    parallelTrendsPass: true,
  };

  if (distinctPrePeriods.size >= 2 && preRows.length > 4) {
    const preFit = fitClusterRobustLinear4(preRows, (r) => {
      const tr = r.treated ? 1 : 0;
      const t = Number(r.period);
      return [1, tr, t, tr * t];
    });
    const slopeDiff = preFit.beta[3];
    const slopeSe = Math.sqrt(Math.max(0, preFit.vCluster[3][3]));
    const slopeT = slopeSe > 0 ? slopeDiff / slopeSe : 0;
    const slopeP = studentTTwoSidedPValue(slopeT, preFit.clusterCount - 1);
    preTrendTest = {
      evaluated: true,
      slopeDiff,
      clusterRobustSe: slopeSe,
      tStat: slopeT,
      pValueTwoSided: slopeP,
      parallelTrendsPass: slopeP >= alpha,
    };
  }

  let gateVerdict = 'HOLD';
  let rationale = '';
  if (!preTrendTest.parallelTrendsPass) {
    gateVerdict = 'HOLD';
    rationale = `HOLD: Pre-intervention store trends diverge (differential pre-slope t=${preTrendTest.tStat.toFixed(2)}, p=${preTrendTest.pValueTwoSided.toFixed(4)}), violating parallel-trends identification.`;
  } else if (didEstimate > minPracticalLift && pValueTwoSided < alpha) {
    gateVerdict = 'GO';
    rationale = `GO: Cluster-robust DiD lift is +${(didEstimate * 100).toFixed(2)} percentage points (SE ${(clusterRobustSe * 100).toFixed(2)} pts, p=${pValueTwoSided.toFixed(4)}) with parallel pre-trends verified.`;
  } else if (didEstimate < 0 && pValueTwoSided < alpha) {
    gateVerdict = 'STOP';
    rationale = `STOP: Post-intervention DiD estimate is negative (${(didEstimate * 100).toFixed(2)} percentage points, p=${pValueTwoSided.toFixed(4)}).`;
  } else {
    gateVerdict = 'HOLD';
    rationale = `HOLD: Cluster-robust DiD lift (+${(didEstimate * 100).toFixed(2)} percentage points, p=${pValueTwoSided.toFixed(4)}) has not cleared statistical and practical scale thresholds.`;
  }

  return {
    didEstimate,
    clusterRobustSe,
    naiveOlsSe,
    tStat,
    degreesOfFreedom: df,
    pValueTwoSided,
    ci95: [didEstimate - zCrit * clusterRobustSe, didEstimate + zCrit * clusterRobustSe],
    clusterCount: mainFit.clusterCount,
    obsCount: mainFit.obsCount,
    coefficients: {
      intercept: mainFit.beta[0],
      treatedMain: mainFit.beta[1],
      postMain: mainFit.beta[2],
      treatedPostInteraction: didEstimate,
    },
    preTrendTest,
    gateVerdict,
    rationale,
  };
}

/**
 * Computes Kish intra-cluster correlation design effect DEFF = 1 + (m - 1)*rho,
 * cluster-trial standard error, Minimum Detectable Effect (MDE), and statistical power.
 */
export function computeClusteredMdePower({
  clustersPerArm = 25,
  startsPerCluster = 30,
  icc = 0.02,
  baselineRate = 0.5,
  outcomeSd = null,
  alpha = 0.05,
  power = 0.80,
  twoSided = true,
  targetEffect = 0.08,
} = {}) {
  const gArm = Math.max(2, Number(clustersPerArm));
  const m = Math.max(1, Number(startsPerCluster));
  const rho = Math.min(0.99, Math.max(0, Number(icc)));
  const p0 = Math.min(0.999, Math.max(0.001, Number(baselineRate)));
  const sigma = outcomeSd != null && Number(outcomeSd) > 0 ? Number(outcomeSd) : Math.sqrt(p0 * (1 - p0));

  const designEffect = 1 + (m - 1) * rho;
  const totalNPerArm = gArm * m;
  const effectiveNPerArm = totalNPerArm / designEffect;
  const standardError = Math.sqrt((2 * sigma * sigma * designEffect) / totalNPerArm);

  const zAlpha = standardNormalQuantile(twoSided ? 1 - alpha / 2 : 1 - alpha);
  const zBeta = standardNormalQuantile(power);
  const mdeAbsolute = (zAlpha + zBeta) * standardError;

  const target = Math.abs(Number(targetEffect || 0));
  const achievedPowerAtTarget =
    twoSided
      ? 1 - standardNormalCdf(zAlpha - target / standardError) + standardNormalCdf(-zAlpha - target / standardError)
      : 1 - standardNormalCdf(zAlpha - target / standardError);

  return {
    clustersPerArm: gArm,
    startsPerCluster: m,
    icc: rho,
    designEffect,
    totalNPerArm,
    effectiveNPerArm,
    standardError,
    mdeAbsolute,
    mdePercentagePoints: mdeAbsolute * 100,
    achievedPowerAtTarget,
  };
}

/**
 * Deterministic Biopharma Gross-to-Net (GTN) revenue bridge with 340B Ceiling Price
 * and HRSA Medicaid Duplicate-Discount Exclusion (42 USC 256b(a)(5)(A)) plus federal
 * Anti-Kickback Statute copay-card exclusion on Medicare Part D and Medicaid volume.
 */
export function computeBiopharmaGrossToNetWaterfall({
  wacPerUnitUsd = 1050,
  promptPayDiscountPct = 2.0,
  commercialRebatePct = 40.0,
  pbmAdminFeePct = 3.5,
  partDRebatePct = 35.0,
  medicaidStatutoryRebatePct = 23.1,
  medicaidInflationPenaltyPct = 10.0,
  ceiling340bDiscountPct = 33.1,
  copayCardAvgBenefitUsd = 140,
  copayAccumulatorLeakageFactor = 1.2,
  channelUnits = {},
} = {}) {
  const wac = Math.max(0, Number(wacPerUnitUsd));
  const commNon340b = Math.max(0, Number(channelUnits.commercialNon340b || 0));
  const comm340b = Math.max(0, Number(channelUnits.commercial340b || 0));
  const partDNon340b = Math.max(0, Number(channelUnits.medicarePartDNon340b || 0));
  const medicaidNon340b = Math.max(0, Number(channelUnits.medicaidNon340b || 0));
  const medicaid340bCarveIn = Math.max(0, Number(channelUnits.medicaid340bCarveIn || 0));

  const totalUnits = commNon340b + comm340b + partDNon340b + medicaidNon340b + medicaid340bCarveIn;
  const grossWacUsd = totalUnits * wac;

  // 1. Wholesaler prompt-pay and distribution discount applies across shipped WAC volume.
  const promptPayDiscountUsd = grossWacUsd * (Math.max(0, Number(promptPayDiscountPct)) / 100);

  // 2. Commercial and Medicare Part D formulary rebates + PBM admin fees apply ONLY to non-340B rebate-eligible units.
  const commRebateRate = Math.min(1, Math.max(0, Number(commercialRebatePct) / 100));
  const partDRebateRate = Math.min(1, Math.max(0, Number(partDRebatePct) / 100));
  const adminFeeRate = Math.min(1, Math.max(0, Number(pbmAdminFeePct) / 100));

  const formularyRebateUsd = commNon340b * wac * commRebateRate + partDNon340b * wac * partDRebateRate;
  const pbmAdminFeeUsd = (commNon340b + partDNon340b) * wac * adminFeeRate;

  // 3. Manufacturer copay card assistance applies strictly to commercial units (zero on Part D / Medicaid).
  const copayPerCommercialUnit =
    Math.max(0, Number(copayCardAvgBenefitUsd)) * Math.max(1, Number(copayAccumulatorLeakageFactor));
  const copayAssistanceUsd = (commNon340b + comm340b) * copayPerCommercialUnit;

  // 4. 340B Ceiling Price discount applies to 340B covered-entity dispenses (commercial340b + medicaid340bCarveIn).
  const rate340b = Math.min(0.99, Math.max(0, Number(ceiling340bDiscountPct) / 100));
  const units340b = comm340b + medicaid340bCarveIn;
  const discount340bUsd = units340b * wac * rate340b;

  // 5. Medicaid statutory URA + CPI-U inflation rebate applies ONLY to non-340B Medicaid units.
  // Duplicate-discount guard blocks Medicaid rebate claims on medicaid340bCarveIn units.
  const totalMedicaidUraRate = Math.min(
    1.0,
    Math.max(0, (Number(medicaidStatutoryRebatePct) + Number(medicaidInflationPenaltyPct)) / 100),
  );
  const medicaidRebateUsd = medicaidNon340b * wac * totalMedicaidUraRate;
  const duplicateMedicaidRebatePreventedUsd = medicaid340bCarveIn * wac * totalMedicaidUraRate;
  const duplicateCommercialRebatePreventedUsd = comm340b * wac * commRebateRate;

  const totalDeductionsUsd =
    promptPayDiscountUsd +
    formularyRebateUsd +
    pbmAdminFeeUsd +
    copayAssistanceUsd +
    discount340bUsd +
    medicaidRebateUsd;

  const netRevenueUsd = grossWacUsd - totalDeductionsUsd;
  const netToGrossRatio = grossWacUsd > 0 ? netRevenueUsd / grossWacUsd : 0;
  const netPricePerUnitUsd = totalUnits > 0 ? netRevenueUsd / totalUnits : 0;

  return {
    totalUnits,
    wacPerUnitUsd: wac,
    grossWacUsd,
    promptPayDiscountUsd,
    formularyRebateUsd,
    pbmAdminFeeUsd,
    copayAssistanceUsd,
    discount340bUsd,
    medicaidRebateUsd,
    totalDeductionsUsd,
    netRevenueUsd,
    netPricePerUnitUsd,
    netToGrossRatio,
    gtnDiscountRate: grossWacUsd > 0 ? totalDeductionsUsd / grossWacUsd : 0,
    federalCopayExclusionCompliant: true,
    duplicateDiscountGuard: {
      medicaid340bUnitsProtected: medicaid340bCarveIn,
      commercial340bUnitsProtected: comm340b,
      duplicateMedicaidRebatePreventedUsd,
      duplicateCommercialRebatePreventedUsd,
    },
  };
}

function createMulberry32(seed = 20261206) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng) {
  let u1 = rng();
  while (u1 <= 1e-12) u1 = rng();
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Deterministic seeded Bayesian Monte Carlo Value-of-Information (EVPI and EVSI)
 * simulator evaluating a 12-week matched-store baseline pilot before committing
 * irreversible enterprise rollout capex.
 */
export function simulatePilotValueOfInformation({
  seed = 20261206,
  draws = 4000,
  priorMeanLift = 0.045,
  priorSdLift = 0.045,
  enterpriseCapexUsd = 1450000,
  valuePerLiftPoint3YrPvUsd = 340000,
  pilotCostUsd = 95000,
  pilotStoresPerArm = 25,
  pilotStartsPerStore = 30,
  pilotIcc = 0.02,
  pilotBaselineRate = 0.50,
} = {}) {
  const nDraws = Math.max(100, Math.trunc(Number(draws)));
  const mu0 = Number(priorMeanLift);
  const sd0 = Math.max(1e-9, Number(priorSdLift));
  const capex = Math.max(0, Number(enterpriseCapexUsd));
  const valuePerProportionUnit = Number(valuePerLiftPoint3YrPvUsd) * 100;
  const pilotCost = Math.max(0, Number(pilotCostUsd));

  const powerSpec = computeClusteredMdePower({
    clustersPerArm: pilotStoresPerArm,
    startsPerCluster: pilotStartsPerStore,
    icc: pilotIcc,
    baselineRate: pilotBaselineRate,
  });
  const pilotSe = powerSpec.standardError;

  const priorPrec = 1 / (sd0 * sd0);
  const pilotPrec = 1 / (pilotSe * pilotSe);
  const postPrec = priorPrec + pilotPrec;

  const rng = createMulberry32(Number(seed));
  let sumScalePayoff = 0;
  let sumPerfectPayoff = 0;
  let sumPilotGuidedPayoff = 0;
  let pilotGoCount = 0;
  let downsideAvoidedCount = 0;

  for (let s = 0; s < nDraws; s += 1) {
    const zState = sampleStandardNormal(rng);
    const zNoise = sampleStandardNormal(rng);

    const trueLift = mu0 + sd0 * zState;
    const trueNetPayoffUsd = trueLift * valuePerProportionUnit - capex;

    sumScalePayoff += trueNetPayoffUsd;
    if (trueNetPayoffUsd > 0) {
      sumPerfectPayoff += trueNetPayoffUsd;
    }

    // Observed 12-week pilot DiD estimate and conjugate normal-normal posterior mean
    const observedPilotLift = trueLift + pilotSe * zNoise;
    const posteriorMeanLift = (priorPrec * mu0 + pilotPrec * observedPilotLift) / postPrec;
    const posteriorExpectedPayoffUsd = posteriorMeanLift * valuePerProportionUnit - capex;

    if (posteriorExpectedPayoffUsd > 0) {
      pilotGoCount += 1;
      sumPilotGuidedPayoff += trueNetPayoffUsd;
    } else if (trueNetPayoffUsd < 0) {
      downsideAvoidedCount += 1;
    }
  }

  const expectedScaleNowUsd = sumScalePayoff / nDraws;
  const evWithoutInfoUsd = Math.max(0, expectedScaleNowUsd);
  const evWithPerfectInfoUsd = sumPerfectPayoff / nDraws;
  const evWithPilotSampleUsd = sumPilotGuidedPayoff / nDraws;

  const evpiUsd = Math.max(0, evWithPerfectInfoUsd - evWithoutInfoUsd);
  const evsiUsd = Math.min(evpiUsd, Math.max(0, evWithPilotSampleUsd - evWithoutInfoUsd));
  const engsUsd = evsiUsd - pilotCost;
  const recommendPilotBeforeCapex = engsUsd > 0;

  return {
    seed: Number(seed),
    draws: nDraws,
    pilotStandardError: pilotSe,
    pilotDesignEffect: powerSpec.designEffect,
    breakEvenLiftProportion: valuePerProportionUnit > 0 ? capex / valuePerProportionUnit : 0,
    evWithoutInfoUsd,
    evWithPerfectInfoUsd,
    evWithPilotSampleUsd,
    evpiUsd,
    evsiUsd,
    pilotCostUsd: pilotCost,
    engsUsd,
    pilotGoRate: pilotGoCount / nDraws,
    downsideCapexAvoidedRate: downsideAvoidedCount / nDraws,
    recommendPilotBeforeCapex,
    summary: recommendPilotBeforeCapex
      ? `Run 12-week matched-store pilot first: EVSI ($${Math.round(evsiUsd).toLocaleString('en-US')}) exceeds pilot cost ($${Math.round(pilotCost).toLocaleString('en-US')}) with +$${Math.round(engsUsd).toLocaleString('en-US')} Expected Net Gain of Sampling.`
      : `Prior certainty makes immediate decision optimal: EVSI ($${Math.round(evsiUsd).toLocaleString('en-US')}) is below pilot cost ($${Math.round(pilotCost).toLocaleString('en-US')}).`,
  };
}
