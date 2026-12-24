// text.js — the check result as plain text.
'use strict';
const WORD = { stop: 'STOP', warn: 'WARN', pass: 'ok', info: 'info' };
const VERDICT = { stop: 'STOP: do not power this board as drawn.', warn: 'No stops, but look at the warnings.', pass: 'The drawing passes these checks.' };

function report(r) {
  const l = [`${r.board}: ${VERDICT[r.verdict]}`, ''];
  for (const f of r.findings) l.push(`${WORD[f.level]}  ${f.rule}  ${f.msg}`, `      in ${f.states.length > 3 ? `${f.states.length} states, first: ${f.states[0]}` : f.states.join('; ')}${f.src ? `  [${f.src}]` : ''}`);
  if (r.findings.length) l.push('');
  l.push(`States checked: ${r.states.length}${r.partial ? ' (too many switches for every combination: all on, each one off, each supply alone)' : ''}.`);
  if (r.unchecked.length) l.push('', 'Could not check:', ...r.unchecked.map(u => `- ${u.where}, ${u.rule}: ${u.why}`));
  if (r.assumptions.length) l.push('', 'Assumed, not known:', ...r.assumptions.map(a => `- ${a.part}.${a.what} = ${a.value}: ${a.why}`));
  if (r.draftParts.length) l.push('', `Part data still draft (nobody has approved it): ${r.draftParts.join(', ')}.`);
  l.push('', 'Never covered here:', ...r.never.map(x => '- ' + x));
  return l.join('\n');
}
const stateTable = r => r.states.map(s => `${WORD[s.verdict].padEnd(5)} ${s.id}${s.findings.length ? '  (' + [...new Set(s.findings)].join(', ') + ')' : ''}`).join('\n');
module.exports = { report, stateTable };
