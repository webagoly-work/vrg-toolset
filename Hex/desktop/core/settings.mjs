// settings.mjs: the shell's settings. One checked list of keys; anything else is refused. A feature keeps its own settings in its
// own documents, so this list grows only when the shell itself gains a setting.
import { is, isPlain, has } from './check.mjs';
import { START as MIX_START, validMix } from './mix.mjs';
import { START as PHONE_START, validPhone } from './phone.mjs';

const rect = is.shape({ x: is.int(-32000, 32000), y: is.int(-32000, 32000), width: is.int(200, 32000), height: is.int(200, 32000) });

// page: may the shell page change it through settings.set? The others are changed by the main process only.
export const KEYS = {
  mix: { check: validMix, start: MIX_START, page: true },          // the four-axis look, a hex-mix v1 record
  dividers: { check: is.bool, start: true, page: true },           // the dividers can be dragged
  phone: { check: validPhone, start: PHONE_START, page: true },    // the phone view beside the work area
  connectors: { check: is.map(is.id, is.bool, 200), start: {}, page: false },   // connector id → on; a missing one is off
  window: { check: is.nullOr(is.shape({ bounds: rect, max: is.bool })), start: null, page: false },
};

export const pageMaySet = (k, v) => typeof k === 'string' && has(KEYS, k) && KEYS[k].page && KEYS[k].check(v);

// The keys whose saved value this HEX cannot use. The file keeps such a value until the setting is changed (main/storage.mjs).
export const unreadable = values => (isPlain(values) ? Object.keys(KEYS).filter(k => has(values, k) && !KEYS[k].check(values[k])) : []);

// A value that is missing or wrong falls back to its start value; the others are kept.
export function readSettings(values) {
  const out = {};
  for (const k of Object.keys(KEYS)) out[k] = isPlain(values) && has(values, k) && KEYS[k].check(values[k]) ? values[k] : structuredClone(KEYS[k].start);
  return out;
}
