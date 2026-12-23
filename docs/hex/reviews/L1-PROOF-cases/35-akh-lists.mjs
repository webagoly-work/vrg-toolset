// R3, SPEC §3.3 / §3.4: the word lists printed in AkH 12, rule 14 a) to d) (read at szotar.net and helyesiras.mta.hu on 2026-12-22),
// each column in the book's own order. Does hu-akh-1 keep every column? Does hu-1 (which says it differs only at spaces and hyphens)?
//   node 35-akh-lists.mjs
import { text } from '../../../../Hex/ground/matter/core/index.mjs';

const columns = {
  '14 a) first letters': ['acél cukor csók gép hideg', 'kettő Nagy nyúl olasz öröm', 'remény sokáig szabad Tamás vásárol'],
  '14 a) small before capital': ['jácint Jácint opera Opera', 'szűcs Szűcs viola Viola'],
  '14 a) long letters apart': ['cudar cukor cuppant csalit csata Csepel', 'Zoltán zongora zúdul zsalu zseni Zsigmond'],
  '14 b) first letter that differs': ['lom lomb lombik Lontay lovagol', 'pirinkó pirinyó pirít pirkad Piroska', 'tükör Tünde tünemény tüntet tüzér'],
  '14 b) doubled letters': ['kas Kasmír Kassák kastély kasza kaszinó kassza kaszt', 'mennek mennének menü menza meny Menyhért mennybolt mennyi', 'nagy naggyá nagygyakorlat naggyal nagyít nagyobb nagyol nagyoll'],
  '14 c) long vowels inside': ['ír Irak iram', 'Irán írandó iránt', 'író iroda irónia'],
  '14 c) short before long': ['Eger egér egyfelé egyféle elöl elől', 'kerek kerék keres kérés koros kóros', 'szel szél szeles széles szüret szűret'],
  '14 d) word boundaries do not count': ['kis részben|kissé|Kiss Ernő|kis sorozat|kissorozat-gyártás|kis számban|kistányér|kis virág', 'márvány|márványkő|márvány sírkő|Márvány-tenger|márványtömb|Márvány Zsolt|másféle|másol', 'tiszafa|Tiszahát|Tisza Kálmán|Tisza menti|Tiszántúl|Tisza-part|tiszavirág|tiszt'],
};
for (const order of ['hu-akh-1', 'hu-1', 'hu-windows-1', 'hu-macos-1', 'hu-linux-1']) {
  const off = [];
  for (const [rule, cols] of Object.entries(columns)) for (const col of cols) {
    const book = col.includes('|') ? col.split('|') : col.split(' '), got = text.sort([...book].reverse(), order);
    if (got.join('|') !== book.join('|')) off.push(`${rule}: ${got.join(', ')}`);
  }
  console.log(`${order}: ${off.length ? off.length + ' columns not in the book\'s order' : 'every column in the book\'s order'}`);
  for (const o of off) console.log('    ' + o);
}
