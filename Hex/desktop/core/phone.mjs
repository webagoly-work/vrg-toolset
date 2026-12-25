// phone.mjs: the phone view as data: which phone, which way up, how wide the panel is, and how the phone fits into it.
// Sizes are in dp, which a page on Android sees as CSS pixels.
import { is, has } from './check.mjs';

export const DEVICES = {
  small: { name: 'Kis Android', w: 360, h: 800 },
  mid: { name: 'Nagy Android', w: 412, h: 915 },
  tall: { name: 'Xperia 21:9', w: 411, h: 960 },
};
export const WIDTH = { min: 240, max: 640, start: 380 };
export const GAP = 7;                                              // the divider beside the panel
export const BARS = { status: 28, app: 52, gesture: 20 };           // what the phone itself takes from the height

export const START = { open: false, width: WIDTH.start, device: 'mid', turned: false, mirror: true, feature: null, grew: 0 };
export const validPhone = is.shape({
  open: is.bool, width: is.int(WIDTH.min, WIDTH.max), device: v => typeof v === 'string' && has(DEVICES, v), turned: is.bool,
  mirror: is.bool,                                                 // follow the active pane
  feature: is.nullOr(is.id),                                       // what the phone shows on its own, while it does not follow
  grew: is.int(0, 1000),                                           // how much wider the window became for the panel
});

export const clampWidth = (w, room = WIDTH.max) => Math.round(Math.max(WIDTH.min, Math.min(WIDTH.max, room, w)));
export function screenOf({ device, turned }) { const { w, h } = DEVICES[device]; return turned ? { w: h, h: w } : { w, h }; }
// the largest scale, never above 1, at which a w × h thing fits into the room
export const fit = ({ w, h }, roomW, roomH) => Math.max(0.1, Math.min(1, roomW / w, roomH / h));

// The page the phone shows: null when the feature says it has no phone version.
export const phonePage = f => (f.phone === false ? null : f.phone === true ? f.page : f.phone.page);

// The window makes room on its right side, and moves left only when the screen ends there. A negative `by` gives the room back.
export function grown(b, area, by, min = 720) {
  if (by < 0) return { ...b, width: Math.max(Math.min(min, b.width), b.width + by) };
  const width = Math.max(b.width, Math.min(b.width + by, area.width)), end = area.x + area.width;
  return { ...b, width, x: width > b.width && b.x + width > end ? Math.max(Math.min(b.x, area.x), end - width) : b.x };
}
