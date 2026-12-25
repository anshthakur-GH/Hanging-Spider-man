import * as THREE from './three.js';
import { buildGeometry, buildSkeleton, REST_DIR } from './body.js';
import { buildSuit } from './suit.js';
import { POSES } from './poses.js';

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
    this.flip = 1; this.flipTarget = 1;   // 1 = hanging upside down by the ankle, 0 = upright by the hand
    this.lean = 0; this.time = 0; this.scale = 72;
    this.head = new THREE.Vector3(); this.feet = new THREE.Vector3(); this.nape = new THREE.Vector3(); this.centre = new THREE.Vector3();
  }
  setPose(name) { this.pose = name; }
  update(dt, x, y, angle, energy) {
    this.time += dt;
    const t = this.time, P = POSES[this.pose], c = this.cur;
    for (const k in c) {                       // each limb is a small spring, so moves overlap naturally
      v1.set(...P[k]);
      if (k === 'head') v1.x += Math.sin(t * 0.7) * 0.03, v1.y += Math.sin(t * 0.43) * 0.1;
      if (k === 'torso') v1.x += Math.sin(t * 1.5) * 0.018;
      if (this.pose === 'wave' && k === 'foreL') v1.x += Math.sin(t * 9) * 0.55;
      if (this.pose === 'relaxed' && k.startsWith('fore')) v1.x += Math.sin(t * 1.1 + (k === 'foreL' ? 0 : 1)) * 0.08;
      if (k.startsWith('shin') || k.startsWith('fore')) v1.z += Math.sin(t * 2.3 + k.length) * 0.05 * energy;
      const stiff = k.startsWith('arm') || k.startsWith('leg') ? 95 : 70;
      this.vel[k].addScaledVector(v1.sub(c[k]), stiff * dt).multiplyScalar(Math.exp(-13 * dt));
      c[k].addScaledVector(this.vel[k], dt);
    }
    this.yawVel += (this.yawTarget - this.yaw) * 7 * dt; this.yawVel *= Math.exp(-3.6 * dt);
    this.yaw += this.yawVel * dt;
    const df = this.flipTarget - this.flip;
    this.flip += Math.sign(df) * Math.min(Math.abs(df), dt / 0.62);
    this.lean += (angle - this.lean) * (1 - Math.exp(-14 * dt));

    const f = smooth(this.flip), b = this.bones, g = this.group;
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
    b.handR.localToWorld(v1.set(-0.045, -0.045, 0.012));
    b.footR.localToWorld(v2.set(0, 0.03, 0));
    v1.lerp(v2, f);
    g.position.set(x - v1.x, y - v1.y, -v1.z);
    g.updateMatrixWorld(true);
    b.head.localToWorld(this.head.set(0, 0.17, 0));
    b.shinL.localToWorld(this.feet.set(0, -0.2, 0));
    b.head.localToWorld(this.nape.set(0, 0.0, -0.075));
    b.spine.getWorldPosition(this.centre);
  }
  aim(name, parent, world) {
    const w = new THREE.Quaternion().setFromUnitVectors(REST_DIR[name], v3.copy(this.cur[name]).normalize());
    this.bones[name].quaternion.copy(q2.copy(parent).invert()).multiply(w);
    return world[name] = w;
  }
  hit(x, y) {
    const s = this.scale, pts = [this.head, this.centre, this.feet];
    for (let i = 0; i < 2; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < s * 0.21) return true;
    }
    return false;
  }
}
