// Tests Overview screen dynamic synthesis, editorial broadsheet invariants,
// light-paper enforcement, native cursor rule, and preserved interactive controls.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInitialState, evaluateDeskState } from '../src/engine/index.js';
import { LENS_DEFS, buildOverviewModel, renderWaterfallSvg } from '../src/ui/app.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('Overview screen and editorial broadsheet invariants', () => {
  it('enforces white paper theme-color, typography stack, zero dark-mode overrides, and native reading cursor', () => {
    const html = readFileSync(join(rootDir, 'index.html'), 'utf8');
    const css = readFileSync(join(rootDir, 'styles.css'), 'utf8');

    assert.match(html, /<meta\s+name="theme-color"\s+content="#ffffff"\s*>/i);
    assert.match(html, /Source\+Serif\+4/);
    assert.match(html, /Libre\+Franklin/);
    assert.match(html, /IBM\+Plex\+Mono/);
    assert.match(html, /Independent portfolio work by Kevin Madden/);
    assert.match(html, /Screens are demos with fictional data\./);

    assert.equal(/@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/i.test(css), false, 'Dark mode media query must be removed');
    assert.match(css, /cursor:\s*default/);
    assert.match(css, /\.pill\s*\{[^}]*padding:\s*5px\s+12px/s);
    assert.match(css, /grid-template-columns:\s*minmax\(0,\s*5fr\)\s+minmax\(0,\s*7fr\)/);
  });

  it('defines all four editorial tabs with Overview first and preserves all interactive control hooks', () => {
    assert.deepEqual(
      LENS_DEFS.map((d) => d.id),
      ['overview', 'cfo', 'pm', 'pmo']
    );
    assert.deepEqual(
      LENS_DEFS.map((d) => d.title),
      ['Overview', 'CFO business case', 'PM backlog', 'PMO cutover']
    );

    const html = readFileSync(join(rootDir, 'index.html'), 'utf8');
    const appJs = readFileSync(join(rootDir, 'src', 'ui', 'app.js'), 'utf8');

    assert.match(html, /id="scenario-select"/);
    assert.match(html, /id="lens-tabs"/);
    assert.match(html, /id="decision-banner"/);
    assert.match(html, /id="view-root"/);

    for (const hook of [
      'slider-${spec.key}',
      'btn-apply-wave1-levers',
      'btn-reset-m6-levers',
      'data-dep-toggle',
      'btn-toggle-all-deps',
      'data-raid-filter',
      'data-raid-toggle',
      'btn-clear-cutover',
      'data-safety-toggle',
      'method-drawer',
      'btn-overview-cfo',
      'link-overview-pm',
      'data-goto-lens="pmo"'
    ]) {
      assert.ok(appJs.includes(hook), `Expected interactive hook ${hook} in src/ui/app.js`);
    }
  });

  it('computes Screen 1 Overview headline, standfirst, waterfall rows, and replay readout dynamically per preset', () => {
    const m6 = buildOverviewModel(evaluateDeskState(createInitialState('month6-actuals')));
    assert.match(m6.headlinePlain, /^Four operating drags erase -\$260k\/mo from the pilot plan$/);
    assert.match(m6.standfirstLead, /64% vs 74% plan/);
    assert.match(m6.standfirstLead, /59% specialty pull-through vs 68% plan/);
    assert.match(m6.standfirstLead, /51% value-based mix/);
    assert.match(m6.standfirstLead, /14\.5 min clinician review/);
    assert.match(m6.standfirstVerdict, /-\$1\.24M \(Redesign Workflow\)/);
    assert.equal(m6.replayAgreementPct, '98.7');
    assert.equal(m6.waterfallRows.length, 6);
    assert.equal(m6.waterfallRows[0].display, '+$318k/mo');
    assert.equal(m6.waterfallRows[5].display, '+$57k/mo');

    const w1 = buildOverviewModel(evaluateDeskState(createInitialState('wave1-remediated')));
    assert.match(w1.headlinePlain, /\+\$35k\/mo above the pilot plan/);
    assert.match(w1.standfirstLead, /75% vs 74% plan/);
    assert.match(w1.standfirstVerdict, /\+\$6\.37M \(Scale\)/);
    assert.equal(w1.waterfallRows[5].display, '+$352k/mo');

    const stress = buildOverviewModel(evaluateDeskState(createInitialState('adverse-stress')));
    assert.match(stress.headlinePlain, /-\$607k\/mo from the pilot plan/);
    assert.match(stress.standfirstLead, /46% vs 74% plan/);
    assert.match(stress.standfirstVerdict, /-\$10\.21M \(Retire\)/);
    assert.equal(stress.waterfallRows[5].display, '-$290k/mo');
  });

  it('emits zero semicolons and zero em dashes in Overview copy across all presets', () => {
    for (const presetId of ['month6-actuals', 'wave1-remediated', 'adverse-stress']) {
      const ov = buildOverviewModel(evaluateDeskState(createInitialState(presetId)));
      for (const text of [ov.headlinePlain, ov.standfirstLead, ov.standfirstVerdict, ov.paybackSummary]) {
        assert.equal(text.includes(';'), false, `Unexpected semicolon in ${text}`);
        assert.equal(/\u2014/.test(text), false, `Unexpected em dash in ${text}`);
      }
    }
  });

  it('prevents narrow waterfall SVG tick collisions under extreme 90/35/75/22 sliders and keeps a single continuous $0 baseline', () => {
    const extremeState = {
      ...createInitialState('month6-actuals'),
      levers: {
        clinicCompletionPct: 90,
        referralPullThroughPct: 35,
        reimbursementMixPct: 75,
        clinicianMinutesPerEncounter: 22
      }
    };
    const ov = buildOverviewModel(evaluateDeskState(extremeState));
    const svg = renderWaterfallSvg(ov.waterfallRows, true);

    const tickMatches = [...svg.matchAll(/<text x="([^"]+)"[^>]*class="wf-tick">([^<]+)<\/text>/g)];
    assert.ok(tickMatches.length >= 2, `Expected >=2 ticks, got ${tickMatches.length}`);

    const xs = tickMatches.map((m) => Number(m[1])).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i += 1) {
      const gap = xs[i] - xs[i - 1];
      assert.ok(gap >= 48, `Expected >=48px tick separation on narrow SVG, saw ${gap.toFixed(1)}px (${tickMatches.map((m) => `${m[2]}@${m[1]}`).join(', ')})`);
    }

    const zeroLines = [...svg.matchAll(/class="wf-zero"/g)];
    assert.equal(zeroLines.length, 1, 'Expected one continuous $0 vertical baseline line on mobile SVG');
  });
});
