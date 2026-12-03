// tools/serve.js path guard (the :8131 dev server serves the repo root). No server is started:
// resolveUrl() is the whole decision, so it is tested directly.
const path=require('path');
const {resolveUrl}=require(path.join(__dirname,'..','tools','serve.js'));
const ROOT=path.resolve(path.sep==='\\'?'C:\\x\\repo':'/x/repo');
let pass=0,fail=0;
const t=(n,c)=>{if(c)pass++;else{fail++;console.log('FAIL  '+n);}};
const st=u=>resolveUrl(u,ROOT).status||200;
const file=u=>resolveUrl(u,ROOT).file;

t('a lone % is a 400, not a crash', st('/%')===400);
t('a broken escape is a 400', st('/a%E0%A4%A')===400);
t('a NUL byte is a 400', st('/a%00b')===400);
t('root serves the built planner', file('/')===path.join(ROOT,'Planner','projects','varler-planner','dist','varler_planner.html'));
t('query string ignored', file('/Calculator/x.json?t=1')===path.join(ROOT,'Calculator','x.json'));
t('.git refused', st('/.git/config')===403);
t('dot-file deep in the tree refused', st('/Hub/companion/.token')===403);
t('encoded dot-folder refused', st('/%2Egit/config')===403);
t('.. refused', st('/Planner/../../secret')===403);
t('encoded .. refused', st('/..%2F..%2Fx')===403);
t('backslash .. refused', st('/..%5Cx')===403);
t('sibling folder with the same prefix refused', st('/..%2Frepo-mirror/x')===403);
t('Planner/home refused', st('/Planner/home/claude/x.json')===403);
t('Planner/data refused (any case)', st('/planner/DATA/browser-profile/x')===403);
t('Vendor refused', st('/Vendor/three/x.js')===403);
t('node_modules refused', st('/Planner/projects/varler-planner/node_modules/ws/index.js')===403);
t('a normal file is served', file('/Planner/projects/varler-planner/dist/varler_planner.html')===
  path.join(ROOT,'Planner','projects','varler-planner','dist','varler_planner.html'));
t('a name that merely contains a dot is fine', st('/Calculator/CLA-teszt_v2.vplan.json')===200);

console.log(fail?fail+' FAILED':'ALL PASS ('+pass+')');
process.exitCode=fail?1:0;
