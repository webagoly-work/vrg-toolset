// The orders by name. An order is { name, like, levels(text, utf8) → lists of bytes 1 to 255, the most important first }.
// To add one: write its module, put it in this list, describe it in SPEC §3.4 and give it vectors. A published order never changes: a
// change is a new name (hu-2).
import { fail, show } from './error.mjs';
import { akh, hu } from './order-hu.mjs';
import { windows } from './order-windows.mjs';
import { macos } from './order-macos.mjs';
import { linux } from './order-linux.mjs';

const codepoint = { name: 'codepoint-1', like: 'plain character order, the C locale: A to Z, then a to z, then á', levels: () => [] };
const ORDERS = new Map([hu, akh, windows, macos, linux, codepoint].map(o => [o.name, o]));

export const DEFAULT = 'hu-1';
export const list = () => [...ORDERS.values()].map(o => ({ name: o.name, like: o.like }));
export const find = (name = DEFAULT) => ORDERS.get(name) || fail('text.order', `no order called ${show(name)}; there are ${[...ORDERS.keys()].join(', ')}`);
