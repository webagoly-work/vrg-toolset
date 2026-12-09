// node shot.js <tool-result.txt> <out.png> : extract base64 image data from an MCP result file
const fs=require('fs');const t=fs.readFileSync(process.argv[2],'utf8');
const m=t.match(/"data":"([A-Za-z0-9+\/=]+)"/);if(!m){console.log('no data');process.exit(1);}
fs.writeFileSync(process.argv[3],Buffer.from(m[1],'base64'));console.log('wrote',process.argv[3]);
