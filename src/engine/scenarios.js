// Canonical source of truth for published GLP-1 and chronic-care pharmacy evidence,
// Per-1,000-Starts Scale Gate parameters, Week-1 internal data ask buckets,
// dependency-weighted PM backlog epics, PMO RAID/RACI governance, and multi-wave presets.

export const PUBLISHED_EVIDENCE_STUDIES = Object.freeze([
  {
    id: 'samuels-2025',
    citation: 'Samuels et al., Diabetes, Obesity and Metabolism (2025)',
    shortCite: 'Samuels et al., DOM 2025',
    doi: 'doi:10.1111/dom.70004',
    url: 'https://doi.org/10.1111/dom.70004',
    cohortTag: 'Vanderbilt clinic cohort (n = 2,306) at $0 copay',
    headline: '50% stopped within 12 months even at $0 copay, and only 12% to 18% reached top dose by fill 6',
    takeaway:
      'Zero copay alone does not fix persistence. Monthly 4-week dose-escalation friction strands patients before maintenance dosing, while persistent patients achieved 14.4% median weight loss.',
    bars: Object.freeze([
      { label: 'Stopped by 3 months ($0 copay cohort)', valuePct: 14.0, display: '14% stopped', tone: 'neutral' },
      { label: 'Stopped by 6 months ($0 copay cohort)', valuePct: 24.0, display: '24% stopped', tone: 'warn' },
      { label: 'Stopped by 9 months ($0 copay cohort)', valuePct: 35.0, display: '35% stopped', tone: 'warn' },
      { label: 'Stopped by 12 months ($0 copay cohort)', valuePct: 50.0, display: '50% stopped', tone: 'stop' },
      { label: 'Reached semaglutide 2.4 mg top dose by fill 6', valuePct: 12.0, display: '12% at top dose', tone: 'accent' },
      { label: 'Reached tirzepatide 15 mg top dose by fill 6', valuePct: 18.0, display: '18% at top dose', tone: 'accent' },
      { label: 'Median weight loss in persistent patients', valuePct: 14.4, display: '14.4% weight loss', tone: 'go' }
    ])
  },
  {
    id: 'bhi-gasoyan',
    citation: 'Blue Health Intelligence (May 2024) & Gasoyan et al., Obesity (2026)',
    shortCite: 'BHI May 2024 & Gasoyan 2026',
    doi: 'Commercial claims & stated discontinuation cohorts',
    url: 'https://www.bluehealthintelligence.com',
    cohortTag: 'Commercial GLP-1 initiation and discontinuation drivers',
    headline: '>30% commercial drop-off within 4 weeks, led by cost (47.6%) and supply (11.8%)',
    takeaway:
      'Nearly 60% of discontinuations stem from coverage shock (47.6%) and pharmacy stockouts (11.8%) rather than side effects (14.6%), creating an operational window for Day-18 pre-checks.',
    bars: Object.freeze([
      { label: 'Stop for out-of-pocket cost or coverage shock (Gasoyan)', valuePct: 47.6, display: '47.6% cost', tone: 'stop' },
      { label: 'Commercial drop-off within first 4 weeks (BHI)', valuePct: 30.0, display: '>30% by wk 4', tone: 'warn' },
      { label: 'Stop for gastrointestinal or clinical side effects (Gasoyan)', valuePct: 14.6, display: '14.6% side effects', tone: 'neutral' },
      { label: 'Stop for pharmacy supply shortages (Gasoyan)', valuePct: 11.8, display: '11.8% supply', tone: 'accent' }
    ])
  },
  {
    id: 'phti-prime-enreach',
    citation: 'PHTI (Dec 2025), Prime Therapeutics (Apr 2026), Evernorth EnReachRx (May 2025) & CNBC/Marsh (Oct 2026)',
    shortCite: 'PHTI 2025 & Prime Apr 2026',
    doi: 'Net drug spend, 3-year total cost of care & payer wrap benchmarks',
    url: 'https://phti.org',
    cohortTag: 'Payer economics and clinical pharmacy persistence contracting',
    headline: '$6,829 to $7,973 annual net drug spend with $0 medical-cost offset at 3 years',
    takeaway:
      'Never pitch fake medical-cost offsets (+$4,490 higher 3-year total cost in Prime claims). Honest pharmacy scale economics rest on retained Year-1 fills, lower 14-day cold-chain return-to-stock reversals, and contracted payer persistence fees inside $65 to $100 PEPM employer wrap budgets.',
    bars: Object.freeze([
      { label: 'Tirzepatide net annual drug spend after rebates (PHTI Dec 2025)', valuePct: 100.0, display: '$7,973 / yr', tone: 'accent' },
      { label: 'Semaglutide net annual drug spend after rebates (PHTI Dec 2025)', valuePct: 85.7, display: '$6,829 / yr', tone: 'accent' },
      { label: '3-year total cost delta vs matched controls (Prime Apr 2026, $0 offset)', valuePct: 56.3, display: '+$4,490 net cost', tone: 'stop' },
      { label: 'Employer weight-management wrap budget annualized ($65 to $100 PEPM, CNBC/Marsh)', valuePct: 15.1, display: '$65 to $100 PEPM', tone: 'go' }
    ])
  }
]);

export const SCALE_GATE_CONSTANTS = Object.freeze({
  cohortStarts: 1000,
  publishedPersistence12MoPct: 50,
  publishedBaselineActiveMonthsPer1000: 9060,
  retainedFillsPerLiftPoint: 58.8,
  illustrativeGrossMarginPerFillUsd: 48,
  titrationCheckpointsPerStart: 6,
  benchCostPerMinuteUsd: 1.40,
  benchCeilingMinutes: 6.0,
  benchOverloadPenaltyPerMinuteUsd: 0.60,
  naiveColdChainRtsDragUsd: -28_000,
  gatedColdChainRtsDragUsd: -6_000,
  goMinNetMarginPer1000Usd: 75_000,
  stopFloorNetMarginPer1000Usd: -65_000
});

export const SCALE_GATE_SLIDER_SPECS = Object.freeze([
  {
    key: 'persistenceLiftPts',
    label: '12-month patient persistence lift',
    shortLabel: 'Persistence lift',
    unit: 'pts',
    min: 0,
    max: 25,
    step: 1,
    baselineTag: 'Published baseline: 50% stop by 12 mo at $0 copay (Samuels 2025)',
    note: 'Percentage-point lift above the 50% published 12-month baseline across 1,000 starts.'
  },
  {
    key: 'benchMinutesPerIntervention',
    label: 'Bench minutes per refill intervention',
    shortLabel: 'Bench minutes',
    unit: 'min',
    min: 2.0,
    max: 20.0,
    step: 0.5,
    baselineTag: 'Store staffing gate: <= 6.0 min per escalation touch (6 touches/yr)',
    note: 'Pharmacist and technician minutes across starter-to-maintenance titration and PA touches.'
  },
  {
    key: 'payerPersistenceFeePepm',
    label: 'Payer persistence fee per enrolled member-month',
    shortLabel: 'Payer persistence fee',
    unit: 'usd_pepm',
    min: 0,
    max: 35,
    step: 1,
    baselineTag: 'Benchmark: $65 to $100 PEPM employer wrap (CNBC/Marsh) · EnReachRx model',
    note: 'Illustrative clinical pharmacy fee per active member-month for verified persistence.'
  }
]);

export const SCALE_GATE_PATHS = Object.freeze([
  {
    id: 'naive',
    code: 'PATH A · TODAY',
    title: 'Scale Manual Counter Chases Now',
    shortTitle: 'Path A · Manual counter scale',
    workflowMode: 'naive',
    expectedBadge: 'HOLD · REDESIGN WORKFLOW',
    summary:
      'Roll out the 10-store manual playbook as-is. Technicians chase starter-dose PA cliffs by fax, unscreened refrigerated pens sit in 14-day will-call, and 13.5-minute interventions overload store benches.',
    steps: Object.freeze([
      { step: '1. Unscreened fill', detail: 'Refrigerated GLP-1 pen staged before PA or copay check' },
      { step: '2. Counter reject', detail: '47.6% cost shock or step-edit hits at pickup window' },
      { step: '3. Manual fax chase', detail: '13.5 bench min per touch overloads store staffing' },
      { step: '4. 14-day cold RTS', detail: 'Abandoned pens reversed to stock, eroding margin' }
    ]),
    sliders: Object.freeze({
      persistenceLiftPts: 4,
      benchMinutesPerIntervention: 13.5,
      payerPersistenceFeePepm: 10
    })
  },
  {
    id: 'gated',
    code: 'PATH B · GATED',
    title: 'Gate Scale Behind Day-18 Pre-Check & EHR/PA Readiness',
    shortTitle: 'Path B · Day-18 gated scale',
    workflowMode: 'gated',
    expectedBadge: 'GO · WAVE-1 SCALE',
    summary:
      'Hold enterprise rollout until automated Day-18 eligibility, RxNorm formulary sync, and EHR lab provenance clear routine fills silently. Store pharmacists touch clinical exceptions only (4.0 min).',
    steps: Object.freeze([
      { step: '1. Day-18 pre-check', detail: 'Automated PA, voucher, and stock check 12 days early' },
      { step: '2. EHR & RxNorm gate', detail: 'Verified lab provenance and plan tier clear clean fills' },
      { step: '3. Exceptions only', detail: 'Pharmacists spend 4.0 min on flagged clinical holds' },
      { step: '4. Retained fills 4-12', detail: 'Cuts cold-chain RTS and earns payer persistence fees' }
    ]),
    sliders: Object.freeze({
      persistenceLiftPts: 15,
      benchMinutesPerIntervention: 4.0,
      payerPersistenceFeePepm: 18
    })
  },
  {
    id: 'stress',
    code: 'STRESS CASE',
    title: 'Uncontracted Retail Chase ($0 Payer Fee & High Bench Drag)',
    shortTitle: 'Downside stress (STOP)',
    workflowMode: 'naive',
    expectedBadge: 'STOP · DO NOT SCALE',
    summary:
      'Stress test with $0 payer persistence fee, minimal persistence lift (+2 pts), and 16.0 bench minutes per stalled escalation fill. Every 1,000 starts destroy store contribution.',
    steps: Object.freeze([
      { step: '1. Unscreened fill', detail: 'Zero pre-dispense coverage or inventory gate' },
      { step: '2. Counter abandon', detail: '>30% drop off within 4 weeks on copay and PA cliffs' },
      { step: '3. 16 min bench drag', detail: 'Unfunded manual phone and fax chases stall queues' },
      { step: '4. Underwater cohort', detail: '$0 payer wrap cannot offset labor and RTS losses' }
    ]),
    sliders: Object.freeze({
      persistenceLiftPts: 2,
      benchMinutesPerIntervention: 16.0,
      payerPersistenceFeePepm: 0
    })
  }
]);

export const WEEK1_DATA_BUCKETS = Object.freeze([
  {
    id: 'likely-has',
    bucketNumber: 'Bucket 1',
    title: 'Likely already has',
    sourceTag: 'Week-1 SQL & pharmacy finance logs',
    windowTag: 'Days 1 to 5',
    tone: 'go',
    whyItMatters:
      'Replaces illustrative retention and return-to-stock assumptions with exact internal baseline numbers before building anything.',
    items: Object.freeze([
      {
        metric: 'Baseline Week-4, Week-12, and Month-12 GLP-1 persistence across stores',
        detail: 'Stratified by commercial vs zero-copay plans and starter vs maintenance titration fills (fills 1 to 6).'
      },
      {
        metric: 'Claim-reject split on stalled GLP-1 dispensings',
        detail: 'Exact share of rejects caused by starter-dose PA escalation cliffs vs out-of-pocket copay shock vs local out-of-stock.'
      },
      {
        metric: '14-day cold-chain return-to-stock (RTS) reversal rate and gross margin per retained fill',
        detail: 'Verified net dispensing margin per fill and restocking/spoilage write-off on uncollected refrigerated pens.'
      }
    ])
  },
  {
    id: 'could-find',
    bucketNumber: 'Bucket 2',
    title: 'Could find',
    sourceTag: 'Partner, PBM & clinic network contracts',
    windowTag: 'Weeks 2 to 3',
    tone: 'accent',
    whyItMatters:
      'Confirms whether payer clinical wrap revenue and prescriber electronic turnaround can support automated Day-18 intervention.',
    items: Object.freeze([
      {
        metric: 'Payer persistence-fee schedules (EnReachRx and peer PBM clinical programs)',
        detail: 'Contracted PEPM or milestone reimbursement tiers within $65 to $100 PEPM employer weight-management wrap budgets.'
      },
      {
        metric: 'Manufacturer copay voucher cap rules and annual exhaustion ceilings',
        detail: 'Program terms governing mid-year patient out-of-pocket jumps at fill 4 through fill 8.'
      },
      {
        metric: 'Surescripts RxChange clinic response times',
        detail: 'Median turnaround hours by ambulatory prescriber group on dose-escalation and therapeutic-alternative requests.'
      }
    ])
  },
  {
    id: 'must-pull',
    bucketNumber: 'Bucket 3',
    title: 'Would have to pull',
    sourceTag: 'Store time-motion & matched-pair pilot',
    windowTag: '12-week field validation',
    tone: 'warn',
    whyItMatters:
      'Measures true bench labor savings and causal persistence lift without confounding hand-picked pilot store enthusiasm.',
    items: Object.freeze([
      {
        metric: 'Actual pharmacist and technician bench minutes per stalled escalation fill',
        detail: 'Direct timestamp and stopwatch measurement comparing manual counter chases against automated Day-18 exception queues.'
      },
      {
        metric: 'Prescriber clinic opt-out rate on proactive Day-18 escalation prompts',
        detail: 'Share of clinics disabling automated PA and titration pre-checks due to inbox fatigue.'
      },
      {
        metric: 'Matched store-pair pilot (25 test vs 25 control stores over 12 weeks)',
        detail: 'Propensity-matched on baseline GLP-1 volume, payer mix, and staffing with pre-set clinical safety and financial futility stop rules.'
      }
    ])
  }
]);

export const SYSTEM_FOOTPRINT = Object.freeze({
  systemName: 'Enterprise Pharmacy Scale Model',
  programName: 'GLP-1 & Chronic-Care Pharmacy Pilot-to-Scale Gate',
  pilotStores: 10,
  matchedTrialTestStores: 25,
  matchedTrialControlStores: 25,
  pilotClinics: 18,
  pilotPharmacies: 24,
  matchedControlClinics: 18,
  fullScaleClinics: 180,
  fullScalePharmacies: 240,
  waveSchedule: Object.freeze([
    {
      id: 'wave-1',
      label: 'Wave 1',
      months: [1, 6],
      clinics: 60,
      pharmacies: 80,
      footprintShare: 1 / 3,
      fixedOpsFactor: 0.46,
      capexOutlayMonth: 1,
      capexUsd: 1_250_000
    },
    {
      id: 'wave-2',
      label: 'Wave 2',
      months: [7, 12],
      clinics: 120,
      pharmacies: 160,
      footprintShare: 2 / 3,
      fixedOpsFactor: 0.76,
      capexOutlayMonth: 7,
      capexUsd: 850_000
    },
    {
      id: 'full-scale',
      label: 'Full scale',
      months: [13, 36],
      clinics: 180,
      pharmacies: 240,
      footprintShare: 1,
      fixedOpsFactor: 1,
      capexOutlayMonth: null,
      capexUsd: 0
    }
  ])
});

export const FINANCIAL_MODEL_CONSTANTS = Object.freeze({
  horizonMonths: 36,
  annualDiscountRate: 0.09,
  eligibleEncountersPerClinicMonth: 42,
  referralEligibleShare: 0.65,
  intakeCareManagementUsd: 38,
  valueBasedSpecialtyStartUsd: 430,
  feeForServiceStartUsd: 135,
  clinicianCostPerMinuteUsd: 1.65,
  clinicianSlotCeilingMinutes: 12.0,
  overtimeFrictionPerExcessMinuteUsd: 0.45,
  fullScaleMonthlyFixedOpsUsd: 535_000,
  scaleGateMinNpvUsd: 1_500_000,
  scaleGateMaxPaybackMonths: 24.0,
  scaleGateMaxClinicianMinutes: 12.0,
  retireFloorNpvUsd: -2_200_000
});

export const PILOT_PLAN_ASSUMPTIONS = Object.freeze({
  clinicCompletionPct: 74,
  referralPullThroughPct: 68,
  reimbursementMixPct: 54,
  clinicianMinutesPerEncounter: 9.5
});

export const LEVER_SPECS = Object.freeze([
  {
    key: 'clinicCompletionPct',
    label: 'Day-18 escalation pre-check completion',
    shortLabel: 'Pre-check completion',
    unit: '%',
    min: 40,
    max: 90,
    step: 1,
    plan: PILOT_PLAN_ASSUMPTIONS.clinicCompletionPct,
    shockDelta: 8,
    proofNote: 'Share of eligible GLP-1 and cardiometabolic refills completing structured Day-18 intake.'
  },
  {
    key: 'referralPullThroughPct',
    label: '30-day escalation fill pull-through',
    shortLabel: '30-day pull-through',
    unit: '%',
    min: 35,
    max: 85,
    step: 1,
    plan: PILOT_PLAN_ASSUMPTIONS.referralPullThroughPct,
    shockDelta: 8,
    proofNote: 'Escalation prescriptions picked up within 30 days without 14-day cold-chain return-to-stock reversal.'
  },
  {
    key: 'reimbursementMixPct',
    label: 'Payer persistence-wrap & network capture mix',
    shortLabel: 'Persistence-fee mix',
    unit: '%',
    min: 25,
    max: 75,
    step: 1,
    plan: PILOT_PLAN_ASSUMPTIONS.reimbursementMixPct,
    shockDelta: 8,
    proofNote: 'Share of enrolled starts covered by contracted clinical persistence fees plus network dispensing.'
  },
  {
    key: 'clinicianMinutesPerEncounter',
    label: 'Pharmacist & care-team minutes per intervention',
    shortLabel: 'Bench review time',
    unit: 'min',
    min: 6.0,
    max: 22.0,
    step: 0.5,
    plan: PILOT_PLAN_ASSUMPTIONS.clinicianMinutesPerEncounter,
    shockDelta: 3.0,
    proofNote: 'Pharmacist and technician minutes per escalation touch. Unverified labs and fax PAs add 5.0 minutes.'
  }
]);

export const UPSTREAM_DEPENDENCIES = Object.freeze([
  {
    id: 'hl7LabProvenance',
    label: 'HL7 lab provenance & 90-day LOINC feed',
    shortLabel: 'HL7 lab provenance',
    owner: 'Engineering',
    detail: 'Verifies baseline weight, HbA1c, and eGFR timestamps and units before titration or PA submission.'
  },
  {
    id: 'rxnormFormularySync',
    label: 'Normalized RxNorm, PA cliff & voucher sync',
    shortLabel: 'RxNorm & PA rules',
    owner: 'Product',
    detail: 'Maps GLP-1 and cardiometabolic dose steps to plan step-therapy rules, PA renewal cliffs, and voucher caps.'
  },
  {
    id: 'dispenseWebhook',
    label: 'Real-time dispense & 14-day cold-chain RTS webhook',
    shortLabel: 'Cold-chain RTS webhook',
    owner: 'Field Ops',
    detail: 'Streams 14-day will-call abandonment, claim rejects, and cold-chain return-to-stock alerts to outreach queues.'
  },
  {
    id: 'auditTelemetry',
    label: 'Pharmacist sign-off & override audit log',
    shortLabel: 'Override audit log',
    owner: 'Compliance',
    detail: 'Records field-level provenance citations, pharmacist edits, and matched-store shadow replay metrics.'
  }
]);

export const PRD_SPEC = Object.freeze({
  title: 'Gated Day-18 GLP-1 & Chronic-Care Escalation Workbench',
  owner: 'Director of Pharmacy Product & Scale Governance',
  problem:
    'In early store pilots, manual counter chases mask missing PA renewal feeds, unverified outside safety labs, and delayed 14-day cold-chain return-to-stock alerts, pushing intervention time to 14.5 minutes when volume scales.',
  targetOutcome:
    'Cut pharmacist intervention time below the bench slot ceiling and clear all 4 upstream PA, formulary, RTS, and audit feeds before committing multi-wave rollout capital.',
  nonGoals: [
    'Autonomous clinical coverage denials or unsupervised dose titration changes without pharmacist or prescriber sign-off.',
    'Shipping generative prior-authorization letters over unverified OCR faxes or stale laboratory values.',
    'Pitching speculative 3-year medical-cost offsets contradicted by published real-world claims studies.'
  ],
  cohortComparison: Object.freeze([
    {
      metric: '30-day escalation fill pull-through (illustrative matched cohort)',
      pilot: '59.0%',
      matchedControl: '47.5%',
      didLift: '+11.5 pts',
      targetAtScale: '>= 68.0%'
    },
    {
      metric: 'Median days from PA cliff flag to cleared dispense',
      pilot: '9.4 days',
      matchedControl: '16.8 days',
      didLift: '-7.4 days',
      targetAtScale: '<= 7.5 days'
    },
    {
      metric: 'Pharmacist & tech packet minutes per stalled escalation',
      pilot: '14.5 min',
      matchedControl: '11.2 min',
      didLift: '+3.3 min drag',
      targetAtScale: '<= 10.0 min'
    },
    {
      metric: '14-day cold-chain return-to-stock (RTS) reversal rate',
      pilot: '18.2%',
      matchedControl: '24.6%',
      didLift: '-6.4 pts',
      targetAtScale: '<= 10.0%'
    }
  ]),
  safetyGuardrails: Object.freeze([
    {
      id: 'SG-01',
      rule: 'Zero silent pass-through of renal or glycemic safety labs older than 90 days',
      threshold: '0 escapes in shadow replay',
      stopAction: 'Hold Wave 1 cutover and route missing labs to deterministic prescriber RxChange queue.'
    },
    {
      id: 'SG-02',
      rule: 'Urgent continuation-of-therapy false-hold ceiling',
      threshold: '<= 1.0% false interface holds',
      stopAction: 'Bypass automated packet hold and route directly to lead clinical pharmacist.'
    },
    {
      id: 'SG-03',
      rule: 'Pharmacist override burden on decision-support prompts',
      threshold: '< 15.0% override rate',
      stopAction: 'Suppress noisy AI draft cards until upstream RxNorm PA rules and lab provenance clear.'
    }
  ])
});

export const BACKLOG_FEATURES = Object.freeze([
  {
    id: 'BL-01',
    title: 'Day-18 refill pre-check & 90-day lab router',
    category: 'workflow',
    categoryLabel: 'Workflow foundation',
    effortWeeks: 4.5,
    baseImpact: 86,
    requiredDeps: [],
    summary: 'Triggers automated Day-18 escalation readiness checks and queues missing lab requests on native order sets.'
  },
  {
    id: 'BL-02',
    title: 'Single-screen starter-to-maintenance PA checklist',
    category: 'workflow',
    categoryLabel: 'Workflow foundation',
    effortWeeks: 4.5,
    baseImpact: 88,
    requiredDeps: ['hl7LabProvenance'],
    summary: 'Consolidates baseline BMI/weight, verified LOINC labs, and titration history into one deterministic packet.'
  },
  {
    id: 'BL-03',
    title: 'Point-of-fill plan tier, PA cliff & voucher cap card',
    category: 'data',
    categoryLabel: 'Data integration',
    effortWeeks: 4.0,
    baseImpact: 82,
    requiredDeps: ['rxnormFormularySync'],
    summary: 'Surfaces step-therapy edits, dose-escalation PA cliffs, and voucher exhaustion rules before refrigerating pens.'
  },
  {
    id: 'BL-04',
    title: '14-day cold-chain return-to-stock & claim-reject queue',
    category: 'workflow',
    categoryLabel: 'Closed-loop ops',
    effortWeeks: 5.0,
    baseImpact: 87,
    requiredDeps: ['dispenseWebhook'],
    summary: 'Flags unpaid or stalled refrigerated GLP-1 fills within 48 hours so technicians resolve coverage before Day 14 RTS.'
  },
  {
    id: 'BL-05',
    title: 'Cited longitudinal GLP-1 titration & tolerability brief',
    category: 'ai_wrapper',
    categoryLabel: 'AI clinical wrapper',
    effortWeeks: 3.5,
    baseImpact: 93,
    requiredDeps: ['hl7LabProvenance', 'auditTelemetry'],
    summary: 'Drafts a concise pharmacist review brief only when every lab and weight value carries verified provenance.'
  },
  {
    id: 'BL-06',
    title: 'Generative prior-authorization medical necessity drafter',
    category: 'ai_wrapper',
    categoryLabel: 'AI clinical wrapper',
    effortWeeks: 4.5,
    baseImpact: 96,
    requiredDeps: ['hl7LabProvenance', 'rxnormFormularySync', 'auditTelemetry'],
    summary: 'Assembles payer-specific escalation justification mapped to verified step therapy and baseline clinical data.'
  },
  {
    id: 'BL-07',
    title: 'Predictive Month-3 to Month-12 drop-off outreach ranker',
    category: 'ai_wrapper',
    categoryLabel: 'AI ops wrapper',
    effortWeeks: 4.0,
    baseImpact: 85,
    requiredDeps: ['rxnormFormularySync', 'dispenseWebhook', 'auditTelemetry'],
    summary: 'Scores patients at risk of fill-4 escalation or voucher drop-off once RTS and formulary feeds are live.'
  }
]);

export const CRITICAL_PATH_MILESTONES = Object.freeze([
  {
    id: 'M1',
    label: 'HL7 & PA feed parse',
    window: 'W1 to W3',
    owner: 'Engineering',
    targetText: 'Normalize outside LOINC dates & PA rules'
  },
  {
    id: 'M2',
    label: '8-wk shadow replay',
    window: 'W4 to W11',
    owner: 'Compliance',
    targetText: '1,840 encounters with 0 safety escapes'
  },
  {
    id: 'M3',
    label: 'Wave 1 scale gate',
    window: 'M1 to M6',
    owner: 'Field Ops',
    targetText: '25 vs 25 matched stores & Wave 1 activation'
  },
  {
    id: 'M4',
    label: 'Wave 2 expansion',
    window: 'M7 to M12',
    owner: 'Product',
    targetText: 'Cold-chain RTS webhook & tier sync scaled'
  },
  {
    id: 'M5',
    label: 'Enterprise steady state',
    window: 'M13 to M36',
    owner: 'Clinical',
    targetText: 'Ongoing persistence & P&L governance'
  }
]);

export const BASE_RAID_LOG = Object.freeze([
  {
    id: 'ISS-01',
    type: 'Issue',
    severity: 'critical',
    title: 'External clinic feed strips specimen date on baseline eGFR and HbA1c labs',
    owner: 'Engineering',
    dueWindow: 'Pre-Wave 1',
    impact: 'Forces 5.0 min manual PDF fax search per escalation touch and risks stale dosing data.',
    mitigation: 'Deploy HL7 OBX-14 provenance parser and block unverified pre-fill until shadow replay clears.'
  },
  {
    id: 'RSK-01',
    type: 'Risk',
    severity: 'critical',
    title: 'Generative PA drafter cites unverified OCR weight and lab values from blurry faxes',
    owner: 'Clinical',
    dueWindow: 'Pre-Wave 1',
    impact: 'Inaccurate prior-authorization packets trigger payer denials and compliance audit exposure.',
    mitigation: 'Hold generative PA drafter behind HL7 provenance verification and pharmacist sign-off log.'
  },
  {
    id: 'ISS-02',
    type: 'Issue',
    severity: 'high',
    title: '14-day cold-chain return-to-stock reversals arrive via nightly batch CSV instead of webhook',
    owner: 'Field Ops',
    dueWindow: 'Wave 1 M2',
    impact: 'Delays copay-shock outreach by 36 hours while refrigerated pens sit unclaimed in will-call.',
    mitigation: 'Stand up hourly dispense and RTS webhook across initial Wave 1 pharmacies.'
  },
  {
    id: 'ASM-01',
    type: 'Assumption',
    severity: 'high',
    title: 'Payer clinical persistence-fee attribution holds across contracted employer cohorts',
    owner: 'Product',
    dueWindow: 'Monthly CFO gate',
    impact: 'Without contracted PEPM persistence fees, dispensing margin alone cannot fund high-touch outreach.',
    mitigation: 'Verify EnReachRx-style payer fee schedules during Week-2 contract review before Wave 1.'
  },
  {
    id: 'RSK-02',
    type: 'Risk',
    severity: 'medium',
    title: 'Float pharmacists lack standardized Day-18 escalation exception workflow training',
    owner: 'Field Ops',
    dueWindow: 'Pre-Wave 1',
    impact: 'Reverts exception-only queues back into 14-minute manual counter chases.',
    mitigation: 'Ship 20-minute exception-queue certification inside Wave 1 store onboarding.'
  },
  {
    id: 'DEC-01',
    type: 'Decision',
    severity: 'governed',
    title: 'Sequence deterministic Day-18 pre-check router ahead of generative AI PA drafter',
    owner: 'Product',
    dueWindow: 'Locked Gate',
    impact: 'Cuts bench minutes immediately without waiting on multi-feed AI provenance clearance.',
    mitigation: 'Approved jointly by Clinical Governance, VP Product, and Pharmacy Finance.'
  },
  {
    id: 'DEC-02',
    type: 'Decision',
    severity: 'governed',
    title: 'Enforce hard red cutover hold on any shadow-replay stale-lab escape',
    owner: 'Compliance',
    dueWindow: 'Locked Gate',
    impact: 'Blocks Wave 1 activation until 1,840 historical encounters clear with zero safety escapes.',
    mitigation: 'Automated CI and PMO cutover gate check prior to store activation.'
  },
  {
    id: 'ASM-02',
    type: 'Assumption',
    severity: 'medium',
    title: 'Centralized techs absorb exception callbacks within <= 6.0 bench minutes per touch',
    owner: 'Field Ops',
    dueWindow: '12-wk store pilot',
    impact: 'If bench touches exceed 6.0 minutes, store pickup queues degrade at full volume.',
    mitigation: 'Measure stopwatch bench minutes across 25 test vs 25 matched control stores.'
  }
]);

export const RACI_MATRIX = Object.freeze([
  {
    workstream: 'Clinical titration safety thresholds & lab recency rules',
    Clinical: 'A',
    Product: 'C',
    Engineering: 'I',
    Compliance: 'R',
    FieldOps: 'C'
  },
  {
    workstream: 'Dependency-weighted backlog & Day-18 pre-check scope',
    Clinical: 'C',
    Product: 'A',
    Engineering: 'R',
    Compliance: 'C',
    FieldOps: 'C'
  },
  {
    workstream: 'HL7 provenance parser & 14-day cold-chain RTS webhook',
    Clinical: 'I',
    Product: 'C',
    Engineering: 'A',
    Compliance: 'C',
    FieldOps: 'R'
  },
  {
    workstream: '8-week shadow replay & pharmacist override audit verification',
    Clinical: 'R',
    Product: 'I',
    Engineering: 'R',
    Compliance: 'A',
    FieldOps: 'I'
  },
  {
    workstream: 'Matched 25-vs-25 store trial & Wave 1 cutover execution',
    Clinical: 'C',
    Product: 'R',
    Engineering: 'C',
    Compliance: 'I',
    FieldOps: 'A'
  }
]);

export const REPLAY_WEEKLY_BASELINE = Object.freeze([
  { week: 'W1', encounters: 220, ruleAgreementPct: 97.8 },
  { week: 'W2', encounters: 228, ruleAgreementPct: 98.1 },
  { week: 'W3', encounters: 235, ruleAgreementPct: 98.4 },
  { week: 'W4', encounters: 230, ruleAgreementPct: 98.8 },
  { week: 'W5', encounters: 232, ruleAgreementPct: 99.0 },
  { week: 'W6', encounters: 234, ruleAgreementPct: 99.1 },
  { week: 'W7', encounters: 231, ruleAgreementPct: 99.3 },
  { week: 'W8', encounters: 230, ruleAgreementPct: 99.4 }
]);

export const SCENARIO_PRESETS = Object.freeze([
  {
    id: 'month6-actuals',
    label: 'Unremediated pilot bottlenecks (Hold & redesign gate)',
    shortLabel: 'Pilot bottlenecks (Hold)',
    description:
      'Naive scale-up state: manual lab and PA chases push review time to 14.5 minutes while 2 critical provenance blockers hold Wave 1 cutover.',
    levers: {
      clinicCompletionPct: 64,
      referralPullThroughPct: 59,
      reimbursementMixPct: 51,
      clinicianMinutesPerEncounter: 14.5
    },
    dependencies: {
      hl7LabProvenance: false,
      rxnormFormularySync: true,
      dispenseWebhook: false,
      auditTelemetry: false
    },
    raidStatuses: {
      'ISS-01': 'open',
      'RSK-01': 'open',
      'ISS-02': 'open',
      'ASM-01': 'open',
      'RSK-02': 'mitigated',
      'DEC-01': 'locked',
      'DEC-02': 'locked',
      'ASM-02': 'open'
    },
    replaySafety: {
      staleLabEscapes: 3,
      urgentFalseHoldPct: 1.4,
      clinicianSignoffComplete: false
    }
  },
  {
    id: 'wave1-remediated',
    label: 'Gated Day-18 & PA readiness cleared (Wave 1 Go)',
    shortLabel: 'Gated Wave 1 ready (Go)',
    description:
      'After verifying HL7 lab provenance, cold-chain RTS webhooks, and 8-week shadow replay: bench time drops to 9.0 minutes and Wave 1 cutover turns green.',
    levers: {
      clinicCompletionPct: 75,
      referralPullThroughPct: 69,
      reimbursementMixPct: 55,
      clinicianMinutesPerEncounter: 9.0
    },
    dependencies: {
      hl7LabProvenance: true,
      rxnormFormularySync: true,
      dispenseWebhook: true,
      auditTelemetry: true
    },
    raidStatuses: {
      'ISS-01': 'mitigated',
      'RSK-01': 'mitigated',
      'ISS-02': 'mitigated',
      'ASM-01': 'mitigated',
      'RSK-02': 'mitigated',
      'DEC-01': 'locked',
      'DEC-02': 'locked',
      'ASM-02': 'mitigated'
    },
    replaySafety: {
      staleLabEscapes: 0,
      urgentFalseHoldPct: 0.4,
      clinicianSignoffComplete: true
    }
  },
  {
    id: 'adverse-stress',
    label: 'Uncontracted payer & attrition stress (Stop gate)',
    shortLabel: 'Adverse stress (Stop)',
    description:
      'Downside stress test: zero persistence-fee mix, 46% pre-check completion, and 18.0-minute manual chases drive steady-state unit margin negative.',
    levers: {
      clinicCompletionPct: 46,
      referralPullThroughPct: 43,
      reimbursementMixPct: 33,
      clinicianMinutesPerEncounter: 18.0
    },
    dependencies: {
      hl7LabProvenance: false,
      rxnormFormularySync: false,
      dispenseWebhook: false,
      auditTelemetry: false
    },
    raidStatuses: {
      'ISS-01': 'open',
      'RSK-01': 'open',
      'ISS-02': 'open',
      'ASM-01': 'open',
      'RSK-02': 'open',
      'DEC-01': 'locked',
      'DEC-02': 'locked',
      'ASM-02': 'open'
    },
    replaySafety: {
      staleLabEscapes: 5,
      urgentFalseHoldPct: 2.3,
      clinicianSignoffComplete: false
    }
  }
]);
