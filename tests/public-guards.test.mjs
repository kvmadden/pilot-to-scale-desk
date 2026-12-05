// Enforces public portfolio privacy, punctuation, glyph, and outcome-claim rules across the entire repo,
// using SHA-256 token digests so zero literal company names appear anywhere in code or tests.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SCENARIO_PRESETS,
  createInitialState,
  evaluateDeskState
} from '../src/engine/index.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'coverage']);

const BANNED_ORG_SHA256 = new Set([
  'ca59bad8cead7a8424ad6823fe6aed5ba7af4a9fda854ea5aab75a41b5369465',
  '018a292f9eeae37aa7661d1a98a8e8a50844a348ce23f08dfba06b765adc745b',
  '20cd0cd5561b7df589741b649547fb853436f3b02e243e53eddca0eae5621336',
  '7757a11b1343674086b194c6550b932e99c992451d1133cc6a5632adc55a2538',
  '0ee133d6d4c1add5edc760c8f8df5b2863152e63f218c3cc3739f85d54aa97dd',
  'b24e895771c5742d4ca76764b6cd59a03bbe9aeb2456a6f546c94241117b47ac',
  'a7d324a4b53ea3878089c268660a04874f40e805f6f74b28bb448073625ea6f0',
  '5e9ceb28244d06451ffa713a7552d8d89519875f3db22c7626d04f5379c30710',
  '982dc8af9a41efad1c50f2a47e523532d24724c05aaf420f894a7bbaa09f2b25',
  'f19cb2e90d327cf8d54cf0307707324a23e0d80cf542483b9bbfda4c6e7f9a77',
  '9a64125c680868e44206962085b7b6e8bba845bc2cece6a7a05153ff611c3df0',
  '93babfec2f0c9778de88e6d0a303448a194353c425497bab45f7ba0a0dbe842d',
  '5ac20c74a37a4d77a0251f57b9ae9835d828ec70490d8b7fb4b3a99967c93497',
  '12c919fe3f601de70eba2dbd0cb0d9c56bb1999becf78155e4d30faad9da5dcb',
  '1a992b5c54b4271ecf7c169a1a3deb174a5095d9fcb1030a04d91689504281f4',
  '61ea0803f8853523b777d414ace3130cd4d3f92de2cd7ff8695c337d79c2eeee',
  '46a1e4e45a0ce8b02b55cdbca7bae74ddfc092ba3dcce1deef937be81cb824ab',
  '883e46dc0c0bef5f33718f9aadeffb3efb69bda5c0eab62c3a4c780222f7ed92'
]);

const LOCAL_PATHS = [
  new RegExp(['', 'Users', ''].join('/')),
  new RegExp(['', 'Volumes', ''].join('/')),
  new RegExp('Hub' + 'Data'),
  new RegExp(['', 'private', 'tmp'].join('/')),
  new RegExp('~' + '/dev'),
  new RegExp('MFW_' + 'UMBRELLA_ROOT'),
  new RegExp('OPERATOR_' + 'ECOSYSTEM_ROOT'),
  new RegExp('local' + 'host'),
  new RegExp('127\\.0\\.0\\.1')
];

const EM_DASH = /\u2014/;
const EMOJI = /\p{Extended_Pictographic}/u;
const OUTCOME_CLAIMS = [
  /desk (keeps|kept|saves|saved|raises|raised|lifts|lifted|reduces|reduced|cuts|cut)\s+\S*\s*\d/i,
  /achieved\s+\d+(\.\d+)?%\s+in\s+production/i
];

export function sha256Word(word) {
  return createHash('sha256').update(word.toLowerCase()).digest('hex');
}

export function findBannedOrgToken(text) {
  const clean = text.replace(/https?:\/\/[^\s'"`)<>]+/g, ' ');
  const tokens = clean.match(/[A-Za-z0-9]+/g) || [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (BANNED_ORG_SHA256.has(sha256Word(tokens[i]))) return tokens[i];
    if (i + 1 < tokens.length && BANNED_ORG_SHA256.has(sha256Word(tokens[i] + tokens[i + 1]))) {
      return `${tokens[i]} ${tokens[i + 1]}`;
    }
  }
  return null;
}

export function stripMarkdownCodeAndLinks(md) {
  return md
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '')
    .replace(/\$\$[\s\S]*?\$\$/g, '')
    .replace(/\$[^$\n]*\$/g, '')
    .replace(/https?:\/\/[^\s)]+/g, '');
}

function walkRepoFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walkRepoFiles(full, out);
    else if (/\.(md|html|css|js|mjs|json|svg|yml)$/.test(entry) && !entry.startsWith('package-lock')) {
      out.push(full);
    }
  }
  return out;
}

function collectStrings(value, bucket = []) {
  if (typeof value === 'string') bucket.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, bucket));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectStrings(v, bucket));
  return bucket;
}

describe('Public privacy, punctuation, glyph, CSS taste, and claim guards', () => {
  const allFiles = walkRepoFiles(rootDir);
  const nonTestFiles = allFiles.filter((f) => !f.includes('/tests/'));

  it('proves sweep coverage across all repository files', () => {
    assert.ok(allFiles.some((f) => f.endsWith('README.md')));
    assert.ok(allFiles.some((f) => f.endsWith('METHODOLOGY.md')));
    assert.ok(allFiles.some((f) => f.endsWith('index.html')));
    assert.ok(allFiles.some((f) => f.endsWith('styles.css')));
    assert.ok(allFiles.some((f) => f.endsWith('public-guards.test.mjs')));
    assert.ok(allFiles.length >= 16, `Expected >=16 checked files, saw ${allFiles.length}`);
  });

  it('proves positive mutation controls catch banned orgs, em dashes, semicolons, emoji, and local paths', () => {
    const sampleOrgA = String.fromCharCode(67, 86, 83);
    const sampleOrgB = String.fromCharCode(79, 112, 116, 117, 109);
    const sampleOrgC = String.fromCharCode(65, 101, 116, 110, 97);
    assert.equal(findBannedOrgToken(`Pilot at ${sampleOrgA} clinics`), sampleOrgA);
    assert.equal(findBannedOrgToken(`Routed via ${sampleOrgB} switch`), sampleOrgB);
    assert.equal(findBannedOrgToken(`Payer ${sampleOrgC} contract`), sampleOrgC);
    assert.ok(EM_DASH.test(`Gate ${String.fromCodePoint(0x2014)} hold`));
    assert.ok(EMOJI.test(`Scale ${String.fromCodePoint(0x1F680)}`));
    assert.ok(stripMarkdownCodeAndLinks('Hold capex; fix workflow').includes(';'));
    assert.ok(LOCAL_PATHS[0].test(['', 'Users', 'demo', 'desk'].join('/')));
    assert.ok(OUTCOME_CLAIMS[0].test('Desk saves $2M in clinics'));
  });

  it('contains zero real employer or payer names across every file including tests', () => {
    for (const file of allFiles) {
      const rel = file.slice(rootDir.length + 1);
      const raw = readFileSync(file, 'utf8');
      assert.equal(findBannedOrgToken(raw), null, `${rel} contains banned org token`);
    }
  });

  it('contains zero local paths, zero em dashes (U+2014), and zero emoji across every file', () => {
    for (const file of allFiles) {
      const rel = file.slice(rootDir.length + 1);
      const raw = readFileSync(file, 'utf8');
      for (const re of LOCAL_PATHS) {
        assert.equal(re.test(raw), false, `${rel} matched local path pattern ${re}`);
      }
      assert.equal(EM_DASH.test(raw), false, `${rel} contains an em dash (U+2014)`);
      assert.equal(EMOJI.test(raw), false, `${rel} contains a Unicode emoji`);
    }
  });

  it('contains zero semicolons in Markdown prose, HTML visible text, and CLI output', () => {
    for (const mdFile of nonTestFiles.filter((f) => f.endsWith('.md'))) {
      const rel = mdFile.slice(rootDir.length + 1);
      const prose = stripMarkdownCodeAndLinks(readFileSync(mdFile, 'utf8'));
      assert.equal(prose.includes(';'), false, `${rel} prose contains a semicolon`);
    }

    const htmlBody = readFileSync(join(rootDir, 'index.html'), 'utf8')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-zA-Z0-9#]+;/g, '');
    assert.equal(htmlBody.includes(';'), false, 'index.html visible copy contains a semicolon');
    assert.match(htmlBody, /Screens are demos with fictional data\./);

    const cliOut = execFileSync(process.execPath, [join(rootDir, 'bin', 'pilot-desk.mjs'), '--all'], {
      encoding: 'utf8'
    });
    assert.equal(cliOut.includes(';'), false, 'CLI --all output contains a semicolon');
  });

  it('contains zero semicolons and zero false production outcome claims across all emitted engine strings', () => {
    const emitted = [];
    for (const preset of SCENARIO_PRESETS) {
      const state = createInitialState(preset.id);
      collectStrings(evaluateDeskState(state), emitted);
    }
    assert.ok(emitted.length > 250, `Expected >250 emitted engine strings, saw ${emitted.length}`);
    for (const str of emitted) {
      assert.equal(str.includes(';'), false, `Engine string contains semicolon: ${str}`);
      assert.equal(EM_DASH.test(str), false, `Engine string contains em dash: ${str}`);
      for (const claimRe of OUTCOME_CLAIMS) {
        assert.equal(claimRe.test(str), false, `Engine string matched unverified outcome claim: ${str}`);
      }
    }
  });

  it('enforces CSS layout anti-truncation rules: zero text-overflow ellipsis and zero line-clamp', () => {
    const css = readFileSync(join(rootDir, 'styles.css'), 'utf8');
    assert.equal(/text-overflow\s*:\s*ellipsis/i.test(css), false, 'styles.css must never truncate with ellipsis');
    assert.equal(/line-clamp/i.test(css), false, 'styles.css must never truncate with line-clamp');
  });

  it('enforces zero keyboard shortcut hints in HTML or UI templates', () => {
    const html = readFileSync(join(rootDir, 'index.html'), 'utf8');
    const uiJs = readFileSync(join(rootDir, 'src', 'ui', 'app.js'), 'utf8');
    assert.equal(/<kbd\b/i.test(html + uiJs), false, 'No <kbd> shortcut hints permitted');
    assert.equal(/\u2318K|Cmd\+K|Ctrl\+K/i.test(html + uiJs), false, 'No shortcut chips permitted');
  });
});
