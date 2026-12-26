// sources: where clouds come from (seam S2). A source is { kind, load(input, opts) -> cloud } and says what one unit is
// and which way is up. Here: fork A "Photos" (COLMAP's points3D, a fused PLY, the Sketcher's Ház 3D record), fork B
// "Models" (a mesh sampled into points) and the simplest of fork C "Procedures" (shapes of known size, for tests).
import { newCloud, withColumn, columnOf, hasColumn } from './cloud.js';
import { kkRng } from './kk-util.js';

const srcText = (input) => (typeof input === 'string' ? input : new TextDecoder().decode(input));
const srcBytes = (input) => (input instanceof Uint8Array ? input : typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input));
function srcCloud(n, P, rgb, opts, units, up) {
  let c = newCloud(n, { units: opts.units || units, up: opts.up || up });
  c = withColumn(c, 'P', 3, 'f32', P);
  if (rgb) c = withColumn(c, 'Cd', 3, 'f32', rgb);
  return c;
}

// ---- PLY: the vertices of an ASCII or binary little-endian file. x y z -> P; red green blue -> Cd (0..1); nx ny nz -> N;
// any other numeric property becomes a one-number column of its own name.
const PLY_SIZE = { char: 1, int8: 1, uchar: 1, uint8: 1, short: 2, int16: 2, ushort: 2, uint16: 2, int: 4, int32: 4, uint: 4, uint32: 4, float: 4, float32: 4, double: 8, float64: 8 };
function plyGet(dv, t, o) {
  switch (PLY_SIZE[t] && t) {
    case 'char': case 'int8': return dv.getInt8(o);
    case 'uchar': case 'uint8': return dv.getUint8(o);
    case 'short': case 'int16': return dv.getInt16(o, true);
    case 'ushort': case 'uint16': return dv.getUint16(o, true);
    case 'int': case 'int32': return dv.getInt32(o, true);
    case 'uint': case 'uint32': return dv.getUint32(o, true);
    case 'float': case 'float32': return dv.getFloat32(o, true);
    case 'double': case 'float64': return dv.getFloat64(o, true);
    default: throw new Error('ply: unknown property type ' + t);
  }
}
export function readPly(input, opts = {}) {
  const b = srcBytes(input);
  let i = 0,
    head = '';
  while (i < b.length && !head.endsWith('end_header\n')) head += String.fromCharCode(b[i++]);
  const H = head.replace(/\r/g, '').split('\n');
  if (H[0] !== 'ply' || !head.endsWith('end_header\n')) throw new Error('ply: not a PLY file');
  const fmt = (H.find((l) => l.startsWith('format ')) || '').split(/\s+/)[1];
  let n = 0,
    inV = false,
    seenV = false;
  const props = [];
  for (const l of H) {
    const p = l.trim().split(/\s+/);
    if (p[0] === 'element') {
      if (p[1] === 'vertex') {
        if (props.length || seenV) throw new Error('ply: two vertex elements');
        if (H.slice(0, H.indexOf(l)).some((x) => x.startsWith('element '))) throw new Error('ply: the vertices are not the first element');
        n = +p[2];
        inV = seenV = true;
      } else inV = false;
    } else if (inV && p[0] === 'property') {
      if (p[1] === 'list') throw new Error('ply: a list among the vertex properties');
      props.push({ type: p[1], name: p[2] });
    }
  }
  const at = (k) => props.findIndex((p) => p.name === k),
    ix = ['x', 'y', 'z'].map(at);
  if (!seenV || ix.some((k) => k < 0)) throw new Error('ply: no vertices with x y z');
  const rows = new Float64Array(n * props.length);
  if (fmt === 'ascii') {
    const lines = new TextDecoder().decode(b.subarray(i)).split('\n').filter((l) => l.trim());
    if (lines.length < n) throw new Error('ply: ' + lines.length + ' rows for ' + n + ' vertices');
    for (let v = 0; v < n; v++) {
      const t = lines[v].trim().split(/\s+/);
      for (let k = 0; k < props.length; k++) rows[v * props.length + k] = +t[k];
    }
  } else if (fmt === 'binary_little_endian') {
    const offs = [];
    let stride = 0;
    for (const p of props) {
      if (!PLY_SIZE[p.type]) throw new Error('ply: unknown property type ' + p.type);
      offs.push(stride);
      stride += PLY_SIZE[p.type];
    }
    if (i + n * stride > b.length) throw new Error('ply: the file ends inside the vertices');
    const dv = new DataView(b.buffer, b.byteOffset + i);
    for (let v = 0; v < n; v++) for (let k = 0; k < props.length; k++) rows[v * props.length + k] = plyGet(dv, props[k].type, v * stride + offs[k]);
  } else throw new Error('ply: format ' + fmt + ' is not read');
  const pick = (ks, scale) => {
    const out = new Float32Array(n * ks.length);
    for (let v = 0; v < n; v++) for (let s = 0; s < ks.length; s++) out[v * ks.length + s] = rows[v * props.length + ks[s]] * scale;
    return out;
  };
  const ic = ['red', 'green', 'blue'].map(at),
    inn = ['nx', 'ny', 'nz'].map(at),
    isByte = (k) => PLY_SIZE[props[k].type] === 1;
  let c = srcCloud(n, pick(ix, 1), ic.every((k) => k >= 0) ? pick(ic, ic.every(isByte) ? 1 / 255 : 1) : null, opts, 'unit', 'y');
  if (inn.every((k) => k >= 0)) c = withColumn(c, 'N', 3, 'f32', pick(inn, 1));
  const used = new Set([...ix, ...ic, ...inn]);
  props.forEach((p, k) => {
    if (!used.has(k) && !['P', 'Cd', 'N', 'size', 'v'].includes(p.name)) c = withColumn(c, p.name, 1, 'f32', pick([k], 1));
  });
  return c;
}
// a cloud as an ASCII PLY (place, colour as bytes, the normal when it has one): for other programs, and for tests
export function writePly(c) {
  const P = c.columns.P.data,
    C = columnOf(c, 'Cd').data,
    N = hasColumn(c, 'N') ? c.columns.N.data : null,
    L = ['ply', 'format ascii 1.0', 'comment vrg-cloud units ' + c.units + ' up ' + c.up, 'element vertex ' + c.n, 'property float x', 'property float y', 'property float z'];
  if (N) L.push('property float nx', 'property float ny', 'property float nz');
  L.push('property uchar red', 'property uchar green', 'property uchar blue', 'end_header');
  const by = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
  for (let i = 0; i < c.n; i++) {
    const r = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    if (N) r.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
    r.push(by(C[i * 3]), by(C[i * 3 + 1]), by(C[i * 3 + 2]));
    L.push(r.join(' '));
  }
  return L.join('\n') + '\n';
}

// ---- XYZ: a text file, a point a line: x y z, then optionally r g b (0..255). '#' and '//' lines are skipped.
export function readXyz(input, opts = {}) {
  const lines = srcText(input).split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#' && !l.startsWith('//')),
    n = lines.length,
    P = new Float32Array(n * 3);
  let rgb = null;
  lines.forEach((l, i) => {
    const t = l.split(/[\s,;]+/).map(Number);
    if (t.length < 3 || t.slice(0, 3).some((x) => !Number.isFinite(x))) throw new Error('xyz: row ' + (i + 1) + ' is not x y z');
    P.set(t.slice(0, 3), i * 3);
    if (t.length >= 6) {
      rgb = rgb || new Float32Array(n * 3).fill(1);
      for (let k = 0; k < 3; k++) rgb[i * 3 + k] = t[3 + k] / 255;
    }
  });
  return srcCloud(n, P, rgb, opts, 'unit', 'z');
}

// ---- COLMAP's sparse model: points3D.txt (POINT3D_ID X Y Z R G B ERROR TRACK...) or points3D.bin. The reprojection
// error is kept as the column `err`. COLMAP's world has no scale and no fixed up; its cameras look along +z with y down.
export function readColmapPoints(input, opts = {}) {
  const b = typeof input === 'string' ? null : srcBytes(input),
    isText = !b || b.subarray(0, 64).every((x) => x === 9 || x === 10 || x === 13 || (x >= 32 && x < 127)); // a .bin opens with a count: zero bytes
  let n, P, rgb, err;
  if (isText) {
    const rows = srcText(input).split('\n').filter((l) => l.trim() && l[0] !== '#');
    n = rows.length;
    P = new Float32Array(n * 3);
    rgb = new Float32Array(n * 3);
    err = new Float32Array(n);
    rows.forEach((l, i) => {
      const t = l.trim().split(/\s+/);
      if (t.length < 8) throw new Error('colmap: row ' + (i + 1) + ' is short');
      for (let k = 0; k < 3; k++) {
        P[i * 3 + k] = +t[1 + k];
        rgb[i * 3 + k] = +t[4 + k] / 255;
      }
      err[i] = +t[7];
    });
  } else {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    n = Number(dv.getBigUint64(0, true));
    P = new Float32Array(n * 3);
    rgb = new Float32Array(n * 3);
    err = new Float32Array(n);
    let o = 8;
    for (let i = 0; i < n; i++) {
      if (o + 51 > b.length) throw new Error('colmap: the file ends inside point ' + i);
      for (let k = 0; k < 3; k++) {
        P[i * 3 + k] = dv.getFloat64(o + 8 + k * 8, true);
        rgb[i * 3 + k] = dv.getUint8(o + 32 + k) / 255;
      }
      err[i] = dv.getFloat64(o + 35, true);
      o += 51 + Number(dv.getBigUint64(o + 43, true)) * 8;
    }
  }
  return withColumn(srcCloud(n, P, rgb, opts, 'unit', '-y'), 'err', 1, 'f32', err);
}

// ---- the Sketcher's Ház 3D record (kind 'vrg-house3d', v 1): already turned upright (y up); in metres once its scale
// is set (scale.mmPerUnit), else in its own units.
export function readHouse3d(input, opts = {}) {
  let o = typeof input === 'string' || input instanceof Uint8Array ? JSON.parse(srcText(input)) : input;
  if (o && o.house) o = o.house;
  if (!o || o.kind !== 'vrg-house3d') throw new Error('house3d: not a vrg-house3d record');
  if (o.v !== 1) throw new Error('house3d: vrg-house3d v ' + o.v + ' is not known');
  const n = o.pts.length / 3,
    k = o.scale && o.scale.mmPerUnit > 0 ? o.scale.mmPerUnit / 1000 : 1,
    P = new Float32Array(n * 3),
    rgb = o.rgb && o.rgb.length === n * 3 ? new Float32Array(n * 3) : null;
  for (let i = 0; i < n * 3; i++) {
    P[i] = o.pts[i] * k;
    if (rgb) rgb[i] = o.rgb[i] / 255;
  }
  return srcCloud(n, P, rgb, opts, o.scale && o.scale.mmPerUnit > 0 ? 'm' : 'unit', 'y');
}

// ---- a mesh sampled into points: n points spread evenly over the triangles' area, each with its face's normal
export function sampleMesh(mesh, opts = {}) {
  const pos = mesh.positions,
    idx = mesh.indices || Array.from({ length: pos.length / 3 }, (_, i) => i),
    T = idx.length / 3,
    n = opts.n || 10000,
    rnd = kkRng(opts.seed || 1),
    cum = new Float64Array(T),
    nor = new Float32Array(T * 3),
    v = (t, k) => [pos[idx[t * 3 + k] * 3], pos[idx[t * 3 + k] * 3 + 1], pos[idx[t * 3 + k] * 3 + 2]];
  let area = 0;
  for (let t = 0; t < T; t++) {
    const a = v(t, 0), b = v(t, 1), c = v(t, 2),
      e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      l = Math.hypot(x[0], x[1], x[2]);
    area += l / 2;
    cum[t] = area;
    if (l > 0) nor.set([x[0] / l, x[1] / l, x[2] / l], t * 3);
  }
  if (!(area > 0)) throw new Error('mesh: no area to sample');
  const P = new Float32Array(n * 3),
    N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = rnd() * area;
    let lo = 0,
      hi = T - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (cum[m] < r) lo = m + 1;
      else hi = m;
    }
    let u = rnd(),
      w = rnd();
    if (u + w > 1) {
      u = 1 - u;
      w = 1 - w;
    }
    const a = v(lo, 0), b = v(lo, 1), c = v(lo, 2);
    for (let k = 0; k < 3; k++) {
      P[i * 3 + k] = a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * w;
      N[i * 3 + k] = nor[lo * 3 + k];
    }
  }
  return withColumn(srcCloud(n, P, null, opts, 'm', 'y'), 'N', 3, 'f32', N);
}
// a box of the given size, centred, as a mesh (12 triangles, facing out)
export function boxMesh(sx, sy, sz) {
  const x = sx / 2, y = sy / 2, z = sz / 2;
  return {
    positions: [-x, -y, -z, x, -y, -z, x, y, -z, -x, y, -z, -x, -y, z, x, -y, z, x, y, z, -x, y, z],
    indices: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5],
  };
}
// ---- shapes of a known size, centred on the origin: box (size = its three sides), sphere (size[0] = diameter),
// torus (size[0] = outer diameter, size[1] = tube diameter, lying flat), disc (size[0] = diameter, lying flat)
export const SHAPES = ['box', 'sphere', 'torus', 'disc'];
export function shapeCloud(opts = {}) {
  const shape = opts.shape || 'sphere',
    n = opts.n || 10000,
    s = opts.size || [1, 1, 1],
    rnd = kkRng(opts.seed || 1);
  if (shape === 'box') return sampleMesh(boxMesh(s[0], s[1], s[2]), { ...opts, n });
  const P = new Float32Array(n * 3),
    N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let p, q;
    if (shape === 'sphere') {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
      q = [r * Math.cos(a), z, r * Math.sin(a)];
      p = q.map((x) => (x * s[0]) / 2);
    } else if (shape === 'torus') {
      const tube = s[1] / 2, ring = s[0] / 2 - tube, a = rnd() * Math.PI * 2;
      let b; // even over the surface: the outside of the tube is longer than the inside
      do b = rnd() * Math.PI * 2;
      while (rnd() * (ring + tube) > ring + tube * Math.cos(b));
      q = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
      p = [(ring + tube * Math.cos(b)) * Math.cos(a), tube * Math.sin(b), (ring + tube * Math.cos(b)) * Math.sin(a)];
    } else if (shape === 'disc') {
      const r = (Math.sqrt(rnd()) * s[0]) / 2, a = rnd() * Math.PI * 2;
      q = [0, 1, 0];
      p = [r * Math.cos(a), 0, r * Math.sin(a)];
    } else throw new Error('shape: no shape ' + shape);
    P.set(p, i * 3);
    N.set(q, i * 3);
  }
  return withColumn(srcCloud(n, P, null, opts, 'm', 'y'), 'N', 3, 'f32', N);
}

// the registry: every source by its kind (a new source is done when checkSource and the known-object fact pass)
export const SOURCES = {
  ply: { kind: 'ply', load: readPly },
  xyz: { kind: 'xyz', load: readXyz },
  colmap: { kind: 'colmap', load: readColmapPoints },
  house3d: { kind: 'house3d', load: readHouse3d },
  mesh: { kind: 'mesh', load: sampleMesh },
  shape: { kind: 'shape', load: (input, opts) => shapeCloud({ ...(input || {}), ...(opts || {}) }) },
};
