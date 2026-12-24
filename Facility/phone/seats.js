// seats.js: stands in for side/assign.js on the phone. The PC has already worked out who sits where (phone/feed.js), because its rules read names.
(function (root) {
  'use strict';
  (root.VF = root.VF || {}).assign = { createSeating() { const seats = new Map(); return { seats, setLayout() {}, update(list) { seats.clear(); for (const s of list) if (s.room) seats.set(s.id, { room: s.room, area: s.area, why: '', rule: '' }); return seats; } }; } };
})(typeof self !== 'undefined' ? self : this);
