#!/usr/bin/env node
// Nooro: the Akashic Records builder.
//
// Packs the record of Nooro's making into the page itself (nooro/index.html), between the akashic markers:
// every text file under nooro/ (ideas, plans, code, data, this builder too), the related research notes listed in
// EXTRA, and the git history of those paths (date, subject, message, files with lines added and removed).
// The page's own code is not copied: the overlay reads it live from the page.
//
//   node nooro/records/build.js           rebuild the records block
//   node nooro/records/build.js --check   exit 1 if a recorded file differs from the disk (no write)
//
// Format: { "format": "nooro-records", "version": 1, built, files: [{ path, kind, lines, bytes, text }],
// history: [{ h, date, subject, body, files: [[path, added, removed]] }] }. The page refuses any other format.
// Plain Node, no dependencies. If git is not available, the history already in the page is kept.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const PAGE = path.join(REPO, 'nooro', 'index.html');
const ROOT = 'nooro';
const EXTRA = ['docs/research/2026-12-09_cellular-automata.md'];
const TEXT = /\.(md|js|mjs|py|json|txt|html|css|glsl|ini|cfg|usf|ush|cpp|h|cs|bat|cmd|ps1)$|(^|\/)\.gitignore$/i;
const SKIP = new Set(['nooro/index.html']);
const BEGIN = '<!-- akashic:begin (written by nooro/records/build.js; do not edit by hand) -->';
const END = '<!-- akashic:end -->';
const TRAILER = /^(Co-Authored-By|Claude-Session|Signed-off-by):/i;

const rel = p => path.relative(REPO, p).split(path.sep).join('/');
const kindOf = p => /\.md$/i.test(p) ? 'writing' : /\.json$/i.test(p) ? 'data' : 'code';

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, e.name), r = rel(full);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '.git') walk(full, out); }
    else if (TEXT.test(r) && !SKIP.has(r)) out.push(r);
  }
  return out;
}

function readFile(r) {
  const text = fs.readFileSync(path.join(REPO, r), 'utf8').replace(/\r\n/g, '\n');
  return { path: r, kind: kindOf(r), lines: text.split('\n').length, bytes: Buffer.byteLength(text), text };
}

function git(args) { return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 64 << 20 }); }

function history(paths) {
  const raw = git(['log', '--date=short', '--numstat', '--format=%x1e%H%x1f%ad%x1f%s%x1f%b%x1f', '--', ...paths]);
  const out = [];
  for (const rec of raw.split('\x1e').slice(1)) {
    const [h, date, subject, body, rest] = rec.split('\x1f');
    const files = (rest || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [a, d, ...p] = l.split('\t');
      return [p.join('\t'), a === '-' ? null : +a, d === '-' ? null : +d];
    });
    const msg = (body || '').split('\n').filter(l => !TRAILER.test(l.trim())).join('\n').trim();
    out.push({ h: h.slice(0, 12), date, subject, body: msg, files });
  }
  return out;
}

function current(html) {
  const a = html.indexOf(BEGIN), b = html.indexOf(END);
  if (a < 0 || b < a) return null;
  const m = html.slice(a, b).match(/<script type="application\/json" id="akashic">([\s\S]*?)<\/script>/);
  try { return m ? JSON.parse(m[1]) : null; } catch (e) { return null; }
}

const html = fs.readFileSync(PAGE, 'utf8');
if (html.indexOf(BEGIN) < 0 || html.indexOf(END) < 0) { console.error('nooro/index.html has no akashic markers'); process.exit(2); }
const files = [...walk(path.join(REPO, ROOT), []), ...EXTRA.filter(p => fs.existsSync(path.join(REPO, p)))].map(readFile);
const prev = current(html);

if (process.argv.includes('--check')) {
  const old = new Map(((prev && prev.files) || []).map(f => [f.path, f.text]));
  const stale = files.filter(f => old.get(f.path) !== f.text).map(f => f.path);
  for (const p of old.keys()) if (!files.some(f => f.path === p)) stale.push(p + ' (gone)');
  if (stale.length) { console.log('records out of date:\n  ' + stale.join('\n  ') + '\nrun: node nooro/records/build.js'); process.exit(1); }
  console.log('records current: ' + files.length + ' files'); process.exit(0);
}

let hist, built;
try {
  hist = history([ROOT, ...EXTRA]);
  const [h, d] = git(['log', '-1', '--date=short', '--format=%H%x1f%ad']).trim().split('\x1f');
  built = { commit: h.slice(0, 12), date: d };
} catch (e) {
  console.warn('git not available: keeping the recorded history');
  hist = (prev && prev.history) || []; built = (prev && prev.built) || null;
}

const rec = { format: 'nooro-records', version: 1, built, files, history: hist };
const json = JSON.stringify(rec).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16));
const block = BEGIN + '\n<script type="application/json" id="akashic">' + json + '</script>\n' + END;
const out = html.slice(0, html.indexOf(BEGIN)) + block + html.slice(html.indexOf(END) + END.length);
fs.writeFileSync(PAGE, out);
const kb = n => (n / 1024).toFixed(0) + ' KB';
console.log('records: ' + files.length + ' files (' + kb(files.reduce((s, f) => s + f.bytes, 0)) + '), ' + hist.length +
  ' commits; page ' + kb(Buffer.byteLength(out)));
