#!/usr/bin/env node
// Hex Stack: builds everything anew.   node Hex/stack/build.js [--quiet]
'use strict';
const CFG = require('./config');
require('./lib/pipeline').run({ quiet: process.argv.includes('--quiet') })
  .then(r => { console.log('Hex Stack: ' + CFG.out + '/stack.json'); if (r.worst === 'fail') process.exitCode = 2; })
  .catch(e => { console.error('build failed, the last good stack is unchanged: ' + (e && e.stack || e)); process.exitCode = 1; });
