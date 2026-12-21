#!/usr/bin/env node
'use strict';

// Offline browser installation and session helpers. No inference requests.
// Run with: node test/e2e_offline.js

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const BIN = path.join(ROOT, 'scripts', 'web.cjs');

const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', cyan: '\x1b[36m',
};
const paint = (t, code) => process.stdout.isTTY ? `${code}${t}${C.reset}` : t;

let failures = 0;
function check(name, ok, details) {
  if (ok) {
    console.log(`  ${paint('✓', C.green)} ${name}`);
  } else {
    failures += 1;
    console.log(`  ${paint('✗', C.red)} ${name}`);
    if (details) console.log(`      ${paint(details, C.dim)}`);
  }
}

function freshDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`));
}

console.log(paint('SpudCode offline checks', C.bold));

console.log(paint('Case 1 — Verify offline browser assets', C.bold));
const pack = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'web-packs.cjs')], { encoding: 'utf-8' });
check('runtime packs match the manifest', pack.status === 0, pack.stderr);

console.log(paint('Case 2 — Browser launch configuration', C.bold));
const pkg = require('../package.json');
check('npm start serves the web app', pkg.scripts.start === 'node scripts/web.cjs');
check('no terminal executable installed', !pkg.bin);

// ─── 2. SkillManager wiring (closes #52, #53) ──────────────────────────────

console.log('\n' + paint('Case 3 — SkillManager auto-detects nested + CRLF', C.bold));
const { SkillManager } = require(path.join(ROOT, 'src', 'plugins', 'skills'));

const proj = freshDir('sc-e2e-skills');
fs.mkdirSync(path.join(proj, '.smallcode', 'skills'), { recursive: true });
fs.writeFileSync(
  path.join(proj, '.smallcode', 'skills', 'crlf.md'),
  '---\r\nname: crlf\r\ntrigger: manual\r\n---\r\nbody\r\n',
);
fs.mkdirSync(path.join(proj, '.agents', 'skills', 'jukefr-style'), { recursive: true });
fs.writeFileSync(path.join(proj, '.agents', 'skills', 'jukefr-style', 'SKILL.md'),
                 '# itsy-style nested skill body');
fs.mkdirSync(path.join(proj, '.claude', 'skills', 'claude-style'), { recursive: true });
fs.writeFileSync(path.join(proj, '.claude', 'skills', 'claude-style', 'SKILL.md'),
                 '# claude-style nested skill body');

const sm = new SkillManager(proj);
check('CRLF skill loads (issue #52)', !!sm.get('crlf'));
check('.agents/skills nested skill loads (issue #53)', !!sm.get('jukefr-style'));
check('.claude/skills nested skill loads (issue #53)', !!sm.get('claude-style'));

// ─── 3. read_guard wiring ──────────────────────────────────────────────────

console.log('\n' + paint('Case 4 — read_guard trims large reads with redirect', C.bold));
const { applyReadGuard } = require(path.join(ROOT, 'src', 'session', 'read_guard'));

const big = Array.from({ length: 1500 }, (_, i) => `line-${i + 1}-${'x'.repeat(40)}`).join('\n');
const guard = applyReadGuard({
  toolName: 'read_file',
  content: big,
  history: [{ role: 'user', content: 'x'.repeat(80000) }],
  config: { context: { detected_window: 32768, max_budget_pct: 70 } },
  fixedCap: 8000,
  headLines: 30,
});
check('trim activated on large file under context pressure', guard.trimmed);
check('reason recorded as context-pressure or fixed-cap-with-hint',
      guard.reason === 'context-pressure' || guard.reason === 'fixed-cap-with-hint');
check('output contains a redirect directive (grep / range / re-read)',
      /grep|range|re-read|read.*range/i.test(guard.content),
      `content head: ${guard.content.slice(0, 200)}`);

// ─── 4. quality_monitor wiring ─────────────────────────────────────────────

console.log('\n' + paint('Case 5 — quality_monitor catches structural failures', C.bold));
const { QualityMonitor } = require(path.join(ROOT, 'src', 'governor', 'quality_monitor'));

const qm = new QualityMonitor();
const empty = qm.inspect({ message: { content: '', tool_calls: [] }, knownTools: ['read_file'] });
check('empty turn fires empty_response', empty && empty.kind === 'empty_response');

qm.reset();
const halluc = qm.inspect({
  message: { content: '', tool_calls: [{ function: { name: 'no_such_tool', arguments: '{}' } }] },
  knownTools: ['read_file', 'patch'],
});
check('hallucinated tool fires hallucinated_tool', halluc && halluc.kind === 'hallucinated_tool');
check('hallucinated correction lists closest matches',
      halluc && /read_file|patch/.test(halluc.injection));

qm.reset();
qm.inspect({
  message: { content: '', tool_calls: [{ function: { name: 'read_file', arguments: '{"path":"a"}' } }] },
  knownTools: ['read_file'],
});
const repeat = qm.inspect({
  message: { content: '', tool_calls: [{ function: { name: 'read_file', arguments: '{"path":"a"}' } }] },
  knownTools: ['read_file'],
});
check('cross-turn repeat fires repeat_call', repeat && repeat.kind === 'repeat_call');

// ─── 5. scripts/web.cjs still parses after wiring edits ───────────────────

console.log('\n' + paint('Case 6 — scripts/web.cjs parses without errors', C.bold));
const parse = spawnSync(process.execPath, ['--check', BIN], { encoding: 'utf-8' });
check('node --check exits 0', parse.status === 0,
      `stderr: ${parse.stderr.slice(0, 400)}`);

console.log('');
if (failures === 0) {
  console.log(paint('All offline E2E checks passed.', C.green + C.bold));
  process.exit(0);
} else {
  console.log(paint(`${failures} offline E2E check(s) failed.`, C.red + C.bold));
  process.exit(1);
}
