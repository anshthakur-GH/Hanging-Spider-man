// Sculpts Spider-Man (Advanced Suit) from blended volumes, then turns the result into a skinned mesh.
// Units: about 1.8 tall, y up, z toward the viewer, +x is the hero's left.
import * as THREE from './three.js';

export const JOINTS = {
  hips: [null, 0, 0.95, 0], spine: ['hips', 0, 1.07, 0], chest: ['spine', 0, 1.22, 0],
  head: ['chest', 0, 1.52, 0],
  armL: ['chest', 0.165, 1.41, 0], foreL: ['armL', 0.365, 1.21, 0], handL: ['foreL', 0.54, 1.035, 0.01],
  armR: ['chest', -0.165, 1.41, 0], foreR: ['armR', -0.365, 1.21, 0], handR: ['foreR', -0.54, 1.035, 0.01],
  legL: ['hips', 0.09, 0.92, 0], shinL: ['legL', 0.15, 0.51, 0.005], footL: ['shinL', 0.195, 0.1, -0.015],
  legR: ['hips', -0.09, 0.92, 0], shinR: ['legR', -0.15, 0.51, 0.005], footR: ['shinR', -0.195, 0.1, -0.015]
};
export const BONES = Object.keys(JOINTS);
const at = n => new THREE.Vector3(...JOINTS[n].slice(1));
export const REST_DIR = {};
for (const s of ['L', 'R']) {
  const k = s === 'L' ? 1 : -1;
  REST_DIR['arm' + s] = at('fore' + s).sub(at('arm' + s)).normalize();
  REST_DIR['fore' + s] = at('hand' + s).sub(at('fore' + s)).normalize();
  REST_DIR['hand' + s] = new THREE.Vector3(0.62 * k, -0.62, 0.1).normalize();
  REST_DIR['leg' + s] = at('shin' + s).sub(at('leg' + s)).normalize();
  REST_DIR['shin' + s] = at('foot' + s).sub(at('shin' + s)).normalize();
  REST_DIR['foot' + s] = new THREE.Vector3(0.1 * k, -0.45, 0.9).normalize();
}

// Tapered capsule: bone, point a, point b, radius a, radius b, blend softness, depth squash
const prims = [];
const add = (bone, a, b, ra, rb, k = 0.035, sz = 1) => prims.push({ bone: BONES.indexOf(bone), a, b, ra, rb, k, sz });
add('hips', [-0.058, 0.945, 0], [0.058, 0.945, 0], 0.092, 0.092, 0.032, 0.88);
add('spine', [0, 1.015, 0.006], [0, 1.155, 0.01], 0.104, 0.118, 0.048, 0.81);
add('chest', [-0.096, 1.32, -0.004], [0.096, 1.32, -0.004], 0.122, 0.122, 0.05, 0.84);
add('chest', [0, 1.425, -0.008], [0, 1.535, 0.002], 0.056, 0.052, 0.036);
for (const [s, k] of [['L', 1], ['R', -1]]) {
  const p = (x, y, z) => [x * k, y, z];
  add('hips', p(0.056, 0.915, -0.042), p(0.062, 0.935, -0.038), 0.072, 0.072, 0.03);
  add('spine', p(0.06, 1.06, 0.016), p(0.072, 1.18, 0.022), 0.054, 0.064, 0.042);
  add('chest', p(0.052, 1.335, 0.048), p(0.102, 1.352, 0.038), 0.058, 0.052, 0.042);
  add('chest', p(0.092, 1.21, -0.022), p(0.136, 1.335, -0.026), 0.056, 0.076, 0.04);
  add('chest', p(0.034, 1.482, -0.015), p(0.148, 1.425, -0.008), 0.042, 0.048, 0.038);
  add('arm' + s, p(0.168, 1.408, 0), p(0.198, 1.375, 0), 0.076, 0.068, 0.032);
  add('arm' + s, p(0.18, 1.395, 0), p(0.365, 1.21, 0), 0.052, 0.039, 0.028);
  add('arm' + s, p(0.245, 1.33, 0.013), p(0.305, 1.27, 0.013), 0.053, 0.048, 0.024);
  add('fore' + s, p(0.365, 1.21, 0), p(0.535, 1.04, 0.008), 0.040, 0.027, 0.02);
  add('fore' + s, p(0.395, 1.18, 0.002), p(0.45, 1.125, 0.003), 0.046, 0.039, 0.024);
  add('fore' + s, p(0.514, 1.061, 0.022), p(0.53, 1.045, 0.025), 0.018, 0.016, 0.01);  // subtle web-shooter housing
  add('hand' + s, p(0.545, 1.03, 0.01), p(0.59, 0.985, 0.014), 0.030, 0.033, 0.018, 0.72);
  add('hand' + s, p(0.6, 0.98, 0.02), p(0.632, 0.935, 0.034), 0.024, 0.016, 0.013);
  add('hand' + s, p(0.575, 1.01, 0.03), p(0.572, 0.965, 0.056), 0.015, 0.012, 0.011);
  add('leg' + s, p(0.088, 0.9, 0), p(0.15, 0.51, 0.005), 0.095, 0.054, 0.024);
  add('leg' + s, p(0.112, 0.8, 0.026), p(0.135, 0.65, 0.024), 0.076, 0.062, 0.03);
  add('shin' + s, p(0.15, 0.51, 0.005), p(0.195, 0.1, -0.015), 0.052, 0.032, 0.024);
  add('shin' + s, p(0.158, 0.415, -0.020), p(0.172, 0.315, -0.020), 0.058, 0.045, 0.028);
  add('foot' + s, p(0.195, 0.068, -0.038), p(0.197, 0.07, -0.01), 0.037, 0.036, 0.02);
  add('foot' + s, p(0.197, 0.058, 0.0), p(0.21, 0.038, 0.128), 0.038, 0.027, 0.02);
}
// Head: sleek, aerodynamic Spider-Man masked head with smooth cranium, jawline, and subtle chin/nose bridge.
const HEAD = BONES.indexOf('head');
const skull = [
  { a: [0, 1.692, -0.016], b: [0, 1.718, -0.012], ra: 0.095, rb: 0.088, sz: 1.07 }, // cranium
  { a: [0, 1.662, 0.012], b: [0, 1.702, 0.004], ra: 0.078, rb: 0.088, sz: 1.0 },     // brow / temples
  { a: [0, 1.676, -0.044], b: [0, 1.708, -0.036], ra: 0.078, rb: 0.080, sz: 1.0 },  // back of skull
  { a: [0, 1.586, 0.054], b: [0, 1.652, 0.018], ra: 0.038, rb: 0.072, sz: 0.96 },   // jaw tapering to chin
  { a: [-0.032, 1.632, 0.016], b: [-0.016, 1.592, 0.044], ra: 0.044, rb: 0.032, sz: 0.95 }, // right jawline
  { a: [0.032, 1.632, 0.016], b: [0.016, 1.592, 0.044], ra: 0.044, rb: 0.032, sz: 0.95 },   // left jawline
  { a: [0, 1.652, 0.086], b: [0, 1.682, 0.076], ra: 0.015, rb: 0.014, sz: 1.15 },   // subtle masked nose bridge
  { a: [0, 1.522, -0.01], b: [0, 1.608, -0.014], ra: 0.056, rb: 0.062, sz: 0.98 }   // neck column
];

function cone(q, x, y, z) {
  const ax = q.a[0], ay = q.a[1], az = q.a[2], bx = q.b[0] - ax, by = q.b[1] - ay, bz = q.b[2] - az;
  const cz = az + bz * 0.5;
  const zz = cz + (z - cz) / q.sz;
  const px = x - ax, py = y - ay, pz = zz - az;
  let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - (q.ra + (q.rb - q.ra) * t)) * (q.sz < 1 ? q.sz : 1);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function headDist(x, y, z) {
  let d = 9;
  for (const q of skull) d = smin(d, cone(q, x, y, z), 0.032);
  return d;
}
function dist(x, y, z) {
  let d = 9;
  if (y < 1.62) for (const q of prims) {
    const c = cone(q, x, y, z);
    if (c < d + q.k) d = smin(d, c, q.k);
  }
  if (y > 1.36 && Math.abs(x) < 0.3) d = smin(d, headDist(x, y, z), 0.014);
  return d;
}

export function buildGeometry(cell = 0.009) {
  const min = [-0.69, -0.02, -0.25], size = [1.38, 1.86, 0.46];
  const n = size.map(s => Math.ceil(s / cell) + 1);
  const [nx, ny, nz] = n, sy = nx, szz = nx * ny;
  const grid = new Float32Array(nx * ny * nz);
  // Coarse pass first: empty blocks are skipped, which keeps start-up fast.
  const B = 6, reach = cell * B * 0.9 + 0.02;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const h = (B - 1) / 2;
    const c = dist(min[0] + (i + h) * cell, min[1] + (j + h) * cell, min[2] + (k + h) * cell);
    const skip = Math.abs(c) > reach * 1.7;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++)
      grid[ii + jj * sy + kk * szz] = skip ? c : dist(min[0] + ii * cell, min[1] + jj * cell, min[2] + kk * cell);
  }
  // Surface nets
  const ids = new Int32Array(grid.length).fill(-1), pos = [], idx = [];
  const corner = [0, 1, sy, sy + 1, szz, szz + 1, szz + sy, szz + sy + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * szz;
    let mask = 0;
    for (let c = 0; c < 8; c++) if (grid[o + corner[c]] < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of edges) {
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const va = grid[o + corner[a]], t = va / (va - grid[o + corner[b]]);
      x += (a & 1) + t * ((b & 1) - (a & 1));
      y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
      z += (a >> 2) + t * ((b >> 2) - (a >> 2)); m++;
    }
    ids[o] = pos.length / 3;
    pos.push(min[0] + (i + x / m) * cell, min[1] + (j + y / m) * cell, min[2] + (k + z / m) * cell);
  }
  const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * szz, s = grid[o] < 0;
    if (s !== grid[o + 1] < 0) quad(ids[o - sy - szz], ids[o - szz], ids[o], ids[o - sy], !s);
    if (s !== grid[o + sy] < 0) quad(ids[o - 1 - szz], ids[o - 1], ids[o], ids[o - szz], !s);
    if (s !== grid[o + szz] < 0) quad(ids[o - 1 - sy], ids[o - sy], ids[o], ids[o - 1], !s);
  }
  // Normals from the volume itself, plus bone weights from nearby body parts
  const count = pos.length / 3, nor = new Float32Array(pos.length), si = new Uint16Array(count * 4), sw = new Float32Array(count * 4);
  const e = 0.004, w = new Float64Array(BONES.length), near = new Float64Array(BONES.length);
  for (let v = 0; v < count; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    let a = dist(x + e, y, z) - dist(x - e, y, z), b = dist(x, y + e, z) - dist(x, y - e, z), c = dist(x, y, z + e) - dist(x, y, z - e);
    const l = Math.hypot(a, b, c) || 1;
    nor.set([a / l, b / l, c / l], v * 3);
    near.fill(9);
    for (const q of prims) near[q.bone] = Math.min(near[q.bone], cone(q, x, y, z));
    near[HEAD] = headDist(x, y, z);
    let best = 0;
    for (let q = 1; q < near.length; q++) if (near[q] < near[best]) best = q;
    for (let q = 0; q < near.length; q++) w[q] = Math.exp(-(near[q] - near[best]) / 0.014);
    // Hood and mask stay rigid; left and right limbs never pull on each other.
    if (y > 1.56 && Math.abs(x) < 0.2) { w.fill(0); w[HEAD] = 1; }
    for (let q = 0; q < w.length; q++) {
      const name = BONES[q], side = name.endsWith('L') ? 1 : name.endsWith('R') ? -1 : 0;
      if (side && side * x < 0) w[q] = 0;
    }
    let total = 0;
    for (let s = 0; s < 4; s++) {
      let m = 0;
      for (let q = 1; q < w.length; q++) if (w[q] > w[m]) m = q;
      si[v * 4 + s] = m; sw[v * 4 + s] = w[m]; total += w[m]; w[m] = 0;
    }
    for (let s = 0; s < 4; s++) sw[v * 4 + s] /= total;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}

export function buildSkeleton() {
  const bones = {}, list = [];
  for (const name of BONES) {
    const b = new THREE.Bone(); b.name = name;
    const parent = JOINTS[name][0], p = at(name);
    if (parent) { p.sub(at(parent)); bones[parent].add(b); }
    b.position.copy(p); bones[name] = b; list.push(b);
  }
  return { bones, list, root: bones.hips };
}
