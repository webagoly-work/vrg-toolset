// cli-config.js — what the command-line entry points (run.js, to-planner.js, debug-prep.js) share:
// reading the input plan and choosing the config. Not bundled into the Planner (build.js takes only the
// pure engine modules), so it may use fs.
//
// cla.config.js holds ONE client's answers (worktops, zones, socket plan, moved and added points at CLA
// coordinates). Applied to any other plan it produces plausible-looking but wrong output, so it is the
// default only for a plan that is recognisably CLA's (file name or project name). Any other plan must
// name its config.
'use strict';
const fs = require('fs'), path = require('path');

const CLA_CONFIG = path.join(__dirname, 'cla.config.js');

/** The .vplan.json document, or exit 2 with a message when it is not one. */
function readPlan(inFile) {
  let doc;
  try { doc = JSON.parse(fs.readFileSync(inFile, 'utf8').replace(/^﻿/, '')); }
  catch (e) { console.error('Nem olvasható terv: ' + inFile + ' (' + e.message + ')'); process.exit(2); }
  const P = doc && doc.project;
  if (!P || !P.data || !Array.isArray(P.data.devices) || !Array.isArray(P.layers)) {
    console.error('Nem Planner-terv (.vplan.json: {project:{data, layers}}): ' + inFile);
    process.exit(2);
  }
  return doc;
}

/** The config module: the one named, else cla.config.js for a CLA plan, else exit 2. */
function loadConfig(cfgFile, inFile, doc) {
  if (cfgFile) return require(path.resolve(cfgFile));
  const name = path.basename(inFile) + ' ' + ((doc && doc.project && doc.project.name) || '');
  // CLA-teszt_v2, varler_planner_CLA; not "classic"
  if (/(^|[^a-z])cla([^a-z]|$)/i.test(name)) { console.error('config: ' + path.relative(process.cwd(), CLA_CONFIG)); return require(CLA_CONFIG); }
  console.error('Ehhez a tervhez adj meg config.js-t (harmadik argumentum). A cla.config.js a CLA ügyfél válaszai,');
  console.error('más tervre alkalmazva hibás pontokat, munkalapokat és köröket adna.');
  process.exit(2);
}

module.exports = { readPlan, loadConfig, CLA_CONFIG };
