// tools/relay-files.js hiddenName(): the names a paired phone never sees in the file browser.
// (The browser itself is tested end to end in Mobile/tests/relay-files.js.)
const path=require('path');
const {hiddenName}=require(path.join(__dirname,'..','tools','relay-files.js'));
let pass=0,fail=0;
const t=(n,c)=>{if(c)pass++;else{fail++;console.log('FAIL  '+n);}};

const hidden=['.env','.git','.credentials.json','prod.env','server.pem','tls.key','cert.pfx','cert.p12',
  'id_rsa','id_rsa.pub','id_rsa_old','id_ed25519','id_ecdsa','id_dsa','github.token','token.txt','tokens.json',
  'jelszavak.kdbx','old.kdb','release.keystore','upload.jks','putty.ppk','client_credentials.json',
  'anonymise.map.json','oauth-clients.json','secrets.bin','trailing.','trailing ','a:b',''];
const shown=['ajanlat.pdf','README.md','token-design.md','keyboard.txt','monkey.png','tokenizer.js','idea.txt',
  'id_card.jpg','kdb-notes.txt','jks-help.md','Gyakorlo_lakas.vplan.json'];
hidden.forEach(n=>t('hidden: '+JSON.stringify(n),hiddenName(n)));
shown.forEach(n=>t('shown: '+JSON.stringify(n),!hiddenName(n)));
t('a non-string is hidden',hiddenName(null)&&hiddenName(5));

console.log(fail?fail+' FAILED':'ALL PASS ('+pass+')');
process.exitCode=fail?1:0;
