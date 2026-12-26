import * as THREE from './three.js';

// A flat ribbon whose shader draws twisted silk fibres.
function ribbon(width, twist, scene, order, SEG = 90) {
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
    this.grow = Math.min(1, this.grow + dt / 0.26);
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

// A silk line thrown from the hand. It flies out, sticks with a small burst of threads, then falls away.
export class ThrownLine {
  constructor(scene) {
    this.line = ribbon(3.2, 0.8, scene, 4, 48);
    this.burst = Array.from({ length: 6 }, () => ribbon(2.2, 1.1, scene, 4, 6));
    this.active = false; this.hide();
  }
  hide() { this.active = false; this.line.mesh.visible = false; for (const r of this.burst) r.mesh.visible = false; }
  fire(x, y, delay, miss = false) {                      // a miss never sticks, it just drops
    Object.assign(this, { active: true, miss, x, y, t: -delay, stay: miss ? 0.03 : 0.5 + Math.random() * 0.9, bend: (Math.random() - 0.5) * 50, from: null });
    this.rays = this.burst.map((_, i) => [i / 6 * Math.PI * 2 + Math.random() * 0.7, 7 + Math.random() * 9]);
  }
  update(dt, hand) {
    if (!this.active) return;
    this.t += dt;
    if (this.t < 0) return;
    const { x, y, t } = this, far = Math.hypot(x - hand.x, y - hand.y), fly = Math.max(0.16, far / 1700), g = Math.min(1, t / fly);
    const loose = Math.max(0, t - fly - this.stay), fade = Math.max(0, 1 - loose / 0.7);
    if (!loose || !this.from) this.from = { x: hand.x, y: hand.y };       // held until it is let go
    if (!fade) { this.hide(); return; }
    const a = this.from, ay = a.y - loose * loose * 420, dx = x - a.x, dy = y - (this.miss ? loose * loose * 700 : 0) - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    this.line.mesh.visible = true;
    this.line.draw(u => {
      const d = u * g, off = this.bend * Math.sin(Math.PI * u) * (1 - g * 0.8) + (1 - g) * 11 * Math.sin(u * 24 + t * 30) * u, sag = Math.sin(Math.PI * d) * (4 + loose * 90);
      return [a.x + dx * d + nx * off, ay + dy * d + ny * off - sag];
    });
    this.burst.forEach((r, i) => {
      const open = Math.min(1, Math.max(0, (t - fly) / 0.12)), [ang, l] = this.rays[i];
      r.mesh.visible = open > 0 && !this.miss;
      if (r.mesh.visible) r.draw(u => [x + Math.cos(ang + u * 0.3) * l * u * open, y + Math.sin(ang + u * 0.3) * l * u * open]);
    });
    for (const r of [this.line, ...this.burst]) { r.m.uniforms.uFade.value = fade; r.m.uniforms.uTime.value = t; }
  }
}

// A little silk hammock slung from the top edge. Some threads pass behind the sleeper and some in front.
export class Hammock {
  constructor(scene) {
    this.g = 0; this.x = this.y = 0; this.half = 124;
    this.long = Array.from({ length: 9 }, (_, i) => { const r = ribbon(2.1, 0.9, scene, i > 4 ? 5 : 0, 40); r.mesh.position.z = i > 4 ? 90 : -90; return r; });
    this.cross = Array.from({ length: 11 }, () => { const r = ribbon(1.9, 1.1, scene, 5, 6); r.mesh.position.z = 90; return r; });
    this.show(false);
  }
  show(v) { for (const r of [...this.long, ...this.cross]) r.mesh.visible = v; }
  update(dt, time, on, x, y) {
    if (on) { this.x = x; this.y = y; }
    this.g = Math.max(0, Math.min(1, this.g + (on ? dt / 0.9 : -dt / 0.7)));
    this.show(this.g > 0); if (!this.g) return;
    const { x: cx, half, g } = this, deep = -this.y, e = g * g * (3 - 2 * g);
    const at = (s, t) => {                               // s: -1 back to 1 front, t: 0 to 1 along
      const u = 2 * t - 1, bowl = Math.pow(1 - u * u, 0.72), depth = (s > 0.1 ? deep + 2 - s * 13 : deep + 5) * e;
      return [cx + u * half + s * 11 * (1 - bowl) + Math.sin(time * 0.8) * 3 * bowl, 2 - depth * bowl];   // threads fan out along the edge
    };
    this.long.forEach((r, i) => r.draw(t => at(i / 4 - 1, t)));
    this.cross.forEach((r, i) => { const t = 0.24 + i * 0.052; r.draw(u => at(0.25 + u * 0.75, t)); });
    for (const r of [...this.long, ...this.cross]) { r.m.uniforms.uFade.value = 0.8 * (on ? 1 : g); r.m.uniforms.uTime.value = time; }
  }
}

// A silk ring that unwinds as the focus timer runs down
export class TimerRing {
  constructor(scene) {
    this.track = ribbon(2.2, 1.1, scene, 6, 48); this.left = ribbon(5, 0.7, scene, 7, 64);
    for (const r of [this.track, this.left]) { r.mesh.position.z = 120; r.mesh.visible = false; }
    this.x = this.y = null;
  }
  update(dt, x, y, part) {
    const on = part > 0; this.track.mesh.visible = this.left.mesh.visible = on;
    if (!on) { this.x = null; return; }
    const k = this.x === null ? 1 : 1 - Math.exp(-7 * dt); this.x += (x - this.x) * k; this.y += (y - this.y) * k;
    const R = 14, arc = (from, to) => t => { const a = Math.PI / 2 - (from + (to - from) * t) * 2 * Math.PI; return [this.x + Math.cos(a) * R, this.y + Math.sin(a) * R]; };
    this.track.m.uniforms.uFade.value = 0.35; this.track.draw(arc(0, 1)); this.left.draw(arc(0, Math.max(0.01, part)));
  }
}
