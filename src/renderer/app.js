import * as THREE from './three.js';
import { Hero } from './hero.js';
import { Strand, ThrownLine, Hammock, TimerRing } from './strand.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
renderer.setClearColor(0, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 0, -1, 0.1, 4000);
cam.position.z = 2000;
let W = 0, H = 0;
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setPixelRatio(devicePixelRatio); renderer.setSize(W, H, false);
  cam.right = W; cam.bottom = -H; cam.updateProjectionMatrix();
}
resize();
addEventListener('resize', () => { const w = W, h = H; resize(); if (mode !== 'away' && (w !== W || h !== H)) { drag = null; hero.hold('foot', 1, 'relaxed'); unpark(); mouse.x = -1e4; begin(); } });

// Studio lighting: a small generated environment plus a key and two rim lights
const studio = new THREE.Scene();
studio.background = new THREE.Color(0x26313a);
for (const [x, y, z, c, i, s] of [[0, 9, 4, 0xffffff, 7, 7], [-9, 2, 3, 0x9fd8ff, 4, 5], [8, 0, -5, 0xffc890, 5, 5]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
}
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio, 0.04).texture;
scene.environmentIntensity = 0.9;
for (const [c, i, x, y, z] of [[0xfff3e2, 2.9, -0.7, 1, 1.4], [0x7fdcff, 2.4, 1, 0.5, -0.8], [0xffb070, 1.6, -1, -0.4, -0.6]]) {
  const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l);
}

const hero = new Hero();
scene.add(hero.group);
const strand = new Strand(scene), oldStrand = new Strand(scene), lines = [0, 1, 2, 3].map(() => new ThrownLine(scene)), hammock = new Hammock(scene), ring = new TimerRing(scene);
oldStrand.visible = false;

// Soft shadow: the silhouette is drawn small, blurred, and placed behind the hero
const SH = 128, shadowRT = new THREE.WebGLRenderTarget(SH, SH), shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000);
const flat = new THREE.MeshBasicMaterial({ color: 0 });
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, uniforms: { t: { value: shadowRT.texture } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D t;void main(){float a=0.;
    for(int i=0;i<24;i++){float f=float(i),r=sqrt((f+.5)/24.)*.035;a+=texture2D(t,u+r*vec2(cos(f*2.4),sin(f*2.4))).a;}
    gl_FragColor=vec4(0.,0.,0.,a/24.*.24);}`
}));
shadow.renderOrder = -1; scene.add(shadow);

const state = { size: 98, activity: 'normal', paused: false, inset: 0, sides: {}, naps: true, cursor: true };
const PACE = { calm: 2, normal: 1, restless: 0.45 };
const G = 1900;
const body = { x: 0, y: 0, vx: 0, vy: 0 };           // grip point; y is up, 0 is the top of the screen
const anchor = { x: 0, y: 0 }, oldAnchor = { x: 0, y: 0 }, oldGrip = { x: 0, y: 0 };
let len = 0, want = 0, attached = true, mode = 'hang', time = 0, wait = 0, dir = 1, goal = 0, drag = null, airTime = 0;
const rest = () => Math.min(H * 0.13, 140);          // short strand
let perch = null, plan = null, leap = null, crawl = 0, moves = 0, win = null;   // win = the window in front, if it can be sat on
const rnd = (a, b) => a + Math.random() * (b - a);
const every = (a, b) => rnd(a, b) * PACE[state.activity];
const nearest = a => a + Math.round((hero.yaw - a) / (2 * Math.PI)) * 2 * Math.PI;

function begin() {
  anchor.x = body.x = W * 0.8; anchor.y = 0; body.y = -12; len = 5; want = rest(); mode = 'hang'; wait = 3;
  strand.pluck(80);
}
begin();

// ---- gestures and thrown silk ----
let tempo = 1, tripTempo = 0.7, gestureWait = 2, thrown = 0, gestured = 0, release = 0.5, topSpeed = 560;
const GESTURE_NAMES = ['wave', 'salute', 'point', 'shrug', 'beckon', 'cheer', 'think'];
let lastGesture = '';
function gesture() {
  const pick = GESTURE_NAMES.filter(n => n !== lastGesture);
  lastGesture = pick[Math.floor(Math.random() * pick.length)]; gestured++;
  if (mode === 'hang') hero.yawTarget = nearest(rnd(-0.35, 0.35));     // face the viewer
  hero.gesticulate(lastGesture, rnd(1.7, 2.8));
}
function throwLine(x, y, delay = 0.22, miss = false) {
  const l = lines.find(q => !q.active); if (!l) return;
  hero.gesture = null; hero.throwAt(x, y, delay + 0.7); l.fire(x, y, delay, miss); thrown++;
}
function throwAnywhere(ahead) {
  const r = Math.random(); let x, y;
  if (r < 0.35) { x = rnd(W * 0.05, W * 0.95); y = -3; }                    // top edge
  else if (r < 0.6) { x = Math.random() < 0.5 ? 3 : W - 3; y = -rnd(H * 0.1, H * 0.7); }   // side edge
  else { const a = rnd(0, 2 * Math.PI), d = rnd(170, 420); x = body.x + Math.cos(a) * d; y = body.y + Math.sin(a) * d; }   // sticks to the glass
  if (ahead) x = body.x + dir * rnd(140, 420);
  x = Math.min(W - 3, Math.max(3, x)); y = Math.min(-3, Math.max(-H + 60, y));
  if (Math.hypot(x - body.x, y - body.y) > 90) throwLine(x, y);
}
function gestureStep(dt) {
  gestureWait -= dt * (1 - 0.5 * quiet);
  if (gestureWait > 0 || drag || napping() || sulk > 0) return;
  if (focus) { gestureWait = 5; return; }               // no fidgeting while the user concentrates
  if (mode === 'travel') { if (attached && quiet < 0.5 && Math.random() < 0.6) throwAnywhere(true); gestureWait = rnd(0.7, 2); }
  else if (mode === 'hang' || mode === 'rest' || (mode === 'floor' && phase === 'idle')) {
    if (mode === 'rest' && perch.kind === 'wall') { gestureWait = 1; return; }    // both hands are busy climbing
    if (quiet > 0.5 || Math.random() < 0.62) gesture(); else throwAnywhere(false);
    gestureWait = every(2.2, 5);
  }
}

// ---- strand ----
function letGo() {
  if (!attached) return;
  Object.assign(oldAnchor, anchor); Object.assign(oldGrip, body);
  oldStrand.visible = true; oldStrand.fade = 1; oldStrand.grow = 1; oldStrand.modes = [...strand.modes]; oldStrand.modeVel = [180, -200, 90];
  attached = false; strand.visible = false;
}
function attach(x) {
  anchor.x = Math.min(W - 30, Math.max(30, x)); anchor.y = 0;
  len = Math.hypot(anchor.x - body.x, body.y); want = Math.max(rest(), Math.min(len, H * rnd(0.17, 0.3)));
  release = rnd(0.32, 0.62); topSpeed = rnd(430, 640);
  attached = true; strand.visible = true; strand.shoot();
}

// ---- travelling ----
let flipping = false;
function fly(up) {
  letGo(); airTime = 0; hero.hold('hand', 0, 'fly');
  flipping = !missNext && body.y < -170 && Math.random() < 0.45;
  body.vy = Math.max(body.vy, flipping ? 640 : up);
  if (flipping) hero.somersault(-dir);
}
function travelTo(x, then = null) {
  goal = Math.min(W - 60, Math.max(60, x)); dir = goal > body.x ? 1 : -1; plan = then; moves = 0; crawl = 0; hero.headTurn = 0;
  const mood = Math.random();                           // every trip has its own pace: lazy, easy or brisk
  tripTempo = mood < 0.35 ? rnd(0.45, 0.56) : mood < 0.8 ? rnd(0.56, 0.72) : rnd(0.74, 0.86);
  hero.gesture = null;
  hero.yawTarget = nearest(Math.PI - dir * rnd(0.5, 1));       // back mostly to the viewer, angled along the swing
  if (mode === 'rest') {
    const from = perch; perch = null; mode = 'travel'; body.vx = dir * 380; body.vy = 0; fly(from.kind === 'knees' || from.kind === 'nap' ? 0 : from.kind === 'side' ? 220 : 480);
  } else { mode = 'ready'; wait = rnd(0.75, 1.1); hero.hold('hand', 0, 'swing'); throwLine(Math.min(W - 30, Math.max(30, body.x + dir * W * rnd(0.1, 0.16))), -3, 0.3); }
}
function startSwing() {
  if (mode === 'floor') { stay = 0; if (phase !== 'aim') wait = 0; return; }
  if (drag || (mode !== 'hang' && mode !== 'rest')) return;
  missNext = quiet < 0.5 && Math.random() < 0.2; dive = 0;
  let x;
  if (Math.random() < 0.5) x = body.x > W / 2 ? W * rnd(0.1, 0.32) : W * rnd(0.68, 0.9);     // right across
  else do x = W * rnd(0.1, 0.9); while (Math.abs(x - body.x) < W * 0.2);                     // or anywhere
  travelTo(x);
}

// ---- sitting on an app until told to move ----
let parked = false, seat = null, asking = false;
let listWindows = room => window.desktop ? window.desktop.windows(room) : Promise.resolve([]);
const headroom = () => state.size * 0.56;
function unpark() { parked = false; seat = null; if (queued === 'app') queued = null; window.desktop?.track(0); }
async function sitOnApp() {
  if (drag || asking) return;
  parked = true; missNext = false;
  if (mode !== 'hang' && mode !== 'rest') { queued = 'app'; return; }    // finish the current move first
  asking = true;
  let list = [];
  try { list = await listWindows(headroom()); } finally { asking = false; }
  if (!parked || drag) return;
  if (mode !== 'hang' && mode !== 'rest') { queued = 'app'; return; }
  const others = list.filter(w => !(perch && perch.kind === 'app' && w.id === perch.id)), from = others.length ? others : list;
  if (!from.length) { unpark(); if (mode === 'rest') startSwing(); else hero.gesticulate('shrug', 2); return; }
  const w = from[Math.floor(Math.random() * from.length)], [a, b] = w.free[Math.floor(Math.random() * w.free.length)];
  const pad = Math.min(state.size * 0.5, (b - a) / 2), x = rnd(a + pad, b - pad);
  dive = 0; hero.gesture = null; seat = { id: w.id, x: w.x, y: w.y, w: w.w }; window.desktop?.track(w.id);
  const spot = { kind: 'app', id: w.id, dx: x - w.x, x, y: -Math.max(w.y, headroom()) };
  if (Math.abs(x - body.x) > W * 0.3) travelTo(x, spot); else jump(spot);
}
function roam() { stopFocus(); unpark(); if (mode === 'floor' || mode === 'hang' || mode === 'rest') startSwing(); }
// Where a window perch is right now, or null if that window is gone
function seatAt(spot) {
  if (spot.kind === 'app') {
    if (!seat || seat.id !== spot.id || seat.y > H - 40) return null;
    const dx = Math.min(spot.dx, Math.max(30, seat.w - 30));
    return { x: Math.min(W - 30, Math.max(30, seat.x + dx)), y: -Math.max(seat.y, headroom()) };
  }
  return win && win.id === spot.id && sittable() ? { x: win.x + spot.dx, y: -win.y } : null;
}

// ---- moving to another screen ----
let awayFor = 0;
function cross() {
  const open = Object.keys(state.sides); if (!open.length) return false;
  const side = open[Math.floor(Math.random() * open.length)], spot = { kind: 'cross', side };
  const edge = side === 'right' ? W - 120 : side === 'left' ? 120 : body.x;
  if (Math.abs(edge - body.x) > W * 0.15) travelTo(edge, spot); else jump(spot);
  return true;
}
function glide(x, y, sec, up, done) {
  leap = { x: body.x, y: body.y, t: 0, T: sec, up, done }; perch = { kind: 'cross', x, y }; mode = 'leap';
}
function leave(side) {
  letGo(); plan = null; hero.headTurn = 0; hero.hold('hand', 0, 'fly');
  const far = state.size * 1.7, sx = side === 'right' ? 1 : side === 'left' ? -1 : 0;
  if (sx) { dir = sx; hero.yawTarget = nearest(Math.PI - dir * 0.8); }
  glide(sx ? (sx > 0 ? W + far : -far) : body.x, side === 'up' ? far : side === 'down' ? -H - far : body.y - 20, side === 'down' ? 1.2 : 0.9, sx ? 45 : 0,
    () => { mode = 'away'; awayFor = 0; perch = null; window.desktop?.cross(side); });
}
function enter({ side, w, h }, tries = 0) {              // wait until the window has its new size, then come in from the far side
  if (side && (Math.abs(innerWidth - w) > 2 || Math.abs(innerHeight - h) > 2) && tries < 40) { setTimeout(() => enter({ side, w, h }, tries + 1), 16); return; }
  resize();
  const far = state.size * 1.7;
  if (!side || side === 'down') { hero.hold('foot', 1, 'relaxed'); attached = strand.visible = true; begin(); return; }
  if (side === 'up') { body.x = W / 2; body.y = -H - far; dir = 1; }
  else { dir = side === 'right' ? 1 : -1; body.x = dir > 0 ? -far : W + far; body.y = -rest() * 1.4; }
  glide(side === 'up' ? body.x : dir > 0 ? W * rnd(0.09, 0.16) : W * rnd(0.84, 0.91), side === 'up' ? -H * 0.55 : -rest() * 1.5, 1, side === 'up' ? 0 : 40, () => {
    perch = null; attach(body.x + dir * 60); want = rest() * rnd(0.8, 1.4); mode = 'settle'; wait = 0.8; hero.setPose('swing');
  });
}

// ---- the bottom of the screen ----
let phase = '', stay = 0, walk = 0, missNext = false, dive = 0, riseSpeed = 420, falls = 0;
const floorY = () => -(H - state.inset) + 1;             // top of the taskbar, or the very bottom
function lose() {                                        // the line falls short of the edge, and down they go
  throwLine(Math.min(W - 40, Math.max(40, body.x + dir * rnd(110, 230))), Math.min(-55, body.y + rnd(20, 90)), 0.05, true);
  Object.assign(body, (({ x, y }) => ({ x, y }))(hero.regrip('floor')));
  mode = 'fall'; missNext = false; plan = null; falls++;
  hero.hold('floor', 0, 'flail'); hero.yawTarget = nearest(dir * 0.5);
  if (body.y - floorY() > 420 && Math.random() < 0.5) hero.somersault(-dir);
}
function fallNow() {
  if (drag) return;
  if (mode === 'hang' || mode === 'rest') { startSwing(); missNext = true; }
}
function plunge() {                                      // slide down the strand, look around, zip back up
  dive = 1; want = -floorY() - state.size * 1.25 - rnd(0, H * 0.3); hero.setPose(Math.random() < 0.5 ? 'relaxed' : 'folded');
  hero.yawTarget = nearest(Math.random() < 0.6 ? 0 : Math.PI); wait = Math.max(0, want - len) / 430 + rnd(1.2, 3);
}
function floorStep(dt) {
  stay -= dt; body.y = floorY();
  if (phase === 'walk') {
    const s = Math.min(Math.abs(walk), 46 * dt); body.x += dir * s; walk -= dir * s; hero.stride += s * 7.4 / hero.scale;
    if (Math.abs(walk) < 0.5) wait = 0;
  }
  if (fireworks > 0 && Math.random() < dt * 1.6) {       // celebration: lines up and out in a fan
    const a = rnd(0.5, Math.PI - 0.5), l = lines.find(q => !q.active);
    if (l) { l.fire(body.x + Math.cos(a) * rnd(130, 250), body.y + 60 + Math.sin(a) * rnd(110, 240), 0); fireworks--; }
  }
  if (wait > 0) return;
  if (phase === 'land' && partying) { partying = false; phase = 'idle'; hero.setPose('stand'); hero.yawTarget = nearest(0); hero.gesticulate('cheer', 4.5); fireworks = 4; wait = 5; gestureWait = 6; return; }
  if (phase === 'land') { phase = 'idle'; hero.setPose('stand'); hero.yawTarget = nearest(0); hero.gesticulate('shrug', 1.9); wait = 2.3; gestureWait = 3; return; }
  if (phase === 'aim') {
    Object.assign(body, (({ x, y }) => ({ x, y }))(hero.regrip('hand')));
    attach(body.x + rnd(-120, 120)); want = rest() * rnd(0.8, 1.4); mode = 'rise'; phase = ''; riseSpeed = rnd(300, 520);
    hero.hold('hand', 0, 'rise'); hero.yawTarget = nearest(Math.random() < 0.5 ? 0.3 : Math.PI - 0.4); return;
  }
  if (stay < 0 || queued) { phase = 'aim'; hero.gesture = null; hero.setPose('aim'); hero.yawTarget = nearest(0.25); wait = 0.75; return; }
  if (phase !== 'walk' && Math.random() < 0.7) {
    const x = Math.min(W - 60, Math.max(60, body.x + (Math.random() < 0.5 ? -1 : 1) * rnd(70, 260)));
    walk = x - body.x; dir = walk > 0 ? 1 : -1; phase = 'walk'; hero.gesture = null; hero.setPose('walk'); hero.yawTarget = nearest(dir * 1.2); wait = 99;
  } else { phase = 'idle'; hero.setPose('stand'); hero.yawTarget = nearest(rnd(-0.3, 0.3)); gestureWait = Math.min(gestureWait, 0.4); wait = rnd(1.6, 3); }
}

// ---- resting on the monitor's edges or on a window ----
function sittable() { return win && win.y > 110 && win.y < H - 50 && win.w > 240 && Math.min(win.x + win.w, W) - Math.max(win.x, 0) > 200; }
let queued = null, lastSide = Math.random() < 0.5 ? 1 : -1;
function restOn(kind) {
  if (drag) return;
  if (mode !== 'hang' && mode !== 'rest') { queued = kind; return; }   // busy swinging: do it on arrival
  queued = null;
  if (kind === 'app') { sitOnApp(); return; }
  if (kind === 'nap') { goNap(); return; }
  if (kind === 'party') { party(); return; }
  if (kind === 'cross') { unpark(); cross(); return; }
  if (parked) unpark();
  let edge = 0;
  if (kind.startsWith('side')) { edge = kind === 'sideL' ? -1 : kind === 'sideR' ? 1 : -lastSide; lastSide = edge; kind = 'side'; }
  if (kind === 'window' && !sittable()) kind = 'knees';
  let x, y;
  if (kind === 'side') { const m = state.size * 0.035; x = edge > 0 ? W - m : m; y = -H * rnd(0.12, 0.7); }
  else if (kind === 'wall') { x = body.x > W / 2 ? W - state.size * 0.09 : state.size * 0.09; y = -H * rnd(0.2, 0.65); }
  else if (kind === 'knees') { x = Math.min(W - 90, Math.max(90, body.x + rnd(-220, 220))); y = -4; }
  else { const a = Math.max(win.x, 0) + 70, b = Math.min(win.x + win.w, W) - 70; x = Math.min(b, Math.max(a, body.x)); y = -win.y; }
  const spot = { kind, x, y, id: win && win.id, dx: win ? x - win.x : 0 };
  if (Math.abs(x - body.x) > W * 0.3) travelTo(x, spot); else jump(spot);
}
function jump(spot) {
  if (spot.kind === 'nap' && !mayNap && !spot.asked) return;
  if (spot.kind === 'cross') { leave(spot.side); return; }
  if (spot.kind === 'window' || spot.kind === 'app') {
    const at = seatAt(spot);
    if (!at) { if (parked) queued = 'app'; return; }
    Object.assign(spot, at);
  }
  letGo(); mode = 'leap'; perch = spot; plan = null;
  const far = Math.hypot(spot.x - body.x, spot.y - body.y);
  leap = { x: body.x, y: body.y, t: 0, T: Math.min(1.8, Math.max(0.65, far / rnd(300, 480))), up: spot.kind === 'knees' ? 0 : Math.min(90, -body.y * 0.5) };
  dir = spot.x > body.x ? 1 : -1; hero.headTurn = 0;
  const wall = spot.x > W / 2 ? 1 : -1;
  if (spot.kind === 'wall') { hero.hold('wall', 0, 'climb'); hero.yawTarget = nearest(wall * (Math.PI / 2 + 0.12)); }
  if (spot.kind === 'side') { hero.hold('knees', 1, 'side'); hero.yawTarget = nearest(-wall * (Math.PI / 2 - 0.4)); }
  if (spot.kind === 'knees') { hero.hold('knees', 1, 'knees'); hero.yawTarget = nearest(Math.random() < 0.5 ? 0.3 : Math.PI - 0.3); }
  if (spot.kind === 'nap') { hero.hold('lie', 0.5, 'sleep'); hero.yawTarget = nearest(Math.PI / 2 - 0.62); hero.gesture = null; }
  if (spot.kind === 'window' || spot.kind === 'app') { hero.hold('seat', 0, 'sit'); hero.yawTarget = nearest(rnd(-0.6, 0.6)); }
}
function restStep(dt) {
  if (perch.kind === 'nap') {
    body.x = perch.x + Math.sin(time * 0.8) * 3; body.y = perch.y;
    if (waking && wait < 0) { waking = false; startSwing(); }
    else if (!waking && perch.night && !isNight()) wake();
    return;
  }
  if (sulk > 0) return;
  if (perch.kind === 'app') {                            // stays until told to move, or the window goes away
    const at = seatAt(perch), k = 1 - Math.exp(-20 * dt);
    if (!at) sitOnApp(); else { body.x += (at.x - body.x) * k; body.y += (at.y - body.y) * k; }
    return;
  }
  if (perch.kind === 'window') {
    if (!win || win.id !== perch.id || !sittable() || Math.abs(win.x + perch.dx - body.x) > 260 || Math.abs(win.y + body.y) > 260) { startSwing(); return; }
    const k = 1 - Math.exp(-14 * dt);                    // ride along when the window is moved
    body.x += (win.x + perch.dx - body.x) * k; body.y += (-win.y - body.y) * k;
  }
  if (perch.kind === 'wall') {
    if (crawl) {
      const s = Math.sign(crawl) * Math.min(Math.abs(crawl), 55 * dt);
      crawl -= s; body.y += s; hero.climb += Math.abs(s) * 0.11;
      if (Math.abs(crawl) < 0.5) { crawl = 0; hero.headTurn = -Math.sign(body.x - W / 2) * 0.9; }   // glance back at the viewer
    } else if (Math.random() < dt * (1 - 0.7 * quiet) / 1.6) {
      const y = -rnd(H * 0.1, H * 0.82); crawl = Math.max(-190, Math.min(190, y - body.y)); hero.headTurn = 0;
    }
  }
  if (perch.kind === 'side' && Math.random() < dt / 4) {
    hero.setPose(hero.pose === 'side' ? 'sideFolded' : 'side'); hero.headTurn = rnd(-0.5, 0.5);
  }
  if (perch.kind === 'knees' && Math.random() < dt / 5) hero.yawTarget += Math.PI * (Math.random() < 0.5 ? -1 : 1);
  if (wait < 0) startSwing();
}

const turn = () => { hero.yawTarget += Math.PI * (Math.random() < 0.5 ? -1 : 1); if (mode === 'hang') hero.setPose(Math.random() < 0.5 ? 'folded' : 'relaxed'); };
// One or two gestures at most, then off again
function idle() {
  if (sulk > 0 || grab) { wait = 0.4; return; }
  if (dive) { dive = 0; want = rest() * rnd(0.7, 1.4); wait = Math.max(0, len - want) / 430 + 0.6; return; }
  if (queued) { restOn(queued); return; }
  if (focus) { if (Math.random() < 0.35) sitOnApp(); else hero.setPose(Math.random() < 0.5 ? 'folded' : 'relaxed'); wait = every(6, 10); return; }
  if (quiet > 0.5 && Math.random() > 0.2) {              // small, slow changes while the user is working
    hero.setPose(['folded', 'relaxed', 'look'][Math.floor(Math.random() * 3)]); if (Math.random() < 0.3) turn();
    wait = every(3, 5); return;
  }
  const r = Math.random();
  if (moves >= 2 || r < 0.5) {
    if (Math.random() < 0.25 && cross()) return;
    if (Math.random() < 0.45) startSwing();
    else { const kinds = sittable() ? ['side', 'side', 'side', 'window', 'window', 'wall', 'knees'] : ['side', 'side', 'side', 'wall', 'knees']; restOn(kinds[Math.floor(Math.random() * kinds.length)]); }
    return;
  }
  moves++;
  if (quiet < 0.5 && Math.random() < 0.3) { plunge(); return; }
  if (r < 0.64) turn();
  else if (r < 0.74) { hero.yawTarget = nearest(0); hero.setPose('wave'); }
  else if (r < 0.83) hero.setPose('stretch');
  else if (r < 0.9) hero.setPose('look');
  else { want = rest() * rnd(0.6, 1.5); hero.setPose('relaxed'); }
  body.vx += rnd(-140, 140);                             // a little push keeps the strand swaying
  wait = every(1.6, 3.2);
}

function step(dt) {
  wait -= mode === 'hang' || mode === 'rest' || mode === 'floor' ? dt * (1 - 0.5 * quiet) : dt;
  if (mode === 'leap') {
    if (perch.kind === 'window' || perch.kind === 'app') Object.assign(perch, seatAt(perch));
    leap.t = Math.min(1, leap.t + dt / leap.T);
    const t = leap.t, e = t * t * (3 - 2 * t), px = body.x, py = body.y;
    body.x = leap.x + (perch.x - leap.x) * e; body.y = leap.y + (perch.y - leap.y) * e + Math.sin(Math.PI * t) * leap.up;
    body.vx = (body.x - px) / dt; body.vy = (body.y - py) / dt;
    if (t === 1 && leap.done) { const done = leap.done; leap = null; body.vx = body.vy = 0; done(); return; }
    if (t === 1) { mode = 'rest'; body.vx = body.vy = 0; wait = every(6, 11); }
    return;
  }
  if (mode === 'away') { awayFor += dt; if (awayFor > 3) enter({ side: null }); return; }   // never get lost between screens
  if (mode === 'rest') { restStep(dt); return; }
  if (mode === 'floor') { floorStep(dt); return; }
  if (mode === 'fall') {
    body.vy -= G * dt; body.vx *= Math.exp(-1.2 * dt);
    body.x = Math.min(W - 60, Math.max(60, body.x + body.vx * dt)); body.y += body.vy * dt;
    if (body.y <= floorY()) {
      body.y = floorY(); body.vx = body.vy = 0; mode = 'floor'; phase = 'land'; wait = 1.25; stay = every(7, 11);
      hero.hold('floor', 0, 'land'); hero.yawTarget = nearest(dir * 0.8);
    }
    return;
  }
  if (mode === 'dangle') {                               // hanging from the pointer
    anchor.x = mouse.x; anchor.y = mouse.y; dangle -= dt; body.vx += Math.sin(time * 3) * 130 * dt;
    if (dangle < 0 || pointer.speed > 900 || typing() || mouse.x < 0) { dropPointer(); return; }
  }
  if (mode === 'rise' && len - want < 25) { mode = 'settle'; wait = 0.7; }
  if (mode === 'hang' && !drag && wait < 0) { idle(); if (mode === 'leap' || mode === 'rest') return; }
  if (mode === 'ready' && wait < 0) { mode = 'travel'; body.vx = dir * 400; fly(260); }
  if (mode === 'settle' && wait < 0) {
    if (plan) { mode = 'hang'; const p = plan; plan = null; jump(p); wait = 1; if (mode === 'leap') return; }
    else if (Math.hypot(body.vx, body.vy) < 190) { mode = 'hang'; hero.hold('foot', 1, 'relaxed'); wait = queued ? 0.3 : every(1.6, 3); }
  }
  if (drag) {
    body.vx += ((drag.x - drag.ox - body.x) * 260 - body.vx * 26) * dt;
    body.vy += ((drag.y - drag.oy - body.y) * 260 - body.vy * 26) * dt;
    len = Math.max(30, Math.hypot(body.x - anchor.x, body.y - anchor.y));
  } else {
    body.vy -= G * dt;
    if (attached) {
      const cap = (mode === 'rise' ? riseSpeed : mode === 'hang' ? 430 : mode === 'dangle' ? (body.y < anchor.y - 20 ? 130 : 0) : 1e5) * dt;
      len += Math.min(cap, Math.max(-cap, (want - len) * (1 - Math.exp(-(mode === 'travel' ? 1.8 : 2.6) * dt))));
      const dx = body.x - anchor.x, dy = body.y - anchor.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
      if (d > len) {                                    // strand only pulls, never pushes
        const vr = body.vx * nx + body.vy * ny, pull = (d - len) * 420 + Math.max(vr, -200) * 24;
        if (pull > 0) { body.vx -= nx * pull * dt; body.vy -= ny * pull * dt; }
      }
      const damp = mode === 'travel' ? 0.02 : mode === 'settle' ? 2.4 : mode === 'dangle' ? 3.2 : 0.55;
      body.vx *= Math.exp(-damp * dt); body.vy *= Math.exp(-damp * dt);
      if (mode === 'travel') {
        if (dir * body.vx < topSpeed && d > len * 0.98) body.vx += dir * 620 * dt;   // pumps the swing
        const past = dir * (body.x - anchor.x);
        if (dir * (goal - anchor.x) < 60) {
          if (past > 0) { mode = 'settle'; wait = plan ? 0.35 : 0.9; want = rest() * rnd(0.8, 1.3); if (!plan) hero.yawTarget = nearest(Math.PI); }
        } else if (past > len * release || (past > 0 && body.vy < 0 && past > len * 0.2)) fly(rnd(330, 470));
      }
    } else {
      airTime += dt;
      if (flipping ? airTime > 0.6 : airTime > 0.2 && (body.vy < 60 || airTime > 0.5)) {
        flipping = false;
        if (missNext) { lose(); return; }
        attach(dir * (goal - body.x) < W * 0.18 ? goal : body.x + dir * W * rnd(0.085, 0.15));
        hero.setPose('swing');
      }
    }
  }
  if (mode === 'travel') {                              // keeps long swings unhurried
    const v = Math.hypot(body.vx, body.vy), cap = 820;
    if (v > cap) { body.vx *= cap / v; body.vy *= cap / v; }
  }
  body.x += body.vx * dt; body.y += body.vy * dt;
  body.x = Math.min(W - 20, Math.max(20, body.x));
  body.y = Math.min(-12, Math.max(-H + 40, body.y));
}

// ---- playing with the pointer ----
const pointer = { x: 0, y: 0, still: 0, speed: 0 };      // still = seconds since it last moved
let idleSec = 0, dangle = 0, grab = null, grabWait = 8, reachWait = 0, reaching = 0, dangled = 0;
const typing = () => pointer.still > 2 && idleSec < pointer.still - 1.6;     // input is arriving, but not from the pointer
function dropPointer() {
  letGo(); mode = 'travel'; dir = body.x > W / 2 ? -1 : 1; goal = Math.min(W - 80, Math.max(80, body.x + dir * W * 0.18)); plan = null; tripTempo = 0.7;
  airTime = 0; body.vy = Math.max(body.vy, 380); hero.hold('hand', 0, 'fly'); hero.yawTarget = nearest(Math.PI - dir * 0.75); grabWait = rnd(35, 80);
}
function cursorStep(real) {
  const known = mouse.x >= 0, moved = Math.hypot(mouse.x - pointer.x, mouse.y - pointer.y);
  pointer.speed += ((known ? moved / real : 0) - pointer.speed) * (1 - Math.exp(-14 * real));
  pointer.still = moved > 1.5 ? 0 : pointer.still + real;
  if (moved > 1.5) { pointer.x = mouse.x; pointer.y = mouse.y; }
  grabWait -= real; reachWait -= real;
  const near = Math.hypot(mouse.x - hero.centre.x, mouse.y - hero.centre.y), climbing = perch && perch.kind === 'wall';
  const free = known && state.cursor && !drag && !press && !napping() && sulk <= 0 && !climbing;
  const watch = free && near < 460 && pointer.still < 12 && ['hang', 'rest', 'floor', 'dangle'].includes(mode) ? 1 : 0;
  hero.look.w += (watch - hero.look.w) * (1 - Math.exp(-5 * real)); hero.look.x = mouse.x; hero.look.y = mouse.y;
  const calmSpot = mode === 'hang' || (mode === 'rest' && !climbing) || (mode === 'floor' && phase === 'idle');
  if (free && calmSpot && !focus && !hero.gesture && !grab && pointer.still > 0.7 && !typing() && near > state.size * 0.35 && near < state.size * 1.7 && reachWait < 0) {
    hero.reach = { x: mouse.x, y: mouse.y, left: 0.25 }; reaching += real;
    if (reaching > 2.6) { reaching = 0; reachWait = rnd(5, 11); }
  } else if (pointer.still < 0.7) reaching = 0;
  if (grab) {
    grab.t -= real;
    if (!free || mode !== 'hang' || Math.hypot(mouse.x - grab.x, mouse.y - grab.y) > 30) { grab = null; grabWait = 6; }
    else if (grab.t < 0) {
      grab = null; letGo(); Object.assign(body, (({ x, y }) => ({ x, y }))(hero.regrip('hand')));
      anchor.x = mouse.x; anchor.y = mouse.y; len = Math.hypot(body.x - anchor.x, body.y - anchor.y); want = state.size * 0.55;
      attached = strand.visible = true; strand.shoot(); mode = 'dangle'; dangle = rnd(5, 8); dive = 0; dangled++;
      hero.hold('hand', 0, 'rise'); hero.yawTarget = nearest(rnd(-0.4, 0.4)); hero.gesture = null;
    }
  } else if (free && mode === 'hang' && !dive && !focus && !parked && !queued && !hero.gesture && grabWait < 0 && pointer.still > 2.2 && pointer.still < 25 && !typing()
    && near > 110 && near < 480 && mouse.y > -(H - state.inset - state.size * 2) && mouse.x > 40 && mouse.x < W - 40 && Math.random() < real * 0.5) {
    grab = { x: mouse.x, y: mouse.y, t: 0.6 }; throwLine(mouse.x, mouse.y, 0.15);
  }
}

// ---- petting and poking ----
let sulk = 0, sulkSoon = false, pets = 0, petWait = 0;
const pokes = [], rub = { x: 0, sign: 0, turns: [] };
const reachable = () => mode === 'hang' || mode === 'rest' || (mode === 'floor' && phase !== 'aim' && phase !== 'land');
function stroke(x, y) {                                  // rubbing back and forth, with no button held
  if (press || drag || !hero.hit(x, y)) { if (!hero.hit(x, y, 0.55)) rub.turns.length = 0; rub.x = x; return; }
  const dx = x - rub.x; if (Math.abs(dx) < 5) return;
  const sign = Math.sign(dx), t = performance.now(); rub.x = x;
  if (sign !== rub.sign) { rub.sign = sign; rub.turns.push(t); }
  rub.turns = rub.turns.filter(q => t - q < 1800);
  if (rub.turns.length < 4 || petWait > 0 || sulk > 0 || sulkSoon || napping() || !reachable()) return;
  rub.turns.length = 0; petWait = 3; pets++; hero.reach = null; reachWait = 4; grab = null;
  if (mode === 'hang' || mode === 'floor') hero.yawTarget = nearest(0);
  hero.gesticulate(perch && perch.kind === 'wall' ? 'sulk' : Math.random() < 0.65 ? 'wiggle' : 'cheer', 2.6);
}
function poked() {                                       // true when it was one poke too many
  const t = performance.now(); pokes.push(t); while (t - pokes[0] > 12000) pokes.shift();
  if (pokes.length < 7) return false;
  pokes.length = 0; sulkSoon = true; return true;
}
function moodStep(real) {
  petWait -= real;
  if (sulkSoon && reachable()) {
    sulkSoon = false; sulk = 6; hero.gesture = null; hero.reach = null; hero.headTurn = 0; if (mode === 'floor') { phase = 'idle'; hero.setPose('stand'); wait = 7; }
    if (!perch || perch.kind !== 'wall') hero.gesticulate('sulk', 30);
    if (!perch || !['side', 'wall'].includes(perch.kind)) hero.yawTarget = nearest(Math.PI);
  }
  if (sulk > 0 && (sulk -= real) <= 0) {
    sulk = 0; if (hero.gesture === 'sulk') hero.gesture = null;
    if (!perch || !['side', 'wall'].includes(perch.kind)) hero.yawTarget = nearest(0);
  }
}

// ---- night naps ----
let waking = false, mayNap = false, clock = () => new Date().getHours();
const isNight = () => { const h = clock(); return h >= 23 || h < 6; };
const napping = () => !!perch && perch.kind === 'nap' && (mode === 'rest' || mode === 'leap');
function goNap(asked = false) {
  if (drag || napping()) return;
  if (mode !== 'hang' && mode !== 'rest') { queued = 'nap'; return; }
  unpark(); dive = 0; hero.gesture = null; waking = false;
  const x = body.x > W / 2 ? W - 146 : 146, spot = { kind: 'nap', x, y: -state.size * 0.98, night: isNight(), asked: asked || !isNight() };
  if (Math.abs(x - body.x) > W * 0.3) travelTo(x, spot); else jump(spot);
}
function wake() { if (waking) return; waking = true; wait = 2.6; hero.asleep = false; hero.gesticulate('yawn', 2.4); }
function napStep() {
  mayNap = state.naps && isNight() && idleSec >= 240 && !focus && !parked;
  if (mayNap && !napping() && !queued && !plan && (mode === 'hang' || mode === 'rest')) goNap();
  hero.asleep = napping() && mode === 'rest' && !waking;
}

// ---- focus timer ----
let focus = null, partying = false, fireworks = 0, shift = 0;
const now = () => Date.now() + shift;
function startFocus(minutes) {
  if (!(minutes > 0)) { stopFocus(); return; }
  focus = { start: now(), end: now() + minutes * 60000 }; grab = null; hero.gesture = null;
  if (napping()) { perch.night = false; waking = true; wait = 0; queued = 'app'; } else sitOnApp();
}
function stopFocus() { focus = null; }
function party() {                                       // drop to the bottom of the screen and celebrate
  if (drag || (mode !== 'hang' && mode !== 'rest' && mode !== 'floor')) { queued = 'party'; return; }
  unpark(); partying = true; queued = null; plan = null; dive = 0; hero.gesture = null; hero.headTurn = 0;
  if (mode === 'floor') { phase = 'land'; wait = 0; stay = 9; return; }
  letGo(); perch = null; Object.assign(body, (({ x, y }) => ({ x, y }))(hero.regrip('floor')));
  body.vx = 0; body.vy = 120; mode = 'fall'; hero.hold('floor', 0, 'fly'); hero.yawTarget = nearest(0.4);
}
function focusStep(real) {
  if (focus && now() >= focus.end) { stopFocus(); party(); }
  const h = hero.head, r = state.size * 0.5, side = h.x > W - r - 40 ? -1 : 1;
  ring.update(real, h.x + side * r, Math.min(-18, Math.max(-H + 24, h.y + 6)), focus ? (focus.end - now()) / (focus.end - focus.start) : 0);
}

// Everything runs 30% slower than real time. While the user is working the hero also eases into a quieter mood.
let busy = false, quiet = 0, travelled = 0;
const QUIET_IN = 2.5, QUIET_OUT = 1.2;
function frame(real) {
  const hush = busy || focus ? 1 : 0;
  quiet += Math.sign(hush - quiet) * Math.min(Math.abs(hush - quiet), real / (hush ? QUIET_IN : QUIET_OUT));
  cursorStep(real); moodStep(real); napStep();
  const dt = drag ? real : clicks || press ? real * 0.06 : real * 0.7 * (1 - 0.25 * quiet), cx = hero.centre.x, cy = hero.centre.y;
  time += dt;
  const n = Math.ceil(dt / 0.004);
  const pace = drag ? 1 : mode === 'travel' || mode === 'settle' ? tripTempo : mode === 'fall' ? 0.7 : 1;
  tempo += (pace - tempo) * (1 - Math.exp(-6 * dt)); hero.tempo = tempo;
  for (let i = 0; i < n; i++) step(dt / n * tempo);
  gestureStep(dt);
  hero.scale = state.size / 1.8;
  const speed = Math.hypot(body.vx, body.vy);
  const angle = attached ? Math.atan2(body.x - anchor.x, anchor.y - body.y) : mode === 'rest' ? (perch.kind === 'knees' ? Math.sin(time * 1.7) * 0.09 : perch.kind === 'side' ? (body.x > W / 2 ? -1 : 1) * (0.07 + Math.sin(time * 1.5) * 0.05) : perch.kind === 'nap' ? Math.sin(time * 0.8) * 0.03 : 0) : mode === 'leap' || mode === 'floor' ? 0 : mode === 'fall' ? Math.sin(time * 5) * 0.16 : -dir * 0.25;
  hero.update(dt, body.x, body.y, angle, Math.min(1, speed / 300));
  for (const l of lines) l.update(dt, hero.palm);
  hammock.update(dt, time, napping(), perch ? perch.x : 0, perch ? perch.y : 0);
  focusStep(real);
  const slack = attached ? Math.max(0, len - Math.hypot(body.x - anchor.x, body.y)) * 0.5 : 0;
  strand.update(dt, time, anchor, body, Math.min(40, slack));
  if (oldStrand.visible) {
    oldStrand.fade -= dt / 0.7; oldGrip.y += 260 * dt;
    if (oldStrand.fade <= 0 || oldGrip.y > -25) oldStrand.visible = false;
    oldStrand.update(dt, time, oldAnchor, oldGrip, 22 * (1 - oldStrand.fade));
  }
  travelled += Math.hypot(hero.centre.x - cx, hero.centre.y - cy);
  updatePointer();
  return speed;
}
function draw() {
  const r = state.size * 0.95, c = hero.centre;
  shadowCam.left = c.x - r; shadowCam.right = c.x + r; shadowCam.top = c.y + r; shadowCam.bottom = c.y - r;
  shadowCam.position.z = 2000; shadowCam.updateProjectionMatrix();
  shadow.position.set(c.x + 7, c.y - 9, -500); shadow.scale.setScalar(r * 2);
  const others = scene.children.filter(o => o !== hero.group && o.visible);
  others.forEach(o => { o.visible = false; });
  scene.overrideMaterial = flat;
  renderer.setRenderTarget(shadowRT); renderer.clear(); renderer.render(scene, shadowCam);
  scene.overrideMaterial = null; others.forEach(o => { o.visible = true; });
  renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, cam);
}

// Clicks pass through unless the pointer is on the hero
// One click: sit on an app. Three clicks: move around again. Press and hold or pull: drag.
let press = null, clicks = 0, clickTimer = 0;
function clicked() {
  clearTimeout(clickTimer);
  if (napping()) { clicks = 0; wake(); return; }
  if (sulk > 0 || sulkSoon) { clicks = 0; return; }        // ignoring you
  if (poked()) { clicks = 0; return; }
  clicks++;
  clickTimer = setTimeout(() => { const n = clicks; clicks = 0; if (n >= 3) roam(); else sitOnApp(); }, 420);
}
const mouse = { x: -1e4, y: 1e4 }; let interactive = false;
function updatePointer() {
  const on = !!drag || !!press || hero.hit(mouse.x, mouse.y);
  if (on !== interactive) { interactive = on; canvas.style.cursor = on ? 'grab' : 'default'; window.desktop?.setInteractive(on); }
}
addEventListener('mousemove', e => {
  mouse.x = e.clientX; mouse.y = -e.clientY; stroke(mouse.x, mouse.y);
  if (press && Math.hypot(mouse.x - press.x, mouse.y - press.y) > 6) startDrag();
  if (drag) { drag.x = mouse.x; drag.y = mouse.y; if (!(e.buttons & 1)) endDrag(); }
  updatePointer();
});
addEventListener('mousedown', e => {
  if (mode === 'away' || e.button !== 0 || !hero.hit(e.clientX, -e.clientY)) return;
  press = { x: e.clientX, y: -e.clientY, timer: setTimeout(startDrag, 260) };
});
function startDrag() {
  if (!press) return;
  const e = { clientX: press.x, clientY: -press.y }; clearTimeout(press.timer); clearTimeout(clickTimer); press = null; clicks = 0;
  if (mode === 'away') return;
  unpark(); sulk = 0; sulkSoon = waking = partying = false; grab = null; fireworks = 0;
  if (mode === 'dangle') letGo();
  if (!attached) attach(body.x);
  perch = plan = leap = null; crawl = 0; hero.headTurn = 0; moves = 0; queued = null; phase = ''; missNext = false; dive = 0; hero.gesture = hero.reach = null; gestureWait = 3;
  drag = { x: e.clientX, y: -e.clientY, ox: e.clientX - body.x, oy: -e.clientY - body.y };
  mode = 'hang'; hero.hold('foot', 1, 'stretch'); wait = 4;
}
function lift(isClick) {
  if (press) { clearTimeout(press.timer); press = null; if (isClick) clicked(); }
  endDrag();
}
function endDrag() {
  if (!drag) return;
  drag = null; mode = 'hang'; want = rest() * rnd(0.8, 1.4); wait = every(2.5, 4);
  const v = Math.hypot(body.vx, body.vy), cap = 1500;
  if (v > cap) { body.vx *= cap / v; body.vy *= cap / v; }
  strand.pluck(body.vx * 0.25); hero.setPose('relaxed');
}
addEventListener('mouseup', () => lift(true));
addEventListener('blur', () => lift(false));

window.desktop?.onState(s => Object.assign(state, s));
window.desktop?.onAction(a => a.startsWith('focus:') ? startFocus(Number(a.slice(6))) : a === 'nap' ? goNap(true) : napping() && a !== 'app' ? wake() : a === 'swing' ? (unpark(), startSwing()) : a === 'turn' ? turn() : a === 'gesture' ? gesture() : a === 'throw' ? throwAnywhere(false) : a === 'app' ? sitOnApp() : a === 'roam' ? roam() : a === 'fall' ? (unpark(), fallNow()) : a === 'dive' ? (mode === 'hang' && plunge()) : restOn(a));
window.desktop?.onEnter(v => enter(v));
window.desktop?.onSeat(s => { seat = s; });
window.desktop?.onIdle(s => { idleSec = s; });
window.desktop?.onBusy(b => { busy = b; });
window.desktop?.onWindow(w => { win = w; });

let last = performance.now(), manual = false, calm = false, frames = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (manual || (state.paused && !drag)) { last = now; if (state.paused) { updatePointer(); } return; }
  if (calm && now - last < 30) return;                  // about 30 fps while hanging quietly
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; frames++;   // the first timestamp can precede start-up
  const speed = frame(dt); draw();
  calm = !drag && (mode === 'hang' || mode === 'rest') && !crawl && speed < 60 && Math.abs(hero.yawVel) < 0.4 && hero.settled && !hero.gesture && !press && !clicks && !grab && sulk <= 0 && hero.look.w < 0.05 && !lines.some(l => l.active);
}
requestAnimationFrame(loop);

// Used by scripts/shots.js to check looks and motion frame by frame
window.__test = {
  manual(v) { manual = v; }, portrait(v) { strand.visible = !v; shadow.scale.setScalar(1); shadow.material.visible = !v; }, state, hero, body, anchor, startSwing, restOn, turn, get len() { return attached ? Math.hypot(body.x - anchor.x, body.y) : 0; }, get perch() { return perch && perch.kind; },
  window(w) { win = w; }, throwLine, enter, setWindows(l) { listWindows = async () => l; }, seat(s) { seat = s; }, get parked() { return parked; }, busy(b) { busy = b; quiet = b ? 1 : 0; }, get travelled() { return travelled; }, fallNow, plunge, get phase() { return phase; }, get counts() { return { thrown, gestured, falls }; }, stance(grip, roll, pose, yaw) { hero.hold(grip, roll, pose); hero.yaw = hero.yawTarget = yaw; hero.yawVel = 0; hero.snap(); }, get mode() { return mode; }, get frames() { return frames; },
  get attached() { return attached; }, triangles: hero.mesh.geometry.index.count / 3,
  run(sec, freeze, skipDraw) { for (let t = 0; t < sec; t += 1 / 60) { if (freeze) wait = gestureWait = 99; frame(1 / 60); } if (!skipDraw) draw(); },
  idle(s) { idleSec = s; }, clock(h) { clock = () => h; }, startFocus, stopFocus, goNap, advance(ms) { shift += ms; }, eager() { grabWait = -1; },
  get play() { return { dangled, pets, sulk, waking, napping: napping(), asleep: hero.asleep, focus: !!focus, partying, fireworks, reach: !!hero.reach, look: hero.look.w, hammock: hammock.g, still: pointer.still, mouse: { ...mouse } }; },
  place(x, y) { sulk = 0; sulkSoon = waking = partying = false; grab = null; fireworks = 0; pokes.length = 0; anchor.y = 0; mode = 'hang'; phase = ''; missNext = false; dive = 0; queued = null; parked = false; seat = null; attached = strand.visible = true; perch = plan = leap = null; crawl = 0; hero.headTurn = 0; anchor.x = body.x = x; body.y = -y; len = want = y; body.vx = body.vy = 0; }
};
