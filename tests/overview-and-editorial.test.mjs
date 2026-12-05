// Tests Executive Capital & Scale-Gate Ledger UI invariants,
// warm-white #fbfbfa palette, Fraunces + Plus Jakarta Sans + IBM Plex Mono typography,
// 4 clean top sections, zero fictional health-system names, and preserved workbench controls.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInitialState, evaluateDeskState } from '../src/engine/index.js';
import { LENS_DEFS, WORKBENCH_TABS, buildPitchSummary } from '../src/ui/app.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'coverage']);

function walkSourceAndDocFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry) || entry === 'tests') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walkSourceAndDocFiles(full, out);
    else if (/\.(md|html|css|js|mjs|json)$/.test(entry)) out.push(full);
  }
  return out;
}

describe('Executive Scale-Gate Ledger UI and clarity invariants', () => {
  it('enforces warm-white #fbfbfa ledger palette, Fraunces + Plus Jakarta Sans + IBM Plex Mono stack, and native cursor', () => {
    const html = readFileSync(join(rootDir, 'index.html'), 'utf8');
    const css = readFileSync(join(rootDir, 'styles.css'), 'utf8');

    assert.match(html, /<meta\s+name="theme-color"\s+content="#fbfbfa"\s*>/i);
    assert.match(html, /<link\s+rel="canonical"\s+href="https:\/\/kvmadden\.com\/scale\/"\s*>/i);
    assert.match(html, /location\.hostname\.endsWith\('github\.io'\)/);
    assert.match(html, /location\.replace\('https:\/\/kvmadden\.com\/scale\/'/);
    assert.match(html, /Fraunces/);
    assert.match(html, /Plus\+Jakarta\+Sans/);
    assert.match(html, /IBM\+Plex\+Mono/);
    assert.match(html, /Independent portfolio work by Kevin Madden/);
    assert.match(html, /Screens are demos with fictional data\./);

    assert.equal(/@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/i.test(css), false);
    assert.match(css, /--bg:\s*#fbfbfa/i);
    assert.match(css, /--surface:\s*#ffffff/i);
    assert.match(css, /--rule:\s*#e5e7eb/i);
    assert.match(css, /--ink:\s*#111827/i);
    assert.match(css, /--accent:\s*#1e40af/i);
    assert.match(css, /--ok-ink:\s*#15803d/i);
    assert.match(css, /--warn-ink:\s*#b45309/i);
    assert.match(css, /--err-ink:\s*#b91c1c/i);
    assert.match(css, /cursor:\s*default/);
    assert.match(css, /\.pill\s*\{[^}]*padding:\s*5px\s+12px/s);
  });

  it('defines the 4 clean primary executive sections and preserves all simulator and workbench hooks', () => {
    assert.deepEqual(
      LENS_DEFS.map((d) => d.id),
      ['pitch', 'evidence', 'data-ask', 'workbench']
    );
    assert.deepEqual(
      LENS_DEFS.map((d) => d.title),
      [
        '1 · Pitch & Scale Gate',
        '2 · Published Evidence',
        '3 · Week-1 Data Ask',
        '4 · PM & Cutover Workbench'
      ]
    );
    assert.deepEqual(
      WORKBENCH_TABS.map((t) => t.id),
      ['pm', 'pmo', 'cfo']
    );

    const appJs = readFileSync(join(rootDir, 'src', 'ui', 'app.js'), 'utf8');
    for (const hook of [
      'data-scale-path',
      'data-scale-slider',
      'scale-bridge-list',
      'data-wb-tab',
      'scenario-select',
      'data-dep-toggle',
      'btn-toggle-all-deps',
      'data-raid-filter',
      'data-raid-toggle',
      'btn-clear-cutover',
      'data-safety-toggle',
      'slider-${spec.key}',
      'btn-apply-wave1-levers',
      'btn-reset-m6-levers',
      'method-drawer'
    ]) {
      assert.ok(appJs.includes(hook), `Expected interactive hook ${hook} in src/ui/app.js`);
    }
  });

  it('removes fictional health-system name completely across all source, HTML, CSS, CLI, and docs files', () => {
    const bannedFiction = new RegExp('Harbor' + 'line', 'i');
    const files = walkSourceAndDocFiles(rootDir);
    assert.ok(files.length >= 10);
    for (const file of files) {
      const rel = file.slice(rootDir.length + 1);
      const text = readFileSync(file, 'utf8');
      assert.equal(bannedFiction.test(text), false, `Found retired fictional name in ${rel}`);
    }
  });

  it('computes dynamic Pitch & Scale Gate summaries across HOLD, GO, and STOP presets with zero semicolons or em dashes', () => {
    const hold = buildPitchSummary(evaluateDeskState(createInitialState('month6-actuals')));
    assert.equal(hold.verdict, 'HOLD');
    assert.match(hold.badgeLabel, /HOLD/);

    const go = buildPitchSummary(evaluateDeskState(createInitialState('wave1-remediated')));
    assert.equal(go.verdict, 'GO');
    assert.match(go.badgeLabel, /GO/);

    const stop = buildPitchSummary(evaluateDeskState(createInitialState('adverse-stress')));
    assert.equal(stop.verdict, 'STOP');
    assert.match(stop.badgeLabel, /STOP/);

    for (const item of [hold, go, stop]) {
      for (const str of Object.values(item)) {
        assert.equal(String(str).includes(';'), false);
        assert.equal(/\u2014/.test(String(str)), false);
      }
    }
  });
});
