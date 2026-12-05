// Canonical source of truth for Harborline Health system footprint, unit economics,
// candidate backlog items, upstream readiness feeds, RAID items, RACI governance, and presets.

export const SYSTEM_FOOTPRINT = Object.freeze({
  systemName: 'Harborline Health',
  programName: 'Cardiometabolic & Specialty Referral Scale Desk',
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
    label: 'Clinic intake completion',
    shortLabel: 'Clinic completion',
    unit: '%',
    min: 40,
    max: 90,
    step: 1,
    plan: PILOT_PLAN_ASSUMPTIONS.clinicCompletionPct,
    shockDelta: 8,
    proofNote: 'Share of eligible uncontrolled T2D, CKD, and ASCVD visits completing structured escalation intake.'
  },
  {
    key: 'referralPullThroughPct',
    label: '30-day specialty referral pull-through',
    shortLabel: 'Referral pull-through',
    unit: '%',
    min: 35,
    max: 85,
    step: 1,
    plan: PILOT_PLAN_ASSUMPTIONS.referralPullThroughPct,
    shockDelta: 8,
    proofNote: 'Referred patients completing closed-loop therapy initiation across Harborline pharmacies within 30 days.'
  },
  {
    key: 'reimbursementMixPct',
    label: 'Value-based & specialty capture mix',
    shortLabel: 'Reimbursement mix',
    unit: '%',
    min: 25,
    max: 75,
    step: 1,
    plan: PILOT_PLAN_ASSUMPTIONS.reimbursementMixPct,
    shockDelta: 8,
    proofNote: 'Share of therapy starts under shared-savings plus in-network specialty dispensing vs clinic fee-for-service only.'
  },
  {
    key: 'clinicianMinutesPerEncounter',
    label: 'Clinician review minutes per encounter',
    shortLabel: 'Clinician time',
    unit: 'min',
    min: 6.0,
    max: 22.0,
    step: 0.5,
    plan: PILOT_PLAN_ASSUMPTIONS.clinicianMinutesPerEncounter,
    shockDelta: 3.0,
    proofNote: 'Pharmacist and care-team minutes per patient. Unverified outside labs add 5.0 minutes of manual chart hunting.'
  }
]);

export const UPSTREAM_DEPENDENCIES = Object.freeze([
  {
    id: 'hl7LabProvenance',
    label: 'HL7 lab provenance & 90-day LOINC feed',
    shortLabel: 'HL7 lab provenance',
    owner: 'Engineering',
    detail: 'Verifies outside eGFR, HbA1c, and potassium dates and units before pre-visit summary or order entry.'
  },
  {
    id: 'rxnormFormularySync',
    label: 'Normalized RxNorm & regional formulary sync',
    shortLabel: 'RxNorm formulary sync',
    owner: 'Product',
    detail: 'Maps cardiometabolic therapies to regional plan tiers, step-therapy rules, and copay assistance.'
  },
  {
    id: 'dispenseWebhook',
    label: '240-pharmacy dispense & reversal webhook',
    shortLabel: 'Dispense webhook',
    owner: 'Field Ops',
    detail: 'Streams 14-day primary abandonment, claim reversals, and first-fill timestamps back to clinic queues.'
  },
  {
    id: 'auditTelemetry',
    label: 'Clinician sign-off & override audit log',
    shortLabel: 'Override audit log',
    owner: 'Compliance',
    detail: 'Records field-level provenance citations, clinician edits, and matched-cohort shadow evaluation metrics.'
  }
]);

export const PRD_SPEC = Object.freeze({
  title: 'Closed-Loop Cardiometabolic & Specialty Escalation Workbench',
  owner: 'Director of Clinical Product & Program Governance',
  problem:
    'Across 18 pilot clinics, eligible cardiometabolic referrals lose 9 percentage points of 30-day pull-through and absorb 14.5 clinician minutes per visit because outside LOINC safety labs arrive without verified timestamps and pharmacy claim reversals never route back to the care team.',
  targetOutcome:
    'Cut clinician review time at or below 10.0 minutes per encounter and lift 30-day specialty pull-through to 68% or higher before committing $2.10M across Waves 1 and 2.',
  nonGoals: [
    'Autonomous clinical coverage denials or unsupervised medication changes without clinician sign-off.',
    'Deploying generative chart summaries over unverified OCR or stale laboratory values.',
    'Custom one-off clinic templates outside the shared 180-clinic EHR order set.'
  ],
  cohortComparison: Object.freeze([
    {
      metric: '30-day therapy initiation on referred patients',
      pilot: '59.0%',
      matchedControl: '47.5%',
      didLift: '+11.5 pts',
      targetAtScale: '>= 68.0%'
    },
    {
      metric: 'Median days from clinic referral to first pharmacy fill',
      pilot: '9.4 days',
      matchedControl: '16.8 days',
      didLift: '-7.4 days',
      targetAtScale: '<= 7.5 days'
    },
    {
      metric: 'Clinician chart-review & packet minutes per encounter',
      pilot: '14.5 min',
      matchedControl: '11.2 min',
      didLift: '+3.3 min drag',
      targetAtScale: '<= 10.0 min'
    },
    {
      metric: '14-day unaddressed pharmacy claim reversals',
      pilot: '18.2%',
      matchedControl: '24.6%',
      didLift: '-6.4 pts',
      targetAtScale: '<= 10.0%'
    }
  ]),
  safetyGuardrails: Object.freeze([
    {
      id: 'SG-01',
      rule: 'Zero silent pass-through of renal or potassium labs older than 90 days',
      threshold: '0 escapes in shadow replay',
      stopAction: 'Hold Wave 1 cutover and route missing labs to deterministic order queue.'
    },
    {
      id: 'SG-02',
      rule: 'Urgent cardiometabolic referral false-hold ceiling',
      threshold: '<= 1.0% false interface holds',
      stopAction: 'Bypass automated packet hold and escalate directly to lead clinic pharmacist.'
    },
    {
      id: 'SG-03',
      rule: 'Clinician override burden on decision support prompts',
      threshold: '< 15.0% override rate',
      stopAction: 'Suppress noisy AI draft cards until upstream formulary and lab provenance clear.'
    }
  ])
});

export const BACKLOG_FEATURES = Object.freeze([
  {
    id: 'BL-01',
    title: 'Missing-lab order router & 90-day renal safety check',
    category: 'workflow',
    categoryLabel: 'Workflow foundation',
    effortWeeks: 4.5,
    baseImpact: 86,
    requiredDeps: [],
    summary: 'Queues missing eGFR, potassium, and HbA1c orders before the visit using native EHR order sets.'
  },
  {
    id: 'BL-02',
    title: 'Single-screen specialty referral packet checklist',
    category: 'workflow',
    categoryLabel: 'Workflow foundation',
    effortWeeks: 4.5,
    baseImpact: 88,
    requiredDeps: ['hl7LabProvenance'],
    summary: 'Consolidates diagnosis codes, verified LOINC labs, and prior drug trials into one pre-submission gate.'
  },
  {
    id: 'BL-03',
    title: 'Point-of-prescribing plan tier & copay card',
    category: 'data',
    categoryLabel: 'Data integration',
    effortWeeks: 4.0,
    baseImpact: 82,
    requiredDeps: ['rxnormFormularySync'],
    summary: 'Surfaces regional formulary tier and step-therapy rules before the clinician signs the prescription.'
  },
  {
    id: 'BL-04',
    title: '14-day primary abandonment & claim reversal queue',
    category: 'workflow',
    categoryLabel: 'Closed-loop ops',
    effortWeeks: 5.0,
    baseImpact: 87,
    requiredDeps: ['dispenseWebhook'],
    summary: 'Flags unpaid or reversed specialty fills across 240 pharmacies so liaisons intervene within 48 hours.'
  },
  {
    id: 'BL-05',
    title: 'Cited pre-visit cardiometabolic H&P brief',
    category: 'ai_wrapper',
    categoryLabel: 'AI clinical wrapper',
    effortWeeks: 3.5,
    baseImpact: 93,
    requiredDeps: ['hl7LabProvenance', 'auditTelemetry'],
    summary: 'Drafts a concise longitudinal titration brief only when every lab value carries verified LOINC provenance.'
  },
  {
    id: 'BL-06',
    title: 'Generative prior-authorization medical necessity drafter',
    category: 'ai_wrapper',
    categoryLabel: 'AI clinical wrapper',
    effortWeeks: 4.5,
    baseImpact: 96,
    requiredDeps: ['hl7LabProvenance', 'rxnormFormularySync', 'auditTelemetry'],
    summary: 'Assembles payer-specific clinical justification mapped to verified step therapy and baseline labs.'
  },
  {
    id: 'BL-07',
    title: 'Predictive 30-day refill attrition outreach ranker',
    category: 'ai_wrapper',
    categoryLabel: 'AI ops wrapper',
    effortWeeks: 4.0,
    baseImpact: 85,
    requiredDeps: ['rxnormFormularySync', 'dispenseWebhook', 'auditTelemetry'],
    summary: 'Scores patients likely to abandon therapy before fill two so pharmacy outreach prioritizes high-risk cohorts.'
  }
]);

export const CRITICAL_PATH_MILESTONES = Object.freeze([
  {
    id: 'M1',
    label: 'HL7 lab provenance',
    window: 'W1 to W3',
    owner: 'Engineering',
    targetText: 'Normalize outside LOINC dates & units'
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
    label: 'Wave 1 (60 clinics)',
    window: 'M1 to M6',
    owner: 'Field Ops',
    targetText: '60 clinics & 80 pharmacies live'
  },
  {
    id: 'M4',
    label: 'Wave 2 (120 clinics)',
    window: 'M7 to M12',
    owner: 'Product',
    targetText: 'Dispense webhook & tier sync scaled'
  },
  {
    id: 'M5',
    label: 'Full scale (180 / 240)',
    window: 'M13 to M36',
    owner: 'Clinical',
    targetText: 'Network steady-state P&L governance'
  }
]);

export const BASE_RAID_LOG = Object.freeze([
  {
    id: 'ISS-01',
    type: 'Issue',
    severity: 'critical',
    title: 'Regional EHR interface strips specimen date on outside eGFR labs',
    owner: 'Engineering',
    dueWindow: 'Pre-Wave 1',
    impact: 'Forces 5.0 min manual PDF chart search per visit and risks stale renal dosing.',
    mitigation: 'Deploy OBX-14 provenance parser and block unverified lab pre-fill until replay passes.'
  },
  {
    id: 'RSK-01',
    type: 'Risk',
    severity: 'critical',
    title: 'Draft AI intake summary cites unverified OCR lab values on blurry faxes',
    owner: 'Clinical',
    dueWindow: 'Pre-Wave 1',
    impact: 'Silent clinical inaccuracy could propagate into prior-authorization submissions.',
    mitigation: 'Hold generative brief behind HL7 provenance check and clinician sign-off audit log.'
  },
  {
    id: 'ISS-02',
    type: 'Issue',
    severity: 'high',
    title: 'Specialty pharmacy claim reversals arrive via nightly CSV rather than real-time webhook',
    owner: 'Field Ops',
    dueWindow: 'Wave 1 M2',
    impact: 'Delays outreach by 36 hours on high-copay cardiometabolic prescriptions.',
    mitigation: 'Stand up hourly dispense reversal webhook across initial 80 Wave 1 pharmacies.'
  },
  {
    id: 'ASM-01',
    type: 'Assumption',
    severity: 'high',
    title: 'Regional shared-savings attribution holds above 50% across suburban pods',
    owner: 'Product',
    dueWindow: 'Monthly CFO gate',
    impact: 'A 10-point drop in value-based mix trims $1.38M from 3-year cumulative P&L.',
    mitigation: 'Reconcile payer roster attribution monthly in CFO variance bridge before Wave 2.'
  },
  {
    id: 'RSK-02',
    type: 'Risk',
    severity: 'medium',
    title: 'Float clinical pharmacists lack standardized Wave 1 escalation training',
    owner: 'Field Ops',
    dueWindow: 'Pre-Wave 1',
    impact: 'Inconsistent intake completion across rural and float-staffed clinics.',
    mitigation: 'Ship 25-minute case certification inside clinic onboarding checklist.'
  },
  {
    id: 'DEC-01',
    type: 'Decision',
    severity: 'governed',
    title: 'Sequence deterministic lab router ahead of generative PA drafter',
    owner: 'Product',
    dueWindow: 'Locked M6',
    impact: 'Recovers 3.8 clinician minutes immediately without waiting on multi-feed AI clearance.',
    mitigation: 'Approved jointly by Chief Medical Officer, VP Product, and CFO at Month 6 gate.'
  },
  {
    id: 'DEC-02',
    type: 'Decision',
    severity: 'governed',
    title: 'Enforce hard red cutover stop on any shadow replay stale-lab escape',
    owner: 'Compliance',
    dueWindow: 'Locked M6',
    impact: 'Prevents Wave 1 launch until 1,840 historical encounters clear with zero renal dosing escapes.',
    mitigation: 'Automated CI and PMO cutover gate check prior to Monday clinic activation.'
  },
  {
    id: 'ASM-02',
    type: 'Assumption',
    severity: 'medium',
    title: 'Existing care coordinators absorb 14-day abandonment callbacks within current FTE',
    owner: 'Field Ops',
    dueWindow: 'Wave 1 M4',
    impact: 'If callback volume exceeds 14% of starts, regional pods need 2.5 additional FTEs.',
    mitigation: 'Monitor matched-cohort callback minutes weekly during Wave 1 ramp.'
  }
]);

export const RACI_MATRIX = Object.freeze([
  {
    workstream: 'Clinical safety thresholds & renal dosing protocol',
    Clinical: 'A',
    Product: 'C',
    Engineering: 'I',
    Compliance: 'R',
    FieldOps: 'C'
  },
  {
    workstream: 'Dependency-weighted backlog & EHR workflow scope',
    Clinical: 'C',
    Product: 'A',
    Engineering: 'R',
    Compliance: 'C',
    FieldOps: 'C'
  },
  {
    workstream: 'HL7 lab provenance parser & pharmacy dispense webhook',
    Clinical: 'I',
    Product: 'C',
    Engineering: 'A',
    Compliance: 'C',
    FieldOps: 'R'
  },
  {
    workstream: '8-week shadow replay & audit log verification',
    Clinical: 'R',
    Product: 'I',
    Engineering: 'R',
    Compliance: 'A',
    FieldOps: 'I'
  },
  {
    workstream: 'Wave 1 clinic & pharmacy cutover execution (60 / 80 sites)',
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
    label: 'Month 6 pilot actuals (Redesign gate)',
    shortLabel: 'Month 6 actuals',
    description:
      'Current 18-clinic pilot readout: manual outside-lab checks push clinician review to 14.5 minutes and 2 critical safety/interface blockers hold Wave 1 cutover.',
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
    label: 'Post-remediation Wave 1 target (Scale & Go)',
    shortLabel: 'Wave 1 target',
    description:
      'After clearing HL7 lab provenance, pharmacy dispense webhooks, and 8-week shadow replay: clinician review drops to 9.0 minutes, NPV clears +$4.4M, and Wave 1 cutover turns green.',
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
    label: 'Payer compression & attrition stress (Retire gate)',
    shortLabel: 'Adverse stress',
    description:
      'Downside stress test: payer mix shifts to fee-for-service, clinic completion stalls at 46%, and full-scale monthly unit margin turns negative even before rollout capex.',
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
