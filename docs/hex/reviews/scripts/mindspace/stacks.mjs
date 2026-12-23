// stacks.mjs: invented Hex Stack files for the review. Every word is made up (Hex/desktop/test/made-up-stack.mjs), plus a few odd ones of my own.
import fs from 'node:fs';
import path from 'node:path';
import { madeUpStack } from '../../../../../Hex/desktop/test/made-up-stack.mjs';

export { madeUpStack };
export const SCRATCH = process.env.REVIEW_SCRATCH || path.join(process.env.TEMP, 'hex-review-mindspace');
export function writeStack(folder, graph) {
  const dir = path.join(folder, 'out');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'stack.json'), typeof graph === 'string' ? graph : JSON.stringify(graph));
  return folder;
}
const today = () => new Date().toISOString().slice(0, 10);
// a small graph built "now", so the page does not call it old
export const small = (more = {}) => madeUpStack({ scale: .12, builtAt: new Date().toISOString(), last: today(), ...more });

// odd input: long names, accents, signs that a page could take for its own, one wrong date
export function odd() {
  const g = small();
  const S = g.nodes.filter(n => n.id.startsWith('S:k')), L = g.nodes.filter(n => n.kind === 'line'), I = g.nodes.filter(n => n.id.startsWith('I:'));
  S[0].title = 'Árvíztűrő tükörfúrógép: ' + 'nagyon hosszú kérés szóköz nélkül is '.repeat(12);
  S[0].brief = ('Ez egy hosszú leírás, amelynek a vége a lényeg. '.repeat(14) + 'A LÉNYEG A VÉGÉN VAN.');
  S[1].title = 'SzóközNélküliNagyonHosszúCímAmiNemTörikSehol'.repeat(8);
  S[2].title = '<img src=x onerror=alert(1)> <b>félkövér?</b> &amp; "idézet" \'aposztróf\'';
  S[3].title = '';                                                     // no title at all
  S[4].title = 'Sor\ntörés\ta címben és 😀 jel, meg jobbról balra: שלום';
  S[5].title = 'ŐŰőű ÁRVÍZTŰRŐ ékezetek';
  L[0].title = 'Vonal: ' + 'ékezetes hosszú vonalnév '.repeat(9);
  I[0].title = 'ötlet   sok    szóközzel   ';
  return g;
}
