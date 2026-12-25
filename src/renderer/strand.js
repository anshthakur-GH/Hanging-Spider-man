import * as THREE from './three.js';

const SEG = 90;
// A flat ribbon whose shader draws twisted silk fibres.
function ribbon(width, twist, scene, order) {
  const g = new THREE.BufferGeometry(), n = SEG + 1;
  const pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [];
  for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uW: { value: width }, uTwist: { value: twist }, uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec2 vUv;uniform float uW,uTwist,uTime,uFade;
      void main(){
        float x=vUv.y*uW*.5,s=vUv.x,core=uW*.5-1.;     // px across, px along
        float px=fwidth(x);
        float thick=core*(.86+.14*sin(s*.071)*sin(s*.023+1.));
        float body=1.-smoothstep(thick-px,thick+px*.4,abs(x));
        float light=0.;
        for(int i=0;i<3;i++){                              // three plies wound round each other
          float a=s*uTwist+float(i)*2.0944,c=sin(a)*thick*.62;
          light=max(light,(1.-smoothstep(0.,thick*.62,abs(x-c)))*(.62+.38*cos(a)));
        }
        float fuzz=.5+.5*sin(s*2.7+x*5.)*sin(s*1.3-x*3.);
        float glint=pow(.5+.5*sin(s*.018-uTime*.7),14.)*.35;
        vec3 col=mix(vec3(.47,.53,.6),vec3(.97,.985,1.),clamp(light*.95+fuzz*.12,0.,1.))+glint;
        float edge=(1.-smoothstep(thick,uW*.5,abs(x)))*.38;   // soft dark edge keeps it visible on white
        float a=max(body*(.8+.2*light),edge);
        gl_FragColor=vec4(mix(vec3(.08,.11,.15),min(col,1.),body),a*uFade);
      }`
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
  return {
    mesh, m,
    draw(fn, w = width) {
      const p = []; let s = 0;
      for (let i = 0; i <= SEG; i++) p.push(fn(i / SEG));
      for (let i = 0; i <= SEG; i++) {
        const a = p[Math.max(0, i - 1)], b = p[Math.min(SEG, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        pos.set([p[i][0] - dy * w / 2, p[i][1] + dx * w / 2, 0, p[i][0] + dy * w / 2, p[i][1] - dx * w / 2, 0], i * 6);
        uv.set([s, -1, s, 1], i * 4);
      }
      g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
    }
  };
}

const ROOTS = [-20, -10, -2, 8, 17];
export class Strand {
  constructor(scene) {
    this.main = ribbon(4.2, 0.72, scene, 1);
    this.roots = ROOTS.map(() => ribbon(2.4, 1.1, scene, 0));
    this.tail = ribbon(3.2, 0.8, scene, 3);
    this.modes = [0, 0, 0]; this.modeVel = [0, 0, 0];   // standing waves along the line
    this.grow = 1; this.fade = 1; this.visible = true;
  }
  shoot() { this.grow = 0; this.modeVel = [260, -420, 520]; this.modes = [0, 0, 0]; }
  pluck(v) { this.modeVel[0] += v; this.modeVel[1] -= v * 0.6; }
  // a = anchor on the screen edge, b = grip. y is up.
  update(dt, time, a, b, slack) {
    this.grow = Math.min(1, this.grow + dt / 0.13);
    const freq = [11, 21, 32];
    for (let i = 0; i < 3; i++) {
      this.modeVel[i] -= this.modes[i] * freq[i] ** 2 * dt;
      this.modeVel[i] *= Math.exp(-(1.8 + i) * dt);
      this.modes[i] += this.modeVel[i] * dt;
    }
    let dx = a.x - b.x, dy = a.y - b.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    const breeze = Math.sin(time * 1.3) * 0.7, split = Math.min(18, len * 0.25), g = this.grow;
    const line = t => {                                   // 0 at the grip, 1 at the anchor
      const d = t * (len - split) * g, u = d / len, pi = Math.PI * u;
      const off = (this.modes[0] + breeze) * Math.sin(pi) + this.modes[1] * Math.sin(2 * pi) + this.modes[2] * Math.sin(3 * pi)
        + (1 - g) * 16 * Math.sin(u * 26);
      return [b.x + dx * d - dy * off, b.y + dy * d + dx * off - slack * Math.sin(pi)];
    };
    this.main.draw(line);
    const j = line(1), show = this.visible && g > 0.97;
    this.roots.forEach((r, i) => {
      r.mesh.visible = show;
      if (show) r.draw(t => [j[0] + (a.x + ROOTS[i] - j[0]) * t + Math.sin(t * 3.14) * ROOTS[i] * -0.16, j[1] + (a.y + 3 - j[1]) * t]);
    });
    // Loose end below the grip
    const sway = Math.sin(time * 2.1) * 2.5 + this.modes[0] * 0.4;
    this.tail.draw(t => [b.x - dx * 14 * t + Math.sin(t * 2.6) * (3 + sway * 0.6), b.y - dy * 14 * t]);
    this.main.mesh.visible = this.tail.mesh.visible = this.visible;
    for (const r of [this.main, this.tail, ...this.roots]) { r.m.uniforms.uTime.value = time; r.m.uniforms.uFade.value = this.fade; }
  }
}

// Two orange hood tails with simple cloth physics.
export class Tails {
  constructor(scene) {
    this.mat = new THREE.MeshStandardMaterial({ color: 0xd4641a, roughness: 0.65, side: THREE.DoubleSide, emissive: 0x3a1500 });
    this.t = [-1, 1].map(side => {
      const N = 11, pts = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), o: new THREE.Vector3() }));
      const g = new THREE.BufferGeometry(), idx = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
      for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      const mesh = new THREE.Mesh(g, this.mat); mesh.frustumCulled = false; scene.add(mesh);
      return { side, pts, g, N };
    });
    this.fresh = true;
  }
  update(dt, time, hero) {
    const s = hero.scale, seg = s * 0.058, d = new THREE.Vector3();
    for (const t of this.t) {
      const side = new THREE.Vector3(t.side * 0.03 * s, 0, 0).applyQuaternion(hero.group.quaternion);
      const root = hero.nape.clone().add(side);
      if (this.fresh) t.pts.forEach((q, i) => { q.p.copy(root); q.p.y -= i * seg; q.o.copy(q.p); });
      for (const q of t.pts) {
        d.copy(q.p).sub(q.o).multiplyScalar(Math.exp(-3.2 * dt)); q.o.copy(q.p); q.p.add(d);
        q.p.y -= 1100 * dt * dt;
        q.p.x += Math.sin(time * 1.9 + q.p.y * 0.05 + t.side) * 90 * dt * dt;
      }
      for (let k = 0; k < 8; k++) {
        t.pts[0].p.copy(root);
        for (let i = 1; i < t.N; i++) {
          const a = t.pts[i - 1].p, b = t.pts[i].p; d.copy(b).sub(a);
          const l = d.length() || 1; d.multiplyScalar((l - seg) / l);
          if (i === 1) b.sub(d); else { a.addScaledVector(d, 0.5); b.addScaledVector(d, -0.5); }
          const r = s * 0.15; d.copy(b).sub(hero.head); const h = d.length();
          if (h < r) b.addScaledVector(d, (r - h) / (h || 1));
        }
      }
      const pos = t.g.attributes.position, across = new THREE.Vector3(1, 0, 0.25).applyQuaternion(hero.group.quaternion);
      t.pts.forEach((q, i) => {
        const u = i / (t.N - 1), w = s * 0.026 * (1 - 0.25 * u) * (i === t.N - 1 ? 0.35 : 1);
        pos.setXYZ(i * 2, q.p.x - across.x * w, q.p.y - across.y * w, q.p.z - across.z * w);
        pos.setXYZ(i * 2 + 1, q.p.x + across.x * w, q.p.y + across.y * w, q.p.z + across.z * w);
      });
      pos.needsUpdate = true; t.g.computeVertexNormals();
    }
    this.fresh = false;
  }
}
