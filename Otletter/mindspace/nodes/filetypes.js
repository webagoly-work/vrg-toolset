// MindSpace · file types → node designs (DESIGN.md §14-§15). Pure data and one function, no DOM.
// A file name becomes a category; a category names its body (nodes/bodies-filetype.js) and its palette pairs, drawn in
// the Original's language: [bright, deep], like the source page's PAL. Browser: window.MindSpaceFiletypes; Node: require().
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MindSpaceFiletypes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const FORMAT = { format: 'mindspace-filetypes', version: 1 };

  // id, Hungarian / English label, body, palette pairs, motion (the source's four), energy, extensions
  const CATEGORIES = [
    ['text', 'szöveg', 'text', 'ft-tekercs', [['#ece9ff', '#8f7bff'], ['#cad7ff', '#5b3cff']], 'lebeg', .45,
      'txt text md markdown mdx rst adoc asciidoc org log nfo rtf tex latex ltx bib cls sty wiki textile man readme me 1st'],
    ['document', 'dokumentum', 'document', 'ft-kodex', [['#b9a8ff', '#5b3cff'], ['#cad7ff', '#7b2cff']], 'lebeg', .5,
      'doc docx docm dot dotx dotm odt ott fodt pages wpd wps abw pdf xps oxps djvu djv epub mobi azw azw3 kf8 fb2 lit cbz cbr cb7 ibooks hwp'],
    ['spreadsheet', 'táblázat', 'spreadsheet', 'ft-racs', [['#9dff7a', '#11b08a'], ['#7cf5d4', '#11b08a']], 'forog', .55,
      'xls xlsx xlsm xlsb xlt xltx xltm ods ots fods numbers csv tsv tab dif slk gsheet et'],
    ['presentation', 'bemutató', 'presentation', 'ft-lapsor', [['#ffb86b', '#ff4f7b'], ['#ffe36b', '#ff7a2c']], 'kering', .55,
      'ppt pptx pptm pps ppsx ppsm pot potx potm odp otp fodp keynote gslides sldx'],
    ['image', 'kép', 'image', 'ft-prizma', [['#6be4ff', '#a46bff'], ['#7cf5d4', '#3b8cff']], 'lebeg', .6,
      'png jpg jpeg jpe jfif pjpeg gif webp bmp dib tif tiff ico cur heic heif avif jxl tga dds exr hdr pbm pgm ppm pnm pam qoi apng pcx icns wbmp jp2 j2k jpx'],
    ['raw', 'nyers fotó', 'raw photo', 'ft-lencse', [['#ffe7c4', '#ff7a2c'], ['#ffd2a1', '#ff4f7b']], 'forog', .5,
      'raw cr2 cr3 crw nef nrw arw srf sr2 dng orf rw2 raf pef srw x3f 3fr erf kdc mrw mos iiq rwl'],
    ['vector', 'vektorgrafika', 'vector', 'ft-gorbe', [['#ff7ae0', '#7b2cff'], ['#ffb86b', '#a46bff']], 'lebeg', .55,
      'svg svgz ai eps ps cdr emf wmf emz wmz odg otg cgm vsd vsdx vss vst'],
    ['design', 'tervezőfájl', 'design file', 'ft-retegek', [['#7cf5d4', '#7b2cff'], ['#ff7ae0', '#3b8cff']], 'lebeg', .55,
      'psd psb xcf kra ora fig sketch xd afdesign afphoto afpub procreate clip sai indd idml indt pdn'],
    ['audio', 'hang', 'audio', 'ft-rezges', [['#7cf5d4', '#3b8cff'], ['#6be4ff', '#5b3cff']], 'pulzal', .65,
      'mp3 wav wave flac ogg oga opus m4a m4b aac wma aiff aif aifc alac ape wv amr awb au snd caf mka dsf dff ra 3ga voc mpc'],
    ['score', 'kotta', 'score', 'ft-kotta', [['#9bb0ff', '#3b8cff'], ['#b9a8ff', '#5b3cff']], 'lebeg', .5,
      'mid midi kar rmi mscz mscx musicxml mxl gp gp3 gp4 gp5 sib ly mus nwc'],
    ['video', 'videó', 'video', 'ft-filmszalag', [['#ff7ab6', '#7b2cff'], ['#ff7ae0', '#ff4f7b']], 'kering', .6,
      'mp4 m4v mov qt mkv avi webm wmv flv f4v mpg mpeg mpe m2v mts m2ts 3gp 3g2 ogv vob mxf rm rmvb divx asf srt vtt ass ssa sub sbv dvr-ms'],
    ['code', 'forráskód', 'source code', 'ft-zarojel', [['#7cf5d4', '#11b08a'], ['#6be4ff', '#5b3cff']], 'forog', .6,
      'js mjs cjs jsx ts cts tsx py pyw pyi pyx c h cpp cc cxx c++ hpp hh hxx inl cs csx java kt kts scala sc groovy gvy go rs swift ' +
      'm rb php phtml pl pm t lua r jl dart ex exs erl hrl hs lhs clj cljs cljc edn fs fsx fsi ml mli nim zig v sv svh vhdl ' +
      'asm s nasm f f90 f95 f03 for pas pp dpr d cr elm purs vala hx coffee sol move cairo wat ino pde gd glsl hlsl frag vert geom ' +
      'comp shader cu cuh metal diff patch proto graphql gql prisma tf tfvars hcl nix cmake gradle sbt bzl bazel mk ebnf g4 y l'],
    ['script', 'szkript', 'script', 'ft-csova', [['#9dff7a', '#3b8cff'], ['#ffe36b', '#11b08a']], 'kering', .7,
      'sh bash zsh fish ksh csh tcsh bat cmd ps1 psm1 psd1 vbs vba wsf wsh ahk applescript scpt command tcl awk sed nu'],
    ['markup', 'jelölőnyelv, web', 'markup / web', 'ft-halo', [['#ffb86b', '#a46bff'], ['#6be4ff', '#5b3cff']], 'lebeg', .55,
      'html htm xhtml shtml xht mht mhtml xml xsl xslt xsd dtd rng css scss sass less styl pcss vue svelte astro hbs handlebars ' +
      'mustache ejs pug jade jinja j2 twig liquid njk erb jsp asp aspx cshtml razor rss atom wsdl xaml axaml qml'],
    ['data', 'adat, beállítás', 'data / config', 'ft-kockafurt', [['#ffe36b', '#11b08a'], ['#ffd27a', '#3b8cff']], 'forog', .5,
      'json jsonc json5 jsonl ndjson yaml yml toml ini cfg conf config properties prop env editorconfig gitignore gitattributes ' +
      'gitmodules npmrc nvmrc yarnrc lock reg plist xcconfig manifest webmanifest har lst opts rc dockerignore prettierrc eslintrc babelrc'],
    ['database', 'adatbázis', 'database', 'ft-henger', [['#6be4ff', '#3b8cff'], ['#7cf5d4', '#5b3cff']], 'pulzal', .5,
      'db sqlite sqlite3 db3 s3db sql mdb accdb dbf frm ibd myd myi parquet avro orc feather arrow rdb dump realm ldb mdf ndf sdf odb'],
    ['archive', 'archívum', 'archive', 'ft-gubo', [['#ffd27a', '#ff7a2c'], ['#ffe36b', '#ff4f7b']], 'pulzal', .45,
      'zip zipx rar 7z tar gz tgz bz2 tbz tbz2 xz txz lz lzma lz4 zst tzst cab arj z ace cpio shar sit sitx pak lha lzh br'],
    ['executable', 'futtatható, csomag', 'executable / package', 'ft-reaktor', [['#ff7aa2', '#ff4f7b'], ['#ffb86b', '#ff4f7b']], 'pulzal', .75,
      'exe msi msix msixbundle appx appxbundle dll so dylib bin app apk aab xapk ipa deb rpm pkg snap flatpak appimage jar war ear ' +
      'com scr sys drv ko elf out o lib a wasm class pyc pyo dex xpi crx vsix nupkg whl gem egg run'],
    ['disk', 'lemezkép', 'disk image', 'ft-lemez', [['#cad7ff', '#a46bff'], ['#e8f0ff', '#5b3cff']], 'forog', .5,
      'iso img dmg vhd vhdx vmdk vdi qcow qcow2 toast cue nrg mds udf wim esd hdd ova ovf ccd'],
    ['font', 'betűkészlet', 'font', 'ft-glifa', [['#fff4ea', '#b9a8ff'], ['#ffe7c4', '#8f7bff']], 'lebeg', .4,
      'ttf otf woff woff2 eot fon fnt pfb pfm ttc otc bdf pcf'],
    ['model3d', '3D modell', '3D model', 'ft-drotvaz', [['#6be4ff', '#11b08a'], ['#7cf5d4', '#3b8cff']], 'forog', .55,
      'obj stl fbx glb gltf blend blend1 3ds max ma mb c4d dae ply usd usda usdc usdz x3d wrl vrml lwo lws 3mf amf abc skp ztl zpr off vox mtl'],
    ['cad', 'műszaki rajz, CAD', 'CAD / engineering', 'ft-tervrajz', [['#9bb0ff', '#5b3cff'], ['#6be4ff', '#3b8cff']], 'lebeg', .45,
      'dwg dxf dwf dwt step stp iges igs sldprt sldasm slddrw ipt iam idw catpart catproduct prt f3d f3z fcstd scad brd sch ' +
      'kicad_pcb kicad_sch kicad_pro gbr gtl gbl gko drl gcode ngc tap 3dm'],
    ['gis', 'térkép, helyadat', 'map / geodata', 'ft-foldgomb', [['#9dff7a', '#3b8cff'], ['#7cf5d4', '#11b08a']], 'kering', .5,
      'geojson topojson kml kmz gpx shp shx prj cpg gpkg mbtiles pmtiles osm pbf gdb qgs qgz tcx fit igc'],
    ['message', 'üzenet, névjegy', 'message / contact', 'ft-level', [['#ffe7c4', '#ff4f7b'], ['#ffd2a1', '#a46bff']], 'lebeg', .5,
      'eml emlx msg mbox oft pst ost vcf vcard ldif'],
    ['calendar', 'naptár', 'calendar', 'ft-napora', [['#ffe36b', '#5b3cff'], ['#ffd27a', '#7b2cff']], 'forog', .45,
      'ics ical ifb vcs'],
    ['science', 'tudományos adat', 'scientific data', 'ft-pontfelho', [['#b9a8ff', '#11b08a'], ['#6be4ff', '#7b2cff']], 'forog', .55,
      'ipynb rmd qmd mat nc nc4 hdf h4 h5 hdf5 fits fts sav dta sas7bdat por rds rdata npy npz pkl pickle mtx mol mol2 pdb cif ' +
      'xyz fasta fa fna faa fastq fq bam sam cram gb gbk sbml'],
    ['security', 'kulcs, tanúsítvány', 'key / certificate', 'ft-pecset', [['#ffd27a', '#a46bff'], ['#ffe36b', '#7b2cff']], 'pulzal', .5,
      'pem crt cer der key pub csr p12 pfx jks keystore gpg pgp asc sig p7b p7c p7s kdbx kdb ovpn age minisig ppk'],
    ['link', 'hivatkozás', 'link / shortcut', 'ft-kapu', [['#7cf5d4', '#a46bff'], ['#6be4ff', '#7b2cff']], 'kering', .55,
      'url lnk webloc website torrent alias desktop'],
    ['diagram', 'diagram, gondolattérkép', 'diagram / mind map', 'ft-csillagkep', [['#f8f7ff', '#8f7bff'], ['#b9a8ff', '#3b8cff']], 'lebeg', .5,
      'drawio dio mmd mermaid puml plantuml iuml xmind mm mmap opml excalidraw canvas tldr graphml gv bpmn uml mdj vpd'],
    ['temp', 'ideiglenes', 'temporary', 'ft-kod', [['#a39fc4', '#55526a']], 'lebeg', .3,
      'bak tmp temp old orig swp swo crdownload part partial download cache'],
    ['unknown', 'ismeretlen', 'unknown', 'ft-kod', [['#a39fc4', '#5b3cff']], 'lebeg', .35, ''],
    ['folder', 'mappa', 'folder', 'ft-halmaz', [['#b9a8ff', '#3b8cff']], 'kering', .5, ''],
  ].map(([id, hu, en, body, pal, mozgas, energia, ext]) => ({ id, hu, en, body, pal, mozgas, energia, ext: ext ? ext.split(/\s+/) : [] }));

  // a few names everybody knows by colour get their own pair (still [bright, deep], still in the source's range)
  const PALETTE_OF = {
    pdf: ['#ff9a8a', '#ff4f7b'], docx: ['#9bb0ff', '#3b8cff'], doc: ['#9bb0ff', '#3b8cff'], epub: ['#ffe36b', '#ff7a2c'],
    js: ['#ffe36b', '#ff7a2c'], mjs: ['#ffe36b', '#ff7a2c'], ts: ['#6be4ff', '#3b8cff'], tsx: ['#6be4ff', '#3b8cff'],
    py: ['#ffe36b', '#3b8cff'], rs: ['#ffb86b', '#ff4f7b'], go: ['#6be4ff', '#11b08a'], html: ['#ffb86b', '#ff4f7b'],
    css: ['#6be4ff', '#5b3cff'], svg: ['#ffb86b', '#ff7a2c'], md: ['#f8f7ff', '#8f7bff'], json: ['#ffe36b', '#ff7a2c'],
  };

  // whole names (no extension, or one that says less than the name)
  const NAMES = {
    makefile: 'code', gnumakefile: 'code', dockerfile: 'code', containerfile: 'code', jenkinsfile: 'code', procfile: 'data',
    gemfile: 'code', rakefile: 'code', vagrantfile: 'code', brewfile: 'code', justfile: 'code', 'cmakelists.txt': 'code',
    license: 'text', licence: 'text', readme: 'text', changelog: 'text', authors: 'text', notice: 'text', copying: 'text',
    '.env': 'data', '.bashrc': 'script', '.zshrc': 'script', '.profile': 'script',
  };
  const DOUBLE = { 'tar.gz': 'archive', 'tar.bz2': 'archive', 'tar.xz': 'archive', 'tar.zst': 'archive', 'tar.lz': 'archive', 'tar.lzma': 'archive', 'd.ts': 'code', 'user.js': 'code', 'min.js': 'code', 'min.css': 'markup' };

  const BY_ID = new Map(CATEGORIES.map(c => [c.id, c]));
  const BY_EXT = new Map(), twice = [];
  for (const c of CATEGORIES) for (const e of c.ext) {
    if (BY_EXT.has(e)) twice.push(`.${e} (${BY_EXT.get(e).id}, ${c.id})`); else BY_EXT.set(e, c);
  }
  if (twice.length) throw new Error('filetypes: one extension, one category: ' + twice.join(', '));

  function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }

  // name: 'report.PDF', 'C:\\x\\notes.md', 'photos/' (a trailing slash = folder); opts.folder forces a folder
  function classify(name, opts = {}) {
    const raw = String(name || '');
    const isFolder = !!opts.folder || /[\\/]$/.test(raw);
    const base = raw.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || raw;
    const low = base.toLowerCase();
    let cat = null, ext = '';
    if (isFolder) cat = BY_ID.get('folder');
    if (!cat) { for (const d of Object.keys(DOUBLE)) if (low.endsWith('.' + d) && low.length > d.length + 1) { cat = BY_ID.get(DOUBLE[d]); ext = d; break; } }
    if (!cat && NAMES[low]) { cat = BY_ID.get(NAMES[low]); ext = ''; }
    if (!cat) {
      const dot = low.lastIndexOf('.');
      ext = dot >= 0 ? low.slice(dot + 1) : '';
      if (dot === 0 && !BY_EXT.has(ext)) ext = '';          // '.something' with no known meaning
      cat = (ext && BY_EXT.get(ext)) || (dot === 0 ? BY_ID.get('data') : null);
    }
    const known = !!cat && cat.id !== 'unknown';
    if (!cat) cat = BY_ID.get('unknown');
    const pal = PALETTE_OF[ext] || cat.pal[hash(ext || cat.id) % cat.pal.length];
    return { name: base, ext, category: cat.id, body: cat.body, hu: cat.hu, en: cat.en, palette: pal.slice(), mozgas: cat.mozgas, energia: cat.energia, known };
  }

  // the record a body draws from, in the source's own shape ({forma, mozgas, szin, szin2, energia, nev, megtestesules})
  function bodyOf(name, opts) {
    const c = classify(name, opts);
    const h = hash(c.name);
    return {
      forma: c.body, mozgas: c.mozgas, szin: c.palette[0], szin2: c.palette[1],
      energia: Math.max(0, Math.min(1, c.energia + ((h % 21) - 10) / 100)),
      nev: c.name.length > 40 ? c.name.slice(0, 38) + '…' : c.name,
      megtestesules: (c.ext ? '.' + c.ext + ' · ' : '') + c.hu,
    };
  }

  const extensions = () => [...BY_EXT.keys()];
  const category = id => BY_ID.get(id) || null;
  const bodies = () => [...new Set(CATEGORIES.map(c => c.body))];
  return { FORMAT, CATEGORIES, PALETTE_OF, NAMES, DOUBLE, classify, bodyOf, extensions, category, bodies, hash };
});
