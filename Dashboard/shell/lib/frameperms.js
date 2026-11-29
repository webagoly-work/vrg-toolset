// frameperms.js — what the Asztal's own pages (the frame, the answer window, the Post-it: the default session, file:// pages) may use.
// Electron grants every permission when a session has no handler, so before this the frame got the camera, the microphone,
// notifications, geolocation, MIDI and clipboard-read without asking (local check, 2026-11-25). The rule now:
//   - the microphone: only while Diktálás is on (voice.enabled), and audio only;
//   - the camera: video only, once, within ARM_MS after the Vezérlő's Fotó / QR button asked main for it (armCamera);
//   - the clipboard (read for the terminal's paste, write for the copy buttons) and fullscreen: yes;
//   - everything else (notifications, geolocation, MIDI, screen capture, HID / serial / USB, pointer lock, …): no.
// Only file:// pages count; a page of any other origin in this session gets nothing.
//   const p = createFramePerms({ settings, log, now }); p.install(session.defaultSession); p.armCamera(); p.request(perm, details) → bool
'use strict';

const ARM_MS = 10000;
const ALWAYS = new Set(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen']);

function createFramePerms({ settings, log = () => {}, now = () => Date.now() } = {}) {
  let armedAt = 0;
  const voiceOn = () => { try { return settings.get('voice.enabled') === true; } catch (e) { return false; } };
  const ours = u => /^file:\/\//i.test(String(u || ''));

  function request(perm, details = {}) {
    if (!ours(details.requestingUrl || details.securityOrigin)) return false;
    if (ALWAYS.has(perm)) return true;
    if (perm !== 'media') return false;
    const types = Array.isArray(details.mediaTypes) ? details.mediaTypes : [];
    if (!types.length) return false;
    if (types.length === 1 && types[0] === 'audio') return voiceOn();
    if (types.length === 1 && types[0] === 'video') {
      const ok = armedAt > 0 && now() - armedAt <= ARM_MS;
      armedAt = 0;                                                     // one shot: the next request needs a new press
      return ok;
    }
    return false;                                                      // audio + video together: never asked for by our pages
  }
  // permission checks (navigator.permissions, device lists): the same answer without using up the camera's shot
  function check(perm, origin, details = {}) {
    if (!ours(origin || details.requestingUrl || details.securityOrigin)) return false;
    if (ALWAYS.has(perm)) return true;
    if (perm === 'media') return details.mediaType === 'video' ? armedAt > 0 && now() - armedAt <= ARM_MS : voiceOn();
    return false;
  }
  function install(ses) {
    ses.setPermissionRequestHandler((wc, perm, cb, details) => {
      const ok = request(perm, details || {});
      if (!ok) log('frame permission denied', perm, (details && details.mediaTypes || []).join('+'));
      cb(ok);
    });
    ses.setPermissionCheckHandler((wc, perm, origin, details) => check(perm, origin, details || {}));
    try { ses.setDevicePermissionHandler(() => false); } catch (e) {}  // HID / serial / USB
  }
  return { install, request, check, armCamera: () => { armedAt = now(); return { ok: true, ms: ARM_MS }; } };
}

module.exports = { createFramePerms, ARM_MS };
