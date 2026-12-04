// push-to-phone.js - kept for the old command lines; the work is done by tools/review/push.js (MULTI-LEVEL-CONTROL VZ-04).
//
//   node push-to-phone.js <file> [<file> ...] [--prefix ejjel-2026-12-01-] [--until 11:00]
//   node push-to-phone.js --watch <done-mark-glob-dir> <mark-prefix> <file> ... [--until 11:00]
//   node push-to-phone.js --night [--until 11:00]
//
// Until 2026-12-04 this dropped the files on the M12 board as attachments. Now each .md becomes a review item that VRG
// Mobile's Átnézés (WP M74) lists, reads and answers; the arguments are the same. See tools/review/push.js.
'use strict';
require('../review/push').main(process.argv.slice(2)).then(c => process.exit(c));
