// tabgroups.js — named tab groups of the Böngésző pane (Dev Night 2026-12-12, devline Delta). A group is a short list of tabs; each
// tab names START servers (launcher/vrg-menu.json "servers" ids) in order of preference, and the first one the registry has is used.
// Main starts a server that is down (deskServer) and the pane opens the tabs in order; `vrg-open --group <id>` does the same from
// outside through the link door (lib/opendoor.js).
//   devnight: Munkavászon (:8810), then the night's living chronicle page when a server for it is registered ("kronika" /
//   "chronicle"), else the living console's phone page (elo, :8822).
// Pure: node --test loads it.
'use strict';

const GROUPS = {
  devnight: { hu: 'Dev Night', tabs: [['munkavaszon'], ['kronika', 'chronicle', 'elo']] },
};

const list = () => Object.keys(GROUPS).map(id => ({ id, hu: GROUPS[id].hu }));

// id, has(serverId) → the server ids to open, in order ([] for an unknown group); a tab none of whose servers exists is left out
function resolve(id, has, groups = GROUPS) {
  const g = Object.prototype.hasOwnProperty.call(groups, id) ? groups[id] : null;
  if (!g) return [];
  const out = [];
  for (const alts of g.tabs) { const s = alts.find(x => has(x)); if (s && !out.includes(s)) out.push(s); }
  return out;
}

module.exports = { GROUPS, list, resolve };
