// The VRG root the stack reads: H:/VRG/Full, or the folder in VRG_FULL (the C: copy, when H: has dropped out, 2026-12):
//   VRG_FULL=C:/VRG-rescue/VRG/Full node Stack/stack.js build
'use strict';
const H = 'H:/VRG/Full';
const findFull = (env = process.env) => env.VRG_FULL ? env.VRG_FULL.replace(/\\/g, '/').replace(/\/+$/, '') : H;
// A path written for H: read as one under this root, so older recordings still join their files
const fromH = (p, full) => full === H ? p : p.replace(/^h:\/VRG\/Full(?=\/|$)/i, () => full);
module.exports = { FULL: findFull(), H, findFull, fromH };
