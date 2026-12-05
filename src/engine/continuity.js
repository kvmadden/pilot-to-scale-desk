// Store Day-18 non-claim continuity engine for GLP-1 Desk (Lens 1).
// Pairs FDA DailyMed titration and missed-dose rules across Wegovy, Zepbound, Ozempic, and Mounjaro
// with a deterministic 6-clock Day-18 store queue covering titration steps, PA cliffs, coupon caps,
// cold-chain stockouts, and GI tolerability checks. All patient and clinic records are synthetic.

export const GLP1_FDA_LABELS = Object.freeze({
  wegovy: Object.freeze({
    key: 'wegovy',
    brand: 'Wegovy',
    ingredient: 'semaglutide',
    indication: 'Chronic weight management and CV risk reduction',
    stepsMg: Object.freeze([0.25, 0.5, 1.0, 1.7, 2.4]),
    maintenanceMg: Object.freeze([1.7, 2.4]),
    weeksPerStep: 4,
    missedDoseRule: 'Give missed dose if next scheduled dose is more than 2 days (48 hours) away. Otherwise skip. If 2 or more consecutive doses are missed, ask prescriber about restarting escalation (DailyMed Sec 2.4).',
    giEscalationRule: 'If a dose is not tolerated during 4-week escalation, ask prescriber to delay escalation for 4 weeks (DailyMed Sec 2.2). Pharmacist never alters dose independently.',
    contraceptiveNote: 'Discontinue at least 2 months before a planned pregnancy (DailyMed Sec 8.3).'
  }),
  zepbound: Object.freeze({
    key: 'zepbound',
    brand: 'Zepbound',
    ingredient: 'tirzepatide',
    indication: 'Chronic weight management and moderate-to-severe OSA',
    stepsMg: Object.freeze([2.5, 5, 7.5, 10, 12.5, 15]),
    maintenanceMg: Object.freeze([5, 10, 15]),
    weeksPerStep: 4,
    missedDoseRule: 'Give missed dose within 4 days (96 hours). After 4 days, skip and resume regular schedule (DailyMed Sec 2.3). Note: 2.5 mg is for treatment initiation and is not an approved maintenance dose.',
    giEscalationRule: 'Escalate in 2.5 mg increments after at least 4 weeks on current dose. Consider lower maintenance dose if not tolerated (DailyMed Sec 2.2). Pharmacist never alters dose independently.',
    contraceptiveNote: 'Advise patients on oral hormonal contraceptives to switch or add a barrier method for 4 weeks after initiation and after each dose escalation (DailyMed Sec 17).'
  }),
  ozempic: Object.freeze({
    key: 'ozempic',
    brand: 'Ozempic',
    ingredient: 'semaglutide',
    indication: 'Type 2 diabetes glycemic control and CV/CKD risk',
    stepsMg: Object.freeze([0.25, 0.5, 1.0, 2.0]),
    maintenanceMg: Object.freeze([0.5, 1.0, 2.0]),
    weeksPerStep: 4,
    missedDoseRule: 'Give missed dose within 5 days of scheduled administration. After 5 days, skip and give next scheduled dose (DailyMed Sec 2.1).',
    giEscalationRule: '0.25 mg starter dose is non-glycemic for 4 weeks, then advance to 0.5 mg. Increase after at least 4 weeks if additional control is needed (DailyMed Sec 2.2).',
    contraceptiveNote: 'Discontinue at least 2 months before a planned pregnancy (DailyMed Sec 8.3).'
  }),
  mounjaro: Object.freeze({
    key: 'mounjaro',
    brand: 'Mounjaro',
    ingredient: 'tirzepatide',
    indication: 'Type 2 diabetes glycemic control',
    stepsMg: Object.freeze([2.5, 5, 7.5, 10, 12.5, 15]),
    maintenanceMg: Object.freeze([5, 7.5, 10, 12.5, 15]),
    weeksPerStep: 4,
    missedDoseRule: 'Give missed dose within 4 days (96 hours). If more than 4 days have passed, skip the missed dose (DailyMed Sec 2.1).',
    giEscalationRule: '2.5 mg is for treatment initiation only. Increase by 2.5 mg increments after at least 4 weeks on current dose, watching insulin/sulfonylurea hypoglycemia risk (DailyMed Sec 2.1, 5.4).',
    contraceptiveNote: 'Advise oral contraceptive barrier backup for 4 weeks after start and each dose increase (DailyMed Highlights).'
  })
});

export const CONTINUITY_FILTER_TABS = Object.freeze([
  { id: 'all', label: 'All 5 Queue Blockers' },
  { id: 'titration', label: 'Titration Rx' },
  { id: 'pa-cliff', label: 'PA Cliff' },
  { id: 'coupon-cap', label: 'Coupon Cap' },
  { id: 'stockout', label: 'Stockout & Sat' },
  { id: 'gi-check', label: 'GI Check' }
]);

export const CONTINUITY_QUEUE_CASES = Object.freeze([
  Object.freeze({
    id: 'titration-rx',
    category: 'titration',
    queueRank: 1,
    urgencyTone: 'warn',
    blockerBadge: 'Day-18 Titration · 0 Refills',
    patient: 'Dana Archer (Synthetic · G-301)',
    ageSex: '41F · Commercial',
    prescriber: 'Dr. Lauren Ostrowski · Cypress Primary Care',
    productKey: 'wegovy',
    regimen: 'Wegovy 0.25 mg → 0.5 mg step (28-day pack)',
    fillNumber: 'Fill 1 → Fill 2 (Week-4 cliff)',
    cycleDay: 'Day 18 of 28 (10 days of pen supply left)',
    summary: 'Starter 0.25 mg pack has 0 refills and no 0.5 mg prescription on file before Saturday Day-28 runout.',
    clocks: Object.freeze([
      { name: '01 · DailyMed 28d Titration', todayVal: 'Unchecked until Day 27', scanVal: '4-wk starter ends Day 28 · 0.5 mg due', status: 'flag' },
      { name: '02 · Next-Strength e-Rx', todayVal: '0 refills on 0.25 mg · No 0.5 mg Rx', scanVal: 'Missing 0.5 mg Rx flagged 10d early', status: 'flag' },
      { name: '03 · Starter-NDC PA Scope', todayVal: 'Unchecked', scanVal: 'Active PA covers 0.25 mg through 2.4 mg', status: 'ok' },
      { name: '04 · COB Savings Cap & RTPB', todayVal: 'Unchecked', scanVal: '$25 copay verified via non-claim RTPB', status: 'ok' },
      { name: '05 · Cold-Chain Stock & Sat', todayVal: 'Day 28 = Saturday (Clinic Closed)', scanVal: 'Shifted to Wed Day 18 · 0.5 mg in fridge', status: 'flag' },
      { name: '06 · GI Tolerability Screen', todayVal: 'No check before refill', scanVal: 'Mild transient nausea resolved · Clear', status: 'ok' }
    ]),
    steps: Object.freeze({
      today: Object.freeze([
        { day: 'Day 1', title: '0.25 mg Starter Dispensed', detail: '28-day starter box picked up Saturday. Queue treats 4-week titration like a routine 30-day refill.' },
        { day: 'Day 18', title: 'Queue Stays Silent', detail: 'Submitting a test claim on Day 18 triggers NCPDP D.0 Reject 79 (Refill Too Soon), so no check runs.' },
        { day: 'Day 27', title: 'Late Friday Fax Misses Clinic', detail: '0 refills noticed Friday evening before Saturday runout while primary care office is closed.' },
        { day: 'Day 28', title: 'Missed Dose & Week-4 Drop-Off', detail: 'Patient misses >2 consecutive doses waiting for e-Rx (>30% commercial drop-off in Month 1, BHI 2024).' }
      ]),
      scan: Object.freeze([
        { day: 'Day 1', title: '0.25 mg Starter Dispensed', detail: '28-day starter box indexed against FDA 4-week step schedule and clinic weekday hours.' },
        { day: 'Day 18', title: 'Silent Non-Claim Scan', detail: 'Detects 0 refills on 0.25 mg, missing 0.5 mg step Rx, and closed Saturday Day-28 runout with 0 D.0 claims.' },
        { day: 'Day 20', title: '1 Consolidated Clinic Request', detail: 'Sends one structured prescriber prompt: advance to 0.5 mg or hold 0.25 mg (RPh never alters dose).' },
        { day: 'Day 28', title: 'On-Time Saturday Pickup', detail: 'Signed 0.5 mg e-Rx staged in cold storage Friday afternoon with portal refill status updated.' }
      ])
    }),
    clinicBundle: 'Prescriber Action Request (1 Touch): Dana Archer completes 4 weeks of Wegovy 0.25 mg on Day 28 (Saturday) with mild resolved GI symptoms and active multi-strength PA. Please send e-Rx for Wegovy 0.5 mg (28-day pack) or indicate 0.25 mg hold.',
    todayOutcome: 'Breaks at Week 4: 0 refills on a closed Saturday leave the patient past the 48-hour missed-dose window.',
    scanOutcome: 'Clears 0.5 mg titration e-Rx during weekday clinic hours 10 days before runout with zero premature live claims.'
  }),
  Object.freeze({
    id: 'pa-cliff',
    category: 'pa-cliff',
    queueRank: 2,
    urgencyTone: 'stop',
    blockerBadge: 'Starter-NDC PA Lock · Reject 75',
    patient: 'Nadia Lin (Synthetic · G-313)',
    ageSex: '36F · Commercial',
    prescriber: 'Dr. Ade Okonkwo · Lakeshore Endocrinology',
    productKey: 'zepbound',
    regimen: 'Zepbound 2.5 mg → 5 mg step (28-day pack)',
    fillNumber: 'Fill 1 → Fill 2 (Starter PA expiry)',
    cycleDay: 'Day 18 of 28 (10 days of pen supply left)',
    summary: 'Initial 28-day prior authorization is locked strictly to the 2.5 mg starter NDC and blocks 5 mg on Day 28.',
    clocks: Object.freeze([
      { name: '01 · DailyMed 28d Titration', todayVal: '2.5 mg initiation ends Day 28', scanVal: '2.5 mg is non-maintenance · 5 mg step due', status: 'flag' },
      { name: '02 · Next-Strength e-Rx', todayVal: '0 refills on 2.5 mg', scanVal: 'Pairs 5 mg e-Rx ask with strength ePA', status: 'flag' },
      { name: '03 · Starter-NDC PA Scope', todayVal: 'NCPDP Reject 75 discovered Day 28', scanVal: '2.5 mg NDC-only PA lock caught Day 18', status: 'flag' },
      { name: '04 · COB Savings Cap & RTPB', todayVal: 'Blocked behind PA reject', scanVal: '$25 copay once 5 mg ePA clears ($1,650 cap)', status: 'ok' },
      { name: '05 · Cold-Chain Stock & Sat', todayVal: '5 mg unreserved', scanVal: '10-day lead window before Friday pickup', status: 'ok' },
      { name: '06 · GI & Contraceptive Rule', todayVal: 'Barrier reminder missed on step', scanVal: 'Flags 4-wk oral contraceptive backup note', status: 'flag' }
    ]),
    steps: Object.freeze({
      today: Object.freeze([
        { day: 'Day 1', title: '2.5 mg Starter Picked Up', detail: 'Initial 4-week pack dispensed under a 28-day starter-NDC prior authorization.' },
        { day: 'Day 18', title: 'PA NDC Scope Ignored', detail: 'Dispensing queue sees an active PA date and assumes all strengths are covered.' },
        { day: 'Day 27', title: '5 mg Hits Reject 75', detail: 'Clinic sends 5 mg on Day 27, triggering Reject 75 because plan locked PA to 2.5 mg starter NDC.' },
        { day: 'Day 28', title: '5-Business-Day PA Gap', detail: 'Patient misses Friday dose past the 96-hour window while clinic faxes continuation notes.' }
      ]),
      scan: Object.freeze([
        { day: 'Day 1', title: '2.5 mg Starter Picked Up', detail: 'PA expiration and covered NDC list indexed on fill completion.' },
        { day: 'Day 18', title: 'Starter-NDC Lock Flagged', detail: 'Non-claim check catches 2.5 mg NDC restriction plus 4-week tirzepatide barrier contraception counsel flag.' },
        { day: 'Day 20', title: 'Bundled 5 mg e-Rx + ePA', detail: 'Single clinic packet requests 5 mg e-Rx and initiates 5 mg continuation ePA in one touch.' },
        { day: 'Day 28', title: 'Approved 5 mg Ready Friday', detail: 'Payer ePA clears Day 23 and pharmacist counseling flag cues 4-week contraceptive backup at pickup.' }
      ])
    }),
    clinicBundle: 'Prescriber Action Request (1 Touch): Nadia Lin finishes 4-week Zepbound 2.5 mg initiation on Day 28. Current payer PA covers 2.5 mg NDC only. Bundled request attached for Zepbound 5 mg e-Rx plus strength-specific continuation ePA.',
    todayOutcome: 'Breaks at Fill 2: starter-NDC Reject 75 surfaces at Friday pickup and forces a 5-day therapy gap.',
    scanOutcome: 'Opens 5 mg e-Rx and continuation ePA together on Day 18 so payer approval clears days before runout.'
  }),
  Object.freeze({
    id: 'coupon-cap',
    category: 'coupon-cap',
    queueRank: 3,
    urgencyTone: 'stop',
    blockerBadge: 'Voucher Cap · $25 → $485 OOP',
    patient: 'Elena Vance (Synthetic · G-314)',
    ageSex: '47F · Commercial',
    prescriber: 'Jamie Reyes, NP · Northgate Medical Group',
    productKey: 'wegovy',
    regimen: 'Wegovy 1.0 mg → 1.7 mg maintenance step',
    fillNumber: 'Fill 4 → Fill 5 (Annual voucher ceiling)',
    cycleDay: 'Day 18 of 28 (10 days of pen supply left)',
    summary: 'Annual $1,800 manufacturer savings card has $150 left, causing an unannounced $25 to $485 register jump.',
    clocks: Object.freeze([
      { name: '01 · DailyMed 28d Titration', todayVal: '4-wk 1.0 mg ends Day 28', scanVal: 'Eligible for 1.7 mg maintenance step', status: 'ok' },
      { name: '02 · Next-Strength e-Rx', todayVal: '0 refills left on 1.0 mg', scanVal: '1.7 mg maintenance e-Rx requested Day 18', status: 'flag' },
      { name: '03 · Starter-NDC PA Scope', todayVal: 'Active', scanVal: 'PA active through Month 12 for 1.7 mg', status: 'ok' },
      { name: '04 · COB Savings Cap & RTPB', todayVal: 'Surprise $485 copay at Day-28 register', scanVal: 'Non-claim RTPB flags $150 voucher balance', status: 'flag' },
      { name: '05 · Cold-Chain Stock & Sat', todayVal: '14-day fridge RTS risk after walk-away', scanVal: 'Holds fridge staging until coverage confirmed', status: 'flag' },
      { name: '06 · GI Tolerability Screen', todayVal: 'Unchecked', scanVal: 'Tolerating 1.0 mg with zero missed doses', status: 'ok' }
    ]),
    steps: Object.freeze({
      today: Object.freeze([
        { day: 'Day 1', title: 'Fill 4 Dispensed at $25', detail: 'Manufacturer secondary voucher absorbs remaining deductible down to $25 copay.' },
        { day: 'Day 18', title: 'COB Balance Unread', detail: 'Cumulative voucher ledger is never compared against next-fill plan out-of-pocket exposure.' },
        { day: 'Day 28', title: '$485 Register Copay Shock', detail: '47.6% of GLP-1 stops tie to cost/coverage shock (Gasoyan 2026). Patient leaves pen at counter.' },
        { day: 'Day 42', title: '14-Day Cold-Chain RTS Loss', detail: 'Unclaimed $650+ refrigerated pen sits 14 days in fridge before claim reversal and bench restock.' }
      ]),
      scan: Object.freeze([
        { day: 'Day 1', title: 'Fill 4 Dispensed at $25', detail: 'Secondary COB ledger logs $1,650 used of $1,800 annual savings ceiling.' },
        { day: 'Day 18', title: 'Non-Claim RTPB Price Check', detail: 'Silent RTPB transaction (0 live D.0 claims) projects $485 patient pay after $150 remaining cap.' },
        { day: 'Day 21', title: 'Coverage & 90-Day Mail Option', detail: 'Clinic bundle pairs 1.7 mg maintenance e-Rx with plan-preferred 90-day deductible/HSA option in portal.' },
        { day: 'Day 28', title: 'Confirmed Pickup · Zero RTS', detail: 'Out-of-pocket path settled before pen enters fridge staging, preventing register abandonment.' }
      ])
    }),
    clinicBundle: 'Prescriber & Benefit Notice (1 Touch): Elena Vance reaches Wegovy 1.7 mg maintenance on Day 28. Non-claim RTPB projects a $485 out-of-pocket shift as secondary savings cap exhausts ($150 remaining). Confirm 1.7 mg e-Rx and preferred 90-day plan tier.',
    todayOutcome: 'Breaks at register: $25 to $485 shock drives walk-away and a 14-day cold-chain return-to-stock reversal.',
    scanOutcome: 'Flags $150 voucher balance via silent non-claim RTPB on Day 18 so cost options clear before fridge staging.'
  }),
  Object.freeze({
    id: 'fridge-stockout',
    category: 'stockout',
    queueRank: 4,
    urgencyTone: 'warn',
    blockerBadge: 'Fridge OOS · Duplicate Strength',
    patient: 'Marcus Quan (Synthetic · G-315)',
    ageSex: '52M · Employer Plan',
    prescriber: 'Dr. Sun-Hee Park · Bayview Weight Health',
    productKey: 'zepbound',
    regimen: 'Zepbound 5 mg → 7.5 mg step (target 10 mg)',
    fillNumber: 'Fill 2 → Fill 3 (Wholesaler allocation)',
    cycleDay: 'Day 18 of 28 (10 days of pen supply left)',
    summary: 'Auto-refill would re-request old 5 mg while 7.5 mg is out of stock in the store refrigerator.',
    clocks: Object.freeze([
      { name: '01 · DailyMed 28d Titration', todayVal: 'Auto-requests duplicate 5 mg', scanVal: '4-wk 5 mg complete · Ask 7.5 mg vs hold', status: 'flag' },
      { name: '02 · Next-Strength e-Rx', todayVal: 'Two active strengths risk error', scanVal: 'Queues RPh deactivation of old 5 mg Rx', status: 'flag' },
      { name: '03 · Starter-NDC PA Scope', todayVal: '7.5 mg 1-fill transition limit unread', scanVal: 'Plan 1-fill transition rule verified for 7.5 mg', status: 'ok' },
      { name: '04 · COB Savings Cap & RTPB', todayVal: 'Unchecked', scanVal: '$25 commercial tier verified via RTPB', status: 'ok' },
      { name: '05 · Cold-Chain Stock & Sat', todayVal: '7.5 mg OOS on Day-27 arrival', scanVal: 'Reserves wholesaler 7.5 mg allocation Day 18', status: 'flag' },
      { name: '06 · GI Tolerability Screen', todayVal: 'Unchecked', scanVal: 'Zero GI events reported on 5 mg', status: 'ok' }
    ]),
    steps: Object.freeze({
      today: Object.freeze([
        { day: 'Day 1', title: '5 mg Box Dispensed', detail: 'Patient completes Weeks 5 to 8 on Zepbound 5 mg.' },
        { day: 'Day 18', title: 'Wrong-Strength Auto-Refill', detail: 'Legacy refill logic pings clinic for another 5 mg box instead of checking prescriber 10 mg target.' },
        { day: 'Day 27', title: 'Late 7.5 mg Switch Hits OOS', detail: 'Clinic cancels 5 mg and sends 7.5 mg on Day 27, which is out of stock in store fridge (11.8% stop driver, Gasoyan 2026).' },
        { day: 'Day 28', title: 'Supply Delay & Dual-Rx Risk', detail: 'Both 5 mg and 7.5 mg remain visible on profile, risking wrong-strength fill or missed weekly window.' }
      ]),
      scan: Object.freeze([
        { day: 'Day 1', title: '5 mg Box Dispensed', detail: 'Target 10 mg titration ladder and 28-day checkpoint logged.' },
        { day: 'Day 18', title: 'Step & Wholesaler Check', detail: 'Suppresses duplicate 5 mg auto-request and checks local distributor 7.5 mg cold-chain inventory.' },
        { day: 'Day 21', title: '7.5 mg Confirmed & Reserved', detail: 'Prescriber signs 7.5 mg step, distributor tote allocates 1 box for Day 24, and RPh deactivates old 5 mg.' },
        { day: 'Day 28', title: 'Single Verified Strength Ready', detail: 'Allocated 7.5 mg box waiting in fridge with clean single-strength profile.' }
      ])
    }),
    clinicBundle: 'Prescriber Action Request (1 Touch): Marcus Quan completes 4 weeks of Zepbound 5 mg on Day 28 toward 10 mg target. Confirm step to 7.5 mg (plan allows 1 transition fill, distributor stock available for Day-24 delivery) or continue 5 mg.',
    todayOutcome: 'Breaks on Day 27: wrong-strength auto-refill collides with 7.5 mg fridge stockout and dual-strength confusion.',
    scanOutcome: 'Confirms 7.5 mg step on Day 18, reserves distributor cold-chain stock 6 days early, and retires old 5 mg Rx.'
  }),
  Object.freeze({
    id: 'gi-check',
    category: 'gi-check',
    queueRank: 5,
    urgencyTone: 'stop',
    blockerBadge: 'GI Tolerability · Hold Step Ask',
    patient: 'Priya Hollis (Synthetic · G-305)',
    ageSex: '55F · Commercial (T2D + Metformin)',
    prescriber: 'Dr. Harold Benz · Oakcrest Internal Medicine',
    productKey: 'mounjaro',
    regimen: 'Mounjaro 2.5 mg → 5 mg on file (GI symptoms)',
    fillNumber: 'Fill 1 → Fill 2 (Escalation safety gate)',
    cycleDay: 'Day 18 of 28 (Moderate nausea & vomiting logged)',
    summary: '5 mg e-Rx is already on file, but moderate nausea and vomiting 2 days ago warrant prescriber step-delay review.',
    clocks: Object.freeze([
      { name: '01 · DailyMed 28d Titration', todayVal: 'Auto-queues 5 mg step blindly', scanVal: 'Holds blind 5 mg step for prescriber GI review', status: 'flag' },
      { name: '02 · Next-Strength e-Rx', todayVal: '5 mg on file fills automatically', scanVal: '5 mg paused in pre-check pending MD reply', status: 'flag' },
      { name: '03 · Starter-NDC PA Scope', todayVal: 'Active T2D PA', scanVal: 'T2D PA covers both 2.5 mg and 5 mg', status: 'ok' },
      { name: '04 · COB Savings Cap & RTPB', todayVal: '$25 copay', scanVal: '$25 copay verified on either strength', status: 'ok' },
      { name: '05 · Cold-Chain Stock & Sat', todayVal: '5 mg staged prematurely', scanVal: 'Both 2.5 mg and 5 mg in fridge stock', status: 'ok' },
      { name: '06 · GI Tolerability Screen', todayVal: '14.6% quit for GI side effects', scanVal: 'Moderate nausea/vomiting routed to MD (no red flags)', status: 'flag' }
    ]),
    steps: Object.freeze({
      today: Object.freeze([
        { day: 'Day 1', title: '2.5 mg + 5 mg Sent Together', detail: 'Prescriber sends both 2.5 mg starter and 5 mg step-up e-Rx at initial visit.' },
        { day: 'Day 16', title: 'Unrecorded GI Flare', detail: 'Patient develops moderate nausea and vomiting after Dose 3 with no pre-step check.' },
        { day: 'Day 27', title: 'Blind 5 mg Auto-Fill', detail: 'Queue automatically fills 5 mg escalation despite active intolerance.' },
        { day: 'Day 30', title: 'Early Treatment Abandonment', detail: 'Dose jump worsens GI distress and drives discontinuation (14.6% GI stop share, Gasoyan 2026).' }
      ]),
      scan: Object.freeze([
        { day: 'Day 1', title: 'Dual Strengths Indexed', detail: '2.5 mg dispensed and upcoming 5 mg escalation tagged for Day-18 tolerability check.' },
        { day: 'Day 18', title: 'GI & Red-Flag Triage', detail: 'Screens for severe abdominal pain or dehydration (none present, otherwise immediate MD hold) and logs moderate GI.' },
        { day: 'Day 20', title: 'Prescriber Step-vs-Hold Note', detail: 'Pharmacist sends concise GI note asking Dr. Benz whether to hold 2.5 mg 4 more weeks or proceed to 5 mg.' },
        { day: 'Day 28', title: 'Prescriber-Confirmed Fill', detail: 'Prescriber authorizes 4-week 2.5 mg bridge + hydration counseling, keeping patient safely on therapy.' }
      ])
    }),
    clinicBundle: 'Prescriber Clinical Check (1 Touch): Priya Hollis (Day 18 on Mounjaro 2.5 mg + metformin) reports 2 days of moderate nausea/vomiting with oral fluids tolerated and zero severe abdominal pain. 5 mg e-Rx is on file. Confirm: hold at 2.5 mg for 4 weeks or proceed to 5 mg?',
    todayOutcome: 'Breaks after Fill 2: blind auto-escalation from 2.5 mg to 5 mg during active GI symptoms triggers drop-off.',
    scanOutcome: 'Catches moderate GI intolerance before auto-filling 5 mg and routes step-vs-hold decision to prescriber.'
  })
]);

export function evaluateContinuityQueue({ filterCategory = 'all', selectedCaseId = 'titration-rx', mode = 'scan' } = {}) {
  const validCategory = CONTINUITY_FILTER_TABS.some((t) => t.id === filterCategory) ? filterCategory : 'all';
  const filteredCases =
    validCategory === 'all'
      ? CONTINUITY_QUEUE_CASES
      : CONTINUITY_QUEUE_CASES.filter((c) => c.category === validCategory);

  const activeCase =
    filteredCases.find((c) => c.id === selectedCaseId) ||
    filteredCases[0] ||
    CONTINUITY_QUEUE_CASES[0];

  const labelInfo = GLP1_FDA_LABELS[activeCase.productKey];
  const cleanMode = mode === 'today' ? 'today' : 'scan';

  return {
    filterCategory: validCategory,
    mode: cleanMode,
    totalCases: CONTINUITY_QUEUE_CASES.length,
    flaggedClockCount: activeCase.clocks.filter((c) => c.status === 'flag').length,
    filteredCases,
    activeCase,
    labelInfo
  };
}
