import * as THREE from './three.js';
import { buildGeometry, buildSkeleton, REST_DIR } from './body.js';
import { buildSuit } from './suit.js';
import { POSES, GESTURES } from './poses.js';

const LIMBS = Object.keys(REST_DIR);
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const smooth = t => t * t * (3 - 2 * t);

export class Hero {
  constructor() {
    const sk = buildSkeleton();
    this.bones = sk.bones;
    this.group = new THREE.Group();
    this.mesh = new THREE.SkinnedMesh(buildGeometry(), buildSuit());
    this.mesh.frustumCulled = false;
    this.mesh.add(sk.root);
    this.group.add(this.mesh);
    this.group.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(sk.list));
    this.pose = 'folded';
    this.cur = {}; this.vel = {};
    for (const k of [...LIMBS, 'torso', 'head']) { this.cur[k] = new THREE.Vector3(...POSES.folded[k]); this.vel[k] = new THREE.Vector3(); }
    this.yaw = 0; this.yawVel = 0; this.yawTarget = 0;
    this.roll = 1; this.rollTarget = 1;   // half turns: 1 = upside down, 0 = upright
    this.grip = 'foot'; this.weight = { foot: 1, hand: 0, knees: 0, seat: 0, wall: 0, floor: 0, lie: 0 };   // which part touches the strand or surface
    this.spin = 0; this.spinTarget = 0;   // mid-air somersault, turned about the body's centre
    this.climb = 0; this.stride = 0; this.headTurn = 0; this.tempo = 1;
    this.gesture = null; this.gestureTime = 0;   // arm movement layered over the pose
    this.reach = null;                           // screen point the left arm is throwing a line at
    this.look = { x: 0, y: 0, w: 0 };            // where the head turns, and how strongly
    this.asleep = false; this.awake = 1;
    this.palm = new THREE.Vector3();
    this.lean = 0; this.time = 0; this.scale = 72;
    this.head = new THREE.Vector3(); this.feet = new THREE.Vector3(); this.centre = new THREE.Vector3();
  }
  setPose(name) { this.pose = name; }
  hold(grip, roll, pose) { this.grip = grip; this.rollTarget = roll; this.pose = pose; }
  snap() {                                 // finish every transition at once
    for (const k in this.weight) this.weight[k] = k === this.grip ? 1 : 0;
    this.roll = this.rollTarget; this.spin = this.spinTarget = 0;
    for (const k in this.cur) { this.cur[k].set(...POSES[this.pose][k]); this.vel[k].set(0, 0, 0); }
  }
  gesticulate(name, sec) { this.gesture = name; this.gestureTime = 0; this.gestureEnd = sec; }
  throwAt(x, y, sec = 0.9) { this.reach = { x, y, left: sec }; }
  somersault(dir) { this.spin = 0; this.spinTarget = dir * 2 * Math.PI; }
  get settled() { return this.roll === this.rollTarget && this.weight[this.grip] === 1 && !this.spinTarget; }
  update(dt, x, y, angle, energy) {
    this.time += dt;
    const t = this.time, P = POSES[this.pose], c = this.cur;
    let gest = null, shift = null;
    if (this.gesture) {
      this.gestureTime += dt;
      if (this.gestureTime > this.gestureEnd) this.gesture = null;
      else { gest = GESTURES[this.gesture]; shift = gest.move(this.gestureTime); }
    }
    if (this.reach && (this.reach.left -= dt) < 0) this.reach = null;
    for (const k in c) {                       // each limb is a small spring, so moves overlap naturally
      v1.set(...P[k]);
      const busy = k.endsWith('R') && this.grip === 'hand';     // never let go of the strand to gesture
      if (gest && gest[k] && !busy) { v1.set(...gest[k]); if (shift[k]) v1.add(v3.set(...shift[k])); }
      if (this.reach && (k === 'armL' || k === 'foreL' || k === 'handL'))
        v1.set(this.reach.x - this.centre.x, this.reach.y - this.centre.y, 0).normalize().setZ(0.25).applyQuaternion(q1.copy(this.group.quaternion).invert());
      if (k === 'head') v1.x += Math.sin(t * 0.7) * 0.03, v1.y += Math.sin(t * 0.43) * 0.1;
      if (k === 'torso') v1.x += this.asleep ? Math.sin(t * 1.3) * 0.07 : Math.sin(t * 1.5) * 0.018;   // slow, deep breaths when asleep
      if (this.pose === 'wave' && k === 'foreL' && !gest && !this.reach) v1.x += Math.sin(t * 9) * 0.55;
      if (this.pose === 'relaxed' && k.startsWith('fore')) v1.x += Math.sin(t * 1.1 + (k === 'foreL' ? 0 : 1)) * 0.08;
      if (k.startsWith('shin') || k.startsWith('fore')) v1.z += Math.sin(t * 2.3 + k.length) * 0.05 * energy;
      if (this.pose === 'sit' && k.startsWith('shin')) v1.z += Math.sin(t * 2.2 + (k === 'shinL' ? 0 : 2.4)) * 0.28;
      if (this.pose === 'climb') {          // opposite hand and foot reach together
        const w = Math.sin(this.climb) * (k.endsWith('L') ? 1 : -1);
        if (k.startsWith('arm')) v1.y += w * 0.35;
        if (k.startsWith('leg')) v1.y -= w * 0.28;
      }
      if (this.pose === 'walk') {
        const w = Math.sin(this.stride + (k.endsWith('L') ? 0 : Math.PI)), lift = Math.max(0, Math.cos(this.stride + (k.endsWith('L') ? 0 : Math.PI)));
        if (k.startsWith('leg')) v1.z += w * 0.42 + lift * 0.12;
        if (k.startsWith('shin')) v1.z -= lift * 0.6 - w * 0.12;
        if (k.startsWith('arm') && !(gest && gest[k])) v1.z -= w * 0.4;
      }
      if (this.pose === 'flail' && !(this.reach && k.endsWith('L')) && k !== 'torso' && k !== 'head') {
        const p = t * 13 + (k.endsWith('L') ? 0 : 2.2) + (k.startsWith('fore') ? 0.8 : 0);
        v1.y += Math.sin(p) * 0.35; v1.z += Math.cos(p) * 0.35;
      }
      if (k === 'head') v1.y += this.headTurn;
      if (k === 'head' && this.look.w > 0.01) {
        v2.set(this.look.x - this.head.x, this.look.y - this.head.y, this.scale * 2).applyQuaternion(q1.copy(this.group.quaternion).invert());
        const yaw = Math.atan2(v2.x, v2.z), pitch = -Math.atan2(v2.y, Math.hypot(v2.x, v2.z));
        const w = this.look.w * (Math.abs(yaw) > 2 ? 0 : 1);          // cannot look straight behind
        v1.x += (Math.max(-0.65, Math.min(0.65, pitch)) - v1.x) * w; v1.y += (Math.max(-1.05, Math.min(1.05, yaw)) - v1.y) * w;
      }
      const stiff = k.startsWith('arm') || k.startsWith('leg') ? 95 : 70;
      this.vel[k].addScaledVector(v1.sub(c[k]), stiff * dt).multiplyScalar(Math.exp(-13 * dt));
      c[k].addScaledVector(this.vel[k], dt);
    }
    this.awake += ((this.asleep ? 0.14 : 1) - this.awake) * (1 - Math.exp(-3 * dt)); this.mesh.material.userData.awake.value = this.awake;
    this.yawVel += (this.yawTarget - this.yaw) * 7 * dt; this.yawVel *= Math.exp(-3.6 * dt);
    this.yaw += this.yawVel * dt;
    const move = (a, b, r) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), r);
    this.roll = move(this.roll, this.rollTarget, dt / 0.5);
    for (const k in this.weight) this.weight[k] = move(this.weight[k], k === this.grip ? 1 : 0, dt / 0.42);
    if (this.spinTarget) { this.spin = move(this.spin, this.spinTarget, dt * this.tempo * 2 * Math.PI / 0.58); if (this.spin === this.spinTarget) this.spin = this.spinTarget = 0; }
    this.lean += (angle - this.lean) * (1 - Math.exp(-14 * dt));

    const f = smooth(this.roll), b = this.bones, g = this.group;
    g.quaternion.setFromAxisAngle(Z, this.lean + Math.PI * f).multiply(q1.setFromAxisAngle(Y, this.yaw * (f > 0.5 ? -1 : 1)));
    g.scale.setScalar(this.scale);
    g.position.set(0, 0, 0);

    // Everything below is solved in the hero's own frame.
    const part = 1 / 3;
    q1.setFromEuler(new THREE.Euler(c.torso.x * part, c.torso.y * part, c.torso.z * part));
    b.spine.quaternion.copy(q1); b.chest.quaternion.copy(q1).multiply(q1);
    b.head.quaternion.setFromEuler(new THREE.Euler(c.head.x, c.head.y, c.head.z));
    const chest = b.spine.quaternion.clone().multiply(b.chest.quaternion), world = { hips: new THREE.Quaternion(), chest };
    for (const s of ['L', 'R']) {
      let parent = chest;
      for (const n of ['arm', 'fore', 'hand']) parent = this.aim(n + s, parent, world);
      parent = world.hips;
      for (const n of ['leg', 'shin', 'foot']) parent = this.aim(n + s, parent, world);
    }
    // Place the body so the gripping hand or wrapped ankle sits exactly on the end of the strand.
    g.updateMatrixWorld(true);
    v1.set(0, 0, 0); let total = 0;
    for (const k in this.weight) if (this.weight[k] > 0) { v1.addScaledVector(this.contact(k), this.weight[k]); total += this.weight[k]; }
    v1.divideScalar(total || 1);
    g.position.set(x - v1.x, y - v1.y, -v1.z);
    g.updateMatrixWorld(true);
    if (this.spin) {
      b.spine.getWorldPosition(v2); q1.setFromAxisAngle(Z, this.spin);
      g.quaternion.premultiply(q1); g.position.sub(v2).applyQuaternion(q1).add(v2); g.updateMatrixWorld(true);
    }
    b.head.localToWorld(this.head.set(0, 0.17, 0));
    b.shinL.localToWorld(this.feet.set(0, -0.2, 0));
    b.handL.localToWorld(this.palm.set(0.045, -0.045, 0.012));
    b.spine.getWorldPosition(this.centre);
  }
  // Where a given body part currently is, in world space
  contact(kind) {
    const b = this.bones, out = v3.set(0, 0, 0), add = (bone, x, y, z, w) => out.addScaledVector(b[bone].localToWorld(v2.set(x, y, z)), w);
    if (kind === 'hand') add('handR', -0.045, -0.045, 0.012, 1);
    else if (kind === 'foot') add('footR', 0, 0.03, 0, 1);
    else if (kind === 'lie') add('spine', 0, 0, -0.09, 1);
    else if (kind === 'seat') add('hips', 0, -0.095, -0.03, 1);
    else if (kind === 'knees') { add('shinL', 0, 0, 0, 0.5); add('shinR', 0, 0, 0, 0.5); }
    else if (kind === 'wall') for (const n of ['handL', 'handR', 'footL', 'footR']) add(n, 0, -0.03, 0.03, 0.25);
    else {                                   // floor: whichever foot or knee is lowest
      let low = Infinity;
      for (const [n, x, y, z, r] of [['footL', 0.002, -0.03, -0.02, 0.037], ['footR', 0.002, -0.03, -0.02, 0.037], ['footL', 0.015, -0.062, 0.14, 0.028], ['footR', -0.015, -0.062, 0.14, 0.028], ['shinL', 0, 0, 0, 0.055], ['shinR', 0, 0, 0, 0.055]])
        low = Math.min(low, b[n].localToWorld(v2.set(x, y, z)).y - r * this.scale);
      add('hips', 0, 0, 0, 1); out.y = low;
    }
    return out;
  }
  // Switch grip instantly without the body jumping; returns the new contact point
  regrip(kind) {
    const p = this.contact(kind).clone(); this.grip = kind;
    for (const k in this.weight) this.weight[k] = k === kind ? 1 : 0;
    return p;
  }
  aim(name, parent, world) {
    const w = new THREE.Quaternion().setFromUnitVectors(REST_DIR[name], v3.copy(this.cur[name]).normalize());
    this.bones[name].quaternion.copy(q2.copy(parent).invert()).multiply(w);
    return world[name] = w;
  }
  hit(x, y, reach = 0.3) {
    const s = this.scale, pts = [this.head, this.centre, this.feet];
    for (let i = 0; i < 2; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < s * reach) return true;
    }
    return false;
  }
}
