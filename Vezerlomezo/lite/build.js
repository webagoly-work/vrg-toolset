#!/usr/bin/env node
// Builds Vezerlomezo/lite/vezerlo-lite.html: one self-contained page from src/page.html + src/lite.css + the Kokpit's
// catalog.js and engine.js (inlined unchanged) + src/lite.js. No server, no network beyond Google Fonts.
//   node Vezerlomezo/lite/build.js
'use strict';
const fs = require('fs'), path = require('path');
const HERE = __dirname, REPO = path.resolve(HERE, '..', '..');
const read = p => fs.readFileSync(p, 'utf8');
const src = { page: read(path.join(HERE, 'src', 'page.html')), css: read(path.join(HERE, 'src', 'lite.css')),
  catalog: read(path.join(REPO, 'PromptHarness', 'catalog.js')), engine: read(path.join(REPO, 'PromptHarness', 'engine.js')), lite: read(path.join(HERE, 'src', 'lite.js')) };
for (const [k, v] of Object.entries(src)) if (k !== 'page' && /<\/script|<!--/i.test(v)) throw new Error(k + ' contains </script or <!--: cannot be inlined');
const wrap = (name, code) => 'window.' + name + '=(function(){var module={exports:{}};\n' + code + '\n;return module.exports})();';
const scripts = [
  '<script data-lite>\n' + wrap('VMLCatalog', src.catalog) + '\n' + wrap('VMLEngine', src.engine) + '\n</script>',
  '<script data-lite>\n' + src.lite + '\n</script>',
].join('\n');
let out = src.page;
const put = (mark, text) => { if (!out.includes(mark)) throw new Error('missing ' + mark); out = out.split(mark).join(text); };
put('/*@@CSS@@*/', src.css);
put('<!--@@CONFIG@@-->', '<script type="application/json" id="lite-config" data-lite>null</script>');
put('<!--@@SCRIPTS@@-->', scripts);
const file = path.join(HERE, 'vezerlo-lite.html');
fs.writeFileSync(file, out);
console.log('wrote ' + path.relative(REPO, file) + ' (' + Math.round(out.length / 1024) + ' KB)');
