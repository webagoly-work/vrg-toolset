// cloud: the one thing the Ködkamra stores (seam S1, fork A "Columns"). A cloud is n points and named columns; a column
// is one typed array holding `size` numbers a point. Only P (the place) must be there; a column that is missing reads as
// its stated default (CLOUD_DEFAULTS), so a look can always ask for a colour and a size.
//   { format: 'vrg-cloud', version: 1, n, units, up, columns: { P: { size: 3, type: 'f32', data }, ... } }
// units: what one unit is ('m', 'mm', 'unit' when unknown). up: the axis that points up ('y', 'z', '-y', ...).
// Nothing here changes a cloud it is given: every call hands back a new cloud, and may share an untouched column.
export const CLOUD_FORMAT = 'vrg-cloud';
export const CLOUD_VERSION = 1;
export const CLOUD_TYPES = { f32: Float32Array, u8: Uint8Array, u32: Uint32Array };
export const CLOUD_UPS = ['x', 'y', 'z', '-x', '-y', '-z'];
// what a missing column is: the place has none; colour white; size 1; speed, normal none
export const CLOUD_DEFAULTS = {
  Cd: { size: 3, type: 'f32', fill: [1, 1, 1] },
  size: { size: 1, type: 'f32', fill: [1] },
  v: { size: 3, type: 'f32', fill: [0, 0, 0] },
  N: { size: 3, type: 'f32', fill: [0, 0, 0] },
};

export function newCloud(n, opts = {}) {
  return {
    format: CLOUD_FORMAT,
    version: CLOUD_VERSION,
    n,
    units: opts.units || 'unit',
    up: opts.up || 'y',
    columns: { P: { size: 3, type: 'f32', data: new Float32Array(n * 3) } },
  };
}
// the same cloud with one column set (a new cloud; the other columns are shared)
export function withColumn(c, name, size, type, data) {
  const T = CLOUD_TYPES[type];
  if (!T) throw new Error('cloud: unknown type ' + type);
  const d = data instanceof T ? data : T.from(data);
  if (d.length !== c.n * size) throw new Error('cloud: column ' + name + ' has ' + d.length + ' numbers, not ' + c.n * size);
  return { ...c, columns: { ...c.columns, [name]: { size, type, data: d } } };
}
export const hasColumn = (c, name) => !!c.columns[name];
// a column to read: the cloud's own, or its default filled out. { size, type, data }
export function columnOf(c, name) {
  const col = c.columns[name];
  if (col) return col;
  const d = CLOUD_DEFAULTS[name];
  if (!d) throw new Error('cloud: no column ' + name + ' and no default for it');
  const data = new CLOUD_TYPES[d.type](c.n * d.size);
  for (let i = 0; i < data.length; i++) data[i] = d.fill[i % d.size];
  return { size: d.size, type: d.type, data };
}
// the points at these places in the list, in that order, every column in step
export function subsetCloud(c, index) {
  const m = index.length,
    columns = {};
  for (const [name, col] of Object.entries(c.columns)) {
    const data = new CLOUD_TYPES[col.type](m * col.size);
    for (let k = 0; k < m; k++) {
      const i = index[k];
      if (!(i >= 0 && i < c.n)) throw new Error('cloud: no point ' + i);
      for (let s = 0; s < col.size; s++) data[k * col.size + s] = col.data[i * col.size + s];
    }
    columns[name] = { size: col.size, type: col.type, data };
  }
  return { ...c, n: m, columns };
}
// two clouds as one; a column only one of them has is filled from its default in the other
export function mergeClouds(a, b) {
  if (a.units !== b.units || a.up !== b.up) throw new Error('cloud: cannot merge ' + a.units + '/' + a.up + ' with ' + b.units + '/' + b.up);
  const columns = {};
  for (const name of new Set([...Object.keys(a.columns), ...Object.keys(b.columns)])) {
    const ca = columnOf(a, name),
      cb = columnOf(b, name);
    if (ca.size !== cb.size || ca.type !== cb.type) throw new Error('cloud: column ' + name + ' differs between the two');
    const data = new CLOUD_TYPES[ca.type](ca.data.length + cb.data.length);
    data.set(ca.data, 0);
    data.set(cb.data, ca.data.length);
    columns[name] = { size: ca.size, type: ca.type, data };
  }
  return { ...a, n: a.n + b.n, columns };
}
// the box round every point: { lo: [x,y,z], hi: [x,y,z] } (all zero for an empty cloud)
export function boundsOf(c) {
  const P = c.columns.P.data,
    lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  if (!c.n) return { lo: [0, 0, 0], hi: [0, 0, 0] };
  for (let i = 0; i < c.n; i++)
    for (let k = 0; k < 3; k++) {
      const v = P[i * 3 + k];
      if (v < lo[k]) lo[k] = v;
      if (v > hi[k]) hi[k] = v;
    }
  return { lo, hi };
}
// is it a cloud? '' when it is, else what is wrong
export function checkCloud(c) {
  if (!c || c.format !== CLOUD_FORMAT) return 'not a ' + CLOUD_FORMAT;
  if (c.version !== CLOUD_VERSION) return CLOUD_FORMAT + ' version ' + c.version + ' is not known';
  if (!(Number.isInteger(c.n) && c.n >= 0)) return 'n is not a count';
  if (typeof c.units !== 'string' || !c.units) return 'no units';
  if (!CLOUD_UPS.includes(c.up)) return 'up is not an axis';
  if (!c.columns || !c.columns.P) return 'no column P';
  if (c.columns.P.size !== 3 || c.columns.P.type !== 'f32') return 'P is not three f32 a point';
  for (const [name, col] of Object.entries(c.columns)) {
    const T = CLOUD_TYPES[col.type];
    if (!T) return name + ': unknown type ' + col.type;
    if (!(Number.isInteger(col.size) && col.size >= 1)) return name + ': size is not a count';
    if (!(col.data instanceof T)) return name + ': data is not ' + col.type;
    if (col.data.length !== c.n * col.size) return name + ': ' + col.data.length + ' numbers for ' + c.n + ' points of ' + col.size;
    const d = CLOUD_DEFAULTS[name];
    if (d && (d.size !== col.size || d.type !== col.type)) return name + ' must be ' + d.size + ' ' + d.type + ' a point';
  }
  return '';
}

// ---- the file: one line of JSON that opens with format and version and lists the columns, padded with spaces to a
// multiple of 8 bytes, then the columns' bytes in that order, little-endian, each padded to a multiple of 4.
const LITTLE = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
function leBytes(col) {
  const T = CLOUD_TYPES[col.type],
    w = T.BYTES_PER_ELEMENT,
    out = new Uint8Array(col.data.length * w);
  out.set(new Uint8Array(col.data.buffer, col.data.byteOffset, col.data.byteLength));
  if (!LITTLE && w > 1) for (let i = 0; i < out.length; i += w) out.subarray(i, i + w).reverse();
  return out;
}
export function packCloud(c) {
  const bad = checkCloud(c);
  if (bad) throw new Error('cloud: ' + bad);
  const names = Object.keys(c.columns),
    head = { format: CLOUD_FORMAT, version: CLOUD_VERSION, n: c.n, units: c.units, up: c.up, columns: names.map((name) => ({ name, size: c.columns[name].size, type: c.columns[name].type })) };
  let text = JSON.stringify(head);
  let hb = new TextEncoder().encode(text);
  text += ' '.repeat((8 - ((hb.length + 1) % 8)) % 8) + '\n';
  hb = new TextEncoder().encode(text);
  const parts = names.map((name) => leBytes(c.columns[name])),
    pad = (len) => (4 - (len % 4)) % 4,
    total = hb.length + parts.reduce((s, p) => s + p.length + pad(p.length), 0),
    out = new Uint8Array(total);
  out.set(hb, 0);
  let o = hb.length;
  for (const p of parts) {
    out.set(p, o);
    o += p.length + pad(p.length);
  }
  return out;
}
export function readCloud(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
    nl = b.indexOf(10);
  if (nl < 0 || b[0] !== 123) throw new Error('cloud: not a ' + CLOUD_FORMAT + ' file');
  let head;
  try {
    head = JSON.parse(new TextDecoder().decode(b.subarray(0, nl)));
  } catch {
    throw new Error('cloud: not a ' + CLOUD_FORMAT + ' file');
  }
  if (head.format !== CLOUD_FORMAT) throw new Error('cloud: format ' + head.format + ' is not ' + CLOUD_FORMAT);
  if (head.version !== CLOUD_VERSION) throw new Error('cloud: ' + CLOUD_FORMAT + ' version ' + head.version + ' is not known');
  const c = { format: CLOUD_FORMAT, version: CLOUD_VERSION, n: head.n, units: head.units, up: head.up, columns: {} };
  let o = nl + 1;
  for (const d of head.columns) {
    const T = CLOUD_TYPES[d.type];
    if (!T) throw new Error('cloud: column ' + d.name + ' has unknown type ' + d.type);
    const len = head.n * d.size * T.BYTES_PER_ELEMENT;
    if (o + len > b.length) throw new Error('cloud: the file ends inside column ' + d.name);
    const raw = b.slice(o, o + len); // a copy: aligned, and not tied to the file's buffer
    if (!LITTLE && T.BYTES_PER_ELEMENT > 1) for (let i = 0; i < raw.length; i += T.BYTES_PER_ELEMENT) raw.subarray(i, i + T.BYTES_PER_ELEMENT).reverse();
    c.columns[d.name] = { size: d.size, type: d.type, data: new T(raw.buffer, 0, head.n * d.size) };
    o += len + ((4 - (len % 4)) % 4);
  }
  const bad = checkCloud(c);
  if (bad) throw new Error('cloud: ' + bad);
  return c;
}
