#!/usr/bin/env node
// serve.js - the living console's phone stream as a START server (O > L, port 8822): living.js --serve --headless.
// Extra arguments go through (e.g. --no-labels, --replay 00:30 --speed 60).
'use strict';
process.argv.splice(2, 0, '--serve', '8822', '--headless');
require('./living.js');
