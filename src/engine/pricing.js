// Starter Pricing Math engine for GLP-1 Desk (Lens 3).
// Deterministic port of the Brand X two-fill starter ($349 x 2 -> $499 usual price)
// fourth-fill manufacturer break-even calculator grounded in Novo Nordisk 2025 self-pay
// pricing, Xu et al. (Obesity 2025, n = 15,811) refill persistence, and IQVIA Feb 2026 cash-card data.

export const PRICING_REFILL_EVIDENCE = Object.freeze({
  citation: 'Xu et al., Obesity 2025 (n = 15,811 insured Wegovy starters)',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12213178/',
  started: 15811,
  continuingMonths2To4: Object.freeze([12044, 10911, 9652]),
  cashCitation: 'IQVIA Direct-to-Patient Analysis (Feb 2026)',
  cashUrl: 'https://www.iqvia.com/locations/united-states/blogs/2026/02/non-traditional-channels-the-growth-of-direct-to-patient-programs',
  cashMeanDays180: 121,
  commercialMeanDays180: 154
});

const SOURCED_RETURN_PCT = Math.round(
  100 * Math.cbrt(PRICING_REFILL_EVIDENCE.continuingMonths2To4[2] / PRICING_REFILL_EVIDENCE.started)
);

export const PRICING_ASSUMPTIONS = Object.freeze({
  cashPrice: 499,
  offerPrice: 349,
  pharmacyAllowance: 45,
  platformFee: 30,
  serviceCost: 8,
  variableCost: 65,
  insuredNet: 310,
  pharmacyPayment: 665,
  acquisitionCost: 620,
  dispensingCost: 18,
  monthlyStarts: 625,
  fillsPerStart: 4,
  refillReturnPct: SOURCED_RETURN_PCT,
  elasticity: -1.5,
  liftPct: 40,
  switchingPct: 0,
  retentionPct: 100,
  capacityPct: 100,
  usualStartPct: 20
});

export const PRICING_OFFERS = Object.freeze([
  Object.freeze({
    id: 'starter',
    title: 'Two-Fill Starter',
    schedule: '$349 intro for Fills 1 to 2, then $499 usual price',
    badge: 'Primary Test'
  }),
  Object.freeze({
    id: 'hold',
    title: 'Hold Usual Price',
    schedule: '$499 on every fill (reference baseline)',
    badge: '$0 Baseline'
  }),
  Object.freeze({
    id: 'cut',
    title: 'Permanent Cut',
    schedule: '$349 on every fill (-1.5 own-price elasticity)',
    badge: 'Margin Comparison'
  })
]);

export const PRICING_SCENARIOS = Object.freeze([
  Object.freeze({
    id: 'base',
    label: 'Base Case (0% insurance switching)',
    summary: '40% starter demand lift, 85% refill return, 0% channel switching, 100% full-price retention.',
    overrides: Object.freeze({ offerPrice: 349, liftPct: 40, switchingPct: 0, retentionPct: 100, capacityPct: 100 })
  }),
  Object.freeze({
    id: 'insurance-25',
    label: '25% Insurance Switching Stress (-$402,250)',
    summary: 'One in four added cash fills cannibalizes an insured fill worth $310 in manufacturer net contribution.',
    overrides: Object.freeze({ offerPrice: 349, liftPct: 40, switchingPct: 25, retentionPct: 100, capacityPct: 100 })
  }),
  Object.freeze({
    id: 'stepup-drop',
    label: 'Fill-3 Price-Jump Drop (75% retained)',
    summary: 'One quarter of scheduled starter patients stop at Fill 3 when cash price steps up from $349 to $499.',
    overrides: Object.freeze({ offerPrice: 349, liftPct: 40, switchingPct: 0, retentionPct: 75, capacityPct: 100 })
  }),
  Object.freeze({
    id: 'shelf-cap',
    label: 'Store Shelf Capacity Cap (50% supply)',
    summary: 'Store cold-chain inventory can supply only half of incremental starter starts above baseline.',
    overrides: Object.freeze({ offerPrice: 349, liftPct: 40, switchingPct: 0, retentionPct: 100, capacityPct: 50 })
  })
]);

export const PRICING_SLIDER_SPECS = Object.freeze([
  Object.freeze({
    key: 'offerPrice',
    label: 'Intro cash price (Fills 1 & 2)',
    unit: '$',
    min: 199,
    max: 499,
    step: 10,
    baselineTag: 'Historical anchors: $499 (Aug 2025), $349 standard / $199 intro (Nov 2025)'
  }),
  Object.freeze({
    key: 'switchingPct',
    label: 'Added cash fills switched from insurance',
    unit: '%',
    min: 0,
    max: 40,
    step: 1,
    baselineTag: 'Break-even ceiling: 9% max switching before displaced $310 insured fills turn Year 1 negative'
  }),
  Object.freeze({
    key: 'retentionPct',
    label: 'Full-price Fill-3+ refills retained',
    unit: '%',
    min: 50,
    max: 100,
    step: 1,
    baselineTag: 'Break-even floor: 80% minimum Fill-3 return required (85% sourced baseline, Xu et al. 2025)'
  }),
  Object.freeze({
    key: 'liftPct',
    label: 'Starter new-start lift at $150 discount',
    unit: '%',
    min: 0,
    max: 80,
    step: 5,
    baselineTag: 'Illustrative 40% baseline lift on 625 monthly starts (scales with discount depth)'
  })
]);

export function clampPricingSettings(raw = {}) {
  const clamp = (val, min, max, fallback) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };
  return {
    offerPrice: Math.round(clamp(raw.offerPrice, 199, 499, PRICING_ASSUMPTIONS.offerPrice)),
    liftPct: Math.round(clamp(raw.liftPct, 0, 80, PRICING_ASSUMPTIONS.liftPct)),
    switchingPct: Math.round(clamp(raw.switchingPct, 0, 50, PRICING_ASSUMPTIONS.switchingPct)),
    retentionPct: Math.round(clamp(raw.retentionPct, 0, 100, PRICING_ASSUMPTIONS.retentionPct)),
    capacityPct: Math.round(clamp(raw.capacityPct, 0, 100, PRICING_ASSUMPTIONS.capacityPct)),
    refillReturnPct: Math.round(clamp(raw.refillReturnPct, 50, 95, PRICING_ASSUMPTIONS.refillReturnPct)),
    monthlyStarts: Math.round(clamp(raw.monthlyStarts, 100, 10000, PRICING_ASSUMPTIONS.monthlyStarts))
  };
}

export function reachShares(fills, returnPct) {
  return Array.from({ length: fills }, (_, idx) => Math.pow(returnPct / 100, idx));
}

export function forecastPricingOffer(offerId = 'starter', rawSettings = {}) {
  const s = clampPricingSettings(rawSettings);
  const a = PRICING_ASSUMPTIONS;
  const regular = a.cashPrice;
  const promo = s.offerPrice;
  const regularNet = regular - a.pharmacyAllowance - a.platformFee - a.variableCost;
  const starterDiscount = offerId === 'starter' && promo < regular;

  const demandLift = starterDiscount
    ? (s.liftPct / 100) * ((regular - promo) / (a.cashPrice - a.offerPrice))
    : offerId === 'cut'
      ? Math.pow(promo / regular, a.elasticity) - 1
      : 0;

  const lift = demandLift * (s.capacityPct / 100);
  const keptShare = s.retentionPct / 100;
  const starts = s.monthlyStarts;
  const reach = reachShares(a.fillsPerStart, s.refillReturnPct);
  const through = (cohorts) => reach.slice(0, cohorts).reduce((sum, share) => sum + share, 0);
  const baselineSettled = starts * through(a.fillsPerStart);

  const prices = Array.from({ length: a.fillsPerStart }, (_, idx) =>
    offerId === 'cut' || (offerId === 'starter' && idx < 2) ? promo : regular
  );

  let cumulative = 0;
  let cashFills = 0;
  let platformFees = 0;
  let insuredDisplaced = 0;

  const months = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const activeCohorts = Math.min(month, a.fillsPerStart);
    const introCohorts = Math.min(activeCohorts, 2);
    const laterFills = through(activeCohorts) - through(introCohorts);

    const lostRefills = starterDiscount
      ? laterFills * starts * (1 + lift) * (1 - keptShare)
      : 0;

    const settled = baselineSettled + through(activeCohorts) * starts * lift - lostRefills;
    const discounted =
      offerId === 'starter'
        ? through(introCohorts) * starts * (1 + lift)
        : offerId === 'cut'
          ? settled
          : 0;

    const realizedAddedFills = starterDiscount
      ? starts * lift * (through(introCohorts) + laterFills * keptShare)
      : through(activeCohorts) * starts * lift;

    const displaced = (realizedAddedFills * s.switchingPct) / 100;
    cumulative +=
      (settled - baselineSettled) * regularNet +
      (promo - regular) * discounted -
      a.insuredNet * displaced;

    cashFills += settled;
    platformFees += settled * a.platformFee;
    insuredDisplaced += displaced;

    return {
      month,
      cumulativeUsd: cumulative,
      settledFills: Math.round(settled)
    };
  });

  const paybackMonthObj = months.find((m) => m.cumulativeUsd > 0) || null;

  return {
    id: offerId,
    prices,
    patientFourFillTotalUsd: prices.reduce((sum, p) => sum + p, 0),
    demandLift,
    lift,
    months,
    yearOneNetUsd: Math.round(cumulative),
    exactCumulativeUsd: cumulative,
    settledCashFills: Math.round(cashFills),
    addedSettledFills: Math.round(cashFills - 12 * baselineSettled),
    platformGrossFeesUsd: Math.round(platformFees),
    platformAddedFeesUsd: Math.round((cashFills - 12 * baselineSettled) * a.platformFee),
    platformNetPerFillUsd: a.platformFee - a.serviceCost,
    insuredDisplacedFills: Math.round(insuredDisplaced),
    regularNetPerFillUsd: regularNet,
    firstFillManufacturerNetUsd: prices[0] - a.pharmacyAllowance - a.platformFee - a.variableCost,
    firstFillManufacturerSubsidyUsd: a.pharmacyPayment - prices[0],
    pharmacyMarginPerFillUsd: a.pharmacyPayment - a.acquisitionCost - a.dispensingCost,
    paybackMonth: paybackMonthObj ? paybackMonthObj.month : null,
    paybackMonthNetUsd: paybackMonthObj ? Math.round(paybackMonthObj.cumulativeUsd) : null
  };
}

export function computePricingBreakEvens(rawSettings = {}) {
  const s = clampPricingSettings(rawSettings);
  const base = forecastPricingOffer('starter', { ...s, switchingPct: 0 });
  const allSwitched = forecastPricingOffer('starter', { ...s, switchingPct: 100 });
  // Note: clamp caps switchingPct at 50 for UI slider safety, so compute exact 100% exposure analytically:
  const zeroSwitch = base.exactCumulativeUsd;
  const fiftySwitch = forecastPricingOffer('starter', { ...s, switchingPct: 50 }).exactCumulativeUsd;
  const exposureAt100 = (zeroSwitch - fiftySwitch) * 2;
  const maxSwitchingExact = exposureAt100 > 0 ? (100 * zeroSwitch) / exposureAt100 : null;
  const maxSwitchingWholePct = maxSwitchingExact === null ? null : Math.floor(maxSwitchingExact + 1e-9);

  const kept = forecastPricingOffer('starter', { ...s, switchingPct: 0, retentionPct: 100 });
  const none = forecastPricingOffer('starter', { ...s, switchingPct: 0, retentionPct: 0 });
  const fullPriceDollars = kept.exactCumulativeUsd - none.exactCumulativeUsd;
  const lossShare = fullPriceDollars > 0 ? kept.exactCumulativeUsd / fullPriceDollars : null;
  const minFillThreeExact = lossShare === null ? null : s.refillReturnPct * (1 - lossShare);
  const minFillThreeWholePct = minFillThreeExact === null ? null : Math.ceil(minFillThreeExact - 1e-9);

  const stress25 = forecastPricingOffer('starter', { ...s, switchingPct: 25, retentionPct: 100 });
  const return70 = forecastPricingOffer('starter', { ...s, switchingPct: 0, retentionPct: 100, refillReturnPct: 70 });
  const return90 = forecastPricingOffer('starter', { ...s, switchingPct: 0, retentionPct: 100, refillReturnPct: 90 });

  const q = s.refillReturnPct / 100;
  const usualStart = PRICING_ASSUMPTIONS.usualStartPct / 100;
  const starterStart = usualStart * (1 + base.lift);
  const usualFourthPer1000 = Math.round(1000 * usualStart * Math.pow(q, 3));
  const starterFourthPer1000 = Math.round(1000 * starterStart * Math.pow(q, 3) * (s.retentionPct / 100));

  return {
    minFillThreeWholePct,
    maxSwitchingWholePct,
    baseYearOneNetUsd: Math.round(zeroSwitch),
    stress25YearOneNetUsd: stress25.yearOneNetUsd,
    return70YearOneNetUsd: return70.yearOneNetUsd,
    return90YearOneNetUsd: return90.yearOneNetUsd,
    usualFourthPer1000,
    starterFourthPer1000
  };
}

export function evaluatePricingState({ selectedOfferId = 'starter', scenarioId = 'base', settings = {} } = {}) {
  const cleanOfferId = PRICING_OFFERS.some((o) => o.id === selectedOfferId) ? selectedOfferId : 'starter';
  const cleanScenario = PRICING_SCENARIOS.find((sc) => sc.id === scenarioId) || PRICING_SCENARIOS[0];
  const clamped = clampPricingSettings(settings);

  const starter = forecastPricingOffer('starter', clamped);
  const hold = forecastPricingOffer('hold', clamped);
  const cut = forecastPricingOffer('cut', clamped);
  const offersById = { starter, hold, cut };
  const activeOffer = offersById[cleanOfferId];
  const breakEvens = computePricingBreakEvens(clamped);

  const isPositive = activeOffer.yearOneNetUsd > 0;
  const verdict =
    cleanOfferId === 'hold'
      ? 'BASELINE'
      : isPositive
        ? 'PAYS BACK'
        : 'LOSES MONEY';
  const verdictCode =
    cleanOfferId === 'hold'
      ? 'neutral'
      : isPositive
        ? 'go'
        : 'stop';

  return {
    selectedOfferId: cleanOfferId,
    scenarioId: cleanScenario.id,
    settings: clamped,
    starter,
    hold,
    cut,
    activeOffer,
    breakEvens,
    verdict,
    verdictCode
  };
}
