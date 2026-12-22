// R3, SPEC §3.4, hu-windows-1: the letters a Hungarian list really meets from its neighbours (Romanian, Slovak, Czech, Polish, Croatian,
// German, Turkish, Vietnamese, Latvian), against Windows itself. Needs Windows.
//   node 31-windows-letters.mjs
import { text } from '../../../../Hex/ground/matter/core/index.mjs';
import { askWindows } from './lib-windows.mjs';

const lists = {
  'a letter with two named marks (Vietnamese)': ['xay', 'xáy', 'xày', 'xây', 'xấy', 'xầy', 'xẫy', 'xăy', 'xắy', 'xằy', 'xẵy', 'xey', 'xêy', 'xếy', 'xềy', 'xễy', 'xoy', 'xôy', 'xốy', 'xồy', 'xỗy', 'xazy'],
  'o and u with two marks (Livonian, pinyin)': ['xoy', 'xöy', 'xőy', 'xõy', 'xṏy', 'xȫy', 'xȭy', 'xpy', 'xuy', 'xüy', 'xűy', 'xǘy', 'xǜy', 'xǚy', 'xṻy', 'xūy', 'xvy', 'xozy', 'xuzy'],
  'marks the table does not name': ['xsy', 'xşy', 'xșy', 'xšy', 'xśy', 'xty', 'xţy', 'xțy', 'xťy', 'xay', 'xāy', 'xãy', 'xạy', 'xảy', 'xåy', 'xąy', 'xoy', 'xơy', 'xōy', 'xõy', 'xey', 'xēy', 'xėy', 'xęy', 'xěy', 'xiy', 'xīy', 'xįy', 'xıy', 'xİy'],
  'Latin letters Unicode does not take apart': ['strasse', 'straße', 'strasz', 'strast', 'strazs', 'ae', 'æ', 'af', 'ad', 'oe', 'œ', 'of', 'od', 'i', 'ı', 'j', 'th', 'þ', 'ti', 'd', 'ð', 'đ', 'e', 'n', 'ŋ', 'o', 'zs', 'zz'],
  'real names': ['Timisoara', 'Timișoara', 'Timişoara', 'Timizoara', 'Târgu Mureș', 'Targu Mures', 'Tárgu', 'Łódź', 'Lodz', 'Lódz', 'Lőrinc', 'Çelik', 'Celik', 'Czelik', 'Csaba', 'Nguyễn', 'Nguyen', 'Nguyên', 'Nguyét', 'Škoda', 'Skoda', 'Szkoda', 'Sokol', 'Rīga', 'Riga', 'Ríga', 'Rigó'],
};
const all = Object.entries(lists).flatMap(([name, l]) => l.flatMap((a, i) => l.slice(i + 1).map(b => [name, a, b])));

// the same lists against ICU, for hu-macos-1 ("The order here is ICU 78's for Hungarian with numbers by value")
{
  const icu = new Intl.Collator('hu', { numeric: true });
  console.log(`ICU ${process.versions.icu} (Hungarian, numbers by value) against hu-macos-1`);
  for (const [name, l] of Object.entries(lists)) {
    const wrong = []; let seen = 0;
    for (const [n, a, b] of all) { if (n !== name) continue; const want = Math.sign(icu.compare(a, b)); if (!want) continue; seen++; if (text.compare(a, b, 'hu-macos-1') !== want) wrong.push(want < 0 ? `${a} < ${b}` : `${b} < ${a}`); }
    console.log(`  ${name}: ${wrong.length} of ${seen} pairs the other way` + (wrong.length ? '; ICU says: ' + wrong.slice(0, 8).join(',  ') : ''));
    if (wrong.length) { console.log('    ICU:        ' + [...l].sort(icu.compare).join(' ')); console.log('    hu-macos-1: ' + text.sort(l, 'hu-macos-1').join(' ')); }
  }
  console.log('');
}

const win = askWindows(all.map(([, a, b]) => [a, b]));
if (!win) { console.log('not Windows: nothing asked'); process.exit(0); }
console.log('Windows: ' + win.locale + '; asked CompareStringEx(hu-HU, digits as numbers, ignore case)');
for (const name of Object.keys(lists)) {
  const wrong = []; let seen = 0;
  all.forEach(([n, a, b], i) => { if (n !== name) return; const want = win.answers[i][0]; if (!want) return; seen++; if (text.compare(a, b, 'hu-windows-1') !== want) wrong.push(want < 0 ? `${a} < ${b}` : `${b} < ${a}`); });
  console.log(`\n${name}: ${wrong.length} of ${seen} pairs the other way`);
  if (wrong.length) console.log('  Windows says: ' + wrong.slice(0, 14).join(',  '));
  // the whole list as Windows sorts it and as hu-windows-1 sorts it
  const l = lists[name], index = new Map(); all.forEach(([n, a, b], i) => { if (n === name) index.set(a + '\u0000' + b, win.answers[i][0]); });
  const byWindows = [...l].sort((a, b) => (a === b ? 0 : index.has(a + '\u0000' + b) ? index.get(a + '\u0000' + b) : -index.get(b + '\u0000' + a)) || (a < b ? -1 : 1));
  console.log('  Windows:      ' + byWindows.join(' '));
  console.log('  hu-windows-1: ' + text.sort(l, 'hu-windows-1').join(' '));
}
