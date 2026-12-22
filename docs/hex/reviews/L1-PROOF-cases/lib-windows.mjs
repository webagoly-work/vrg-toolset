// Asks Windows itself (30-windows.ps1) about pairs of texts. → { locale, answers: [[CompareStringEx hu-HU, StrCmpLogicalW, CompareStringEx user locale], …] }
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function askWindows(pairs) {
  if (process.platform !== 'win32') return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-l1proof-')), from = path.join(dir, 'in'), to = path.join(dir, 'out');
  const hex = s => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('');
  try {
    fs.writeFileSync(from, pairs.map(([a, b]) => hex(a) + '\t' + hex(b)).join('\n'));
    execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', fileURLToPath(new URL('30-windows.ps1', import.meta.url)), from, to], { stdio: ['ignore', 'inherit', 'inherit'] });
    const lines = fs.readFileSync(to, 'utf8').trim().split('\n');
    return { locale: lines[0], answers: lines.slice(1).map(l => l.split('\t').map(Number)) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
