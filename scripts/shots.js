// Renders poses and a full swing to shots/, and checks that the motion stays on screen.
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '..', 'shots');
app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  const w = new BrowserWindow({ width: 1500, height: 800, useContentSize: true, frame: false, show: false, transparent: true, webPreferences: { offscreen: true } });
  w.webContents.on('console-message', e => console.log('[page]', e.message));
  await w.loadFile(path.join(__dirname, '..', 'src', 'renderer', 'index.html'));
  const js = c => w.webContents.executeJavaScript(c);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async (name, size) => { await wait(250); const i = await w.webContents.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), (size ? i.resize(size) : i).toPNG()); };
  try {
    await wait(700);
    const start = await js('({x:__test.body.x,yaw:__test.hero.yaw,f:__test.frames})');
    console.log('launch', JSON.stringify(start), Math.abs(start.x - 1200) < 60 && Math.abs(start.yaw) < 0.2 ? 'ok' : 'FAIL');
    console.log('triangles', await js('__test.manual(true);__test.triangles'));
    const part = process.env.PART;                      // 'looks' or 'soak' runs one half
    if (part === 'play') { await require('./play')({ w, js, wait, shot }); app.quit(); return; }
    if (part !== 'soak') {
    const list = [['folded', 0, 'foot', 1], ['folded', Math.PI, 'foot', 1], ['swing', Math.PI - 0.7, 'hand', 0], ['climb', Math.PI / 2 + 0.3, 'wall', 0], ['knees', 0.3, 'knees', 1], ['sit', 0.5, 'seat', 0]];
    for (const [i, [pose, yaw, grip, roll]] of list.entries()) {
      await js(`{const t=__test;t.state.size=480;t.place(750,${[90, 90, 90, 400, 60, 420][i]});t.stance('${grip}',${roll},'${pose}',${yaw});t.portrait(${i > 2});t.run(1.5,true)}`);
      await js(`document.body.style.background='${i % 2 ? '#1b1f27' : '#e9ecf1'}'`);
      await shot(`pose${i}-${pose}`);
    }
    // Tray and installer icon
    await js(`document.body.style.background='transparent';{const t=__test;t.portrait(true);t.state.size=1500;t.place(750,700);t.stance('hand',0,'folded',0.35);t.run(2.5,true);window.__h=t.hero.head}`);
    await wait(250);
    const h = await js('({x:__h.x,y:-__h.y})'), full = await w.webContents.capturePage(), k = full.getSize().width / 1500;
    fs.mkdirSync(path.join(__dirname, '..', 'assets'), { recursive: true });
    const box = { x: Math.round((h.x - 185) * k), y: Math.max(0, Math.round((h.y - 170) * k)), width: Math.round(370 * k), height: Math.round(370 * k) };
    fs.writeFileSync(path.join(__dirname, '..', 'assets', 'icon.png'), full.crop(box).resize({ width: 256, height: 256, quality: 'best' }).toPNG());
    // Drag and fling with real input events
    await js(`document.body.style.background='#e9ecf1';{const t=__test;t.portrait(false);t.state.size=130;t.place(900,140);t.stance('foot',1,'folded',0);t.run(1,true)}`);
    const c = await js('({x:Math.round(__test.hero.centre.x),y:Math.round(-__test.hero.centre.y)})');
    const mouse = (type, x, y, m = []) => w.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1, modifiers: m });
    mouse('mouseMove', c.x, c.y); mouse('mouseDown', c.x, c.y);
    for (let i = 1; i <= 8; i++) { mouse('mouseMove', c.x - i * 35, c.y + i * 10, ['leftButtonDown']); await wait(30); await js('__test.run(.05)'); }
    const held = await js('__test.body.x'); mouse('mouseUp', c.x - 280, c.y + 80); await wait(60);
    await js('__test.run(6,true)'); const back = await js('__test.body.x');
    console.log('drag', Math.round(held), 'settled', Math.round(back), held < 760 && Math.abs(back - 900) < 90 ? 'ok' : 'FAIL');
    // Real-size pictures of each resting place
    await js(`__test.window({id:7,x:420,y:330,w:640})`);
    for (const [kind, x] of [['sideL', 14], ['sideR', 1486]]) {
      await js(`{const t=__test;t.state.size=300;t.place(750,120);t.stance('foot',1,'folded',0);t.run(.3,true);t.restOn('${kind}');for(let i=0;i<300&&t.mode!=='rest';i++)t.run(.1,false,true);t.run(1)}`);
      const s = await js('({p:__test.perch,x:__test.body.x,m:__test.mode})');
      console.log('rest', kind, Math.round(s.x), s.p === 'side' && s.m === 'rest' && Math.abs(s.x - x) < 8 ? 'ok' : 'FAIL'); await shot('rest-' + kind);
    }
    // Gestures and a thrown line
    for (const [g, at] of [['wave', 1], ['salute', 1], ['shrug', 1], ['cheer', 1], ['think', 1], ['point', 1]]) {
      await js(`{const t=__test;t.state.size=380;t.place(750,90);t.stance('foot',1,'folded',0.2);t.run(.5,true);t.hero.gesticulate('${g}',9);t.run(${at},true);t.hero.gesture=null}`); await shot('pose-' + g);
    }
    await js(`{const t=__test;t.state.size=98;t.place(1000,130);t.stance('foot',1,'folded',0);t.run(1,true);t.throwLine(560,-420);t.run(.75,true)}`); await shot('rest-throw');
    await js('__test.state.size=98');
    for (const kind of ['wall', 'knees', 'window']) {
      await js(`{const t=__test;t.place(${kind === 'wall' ? 1300 : 760},120);t.stance('foot',1,'folded',0);t.run(.3,true);t.restOn('${kind}');t.run(5)}`);
      console.log('rest', kind, (await js('__test.perch')) === kind ? 'ok' : 'FAIL'); await shot('rest-' + kind);
    }
    await js('__test.window(null);__test.run(.3)'); console.log('window closed ->', await js('__test.mode'));
    // Miss, fall, land, walk, climb back up
    await js(`{const t=__test;t.window(null);t.state.size=300;t.state.inset=40;t.place(750,130);t.stance('foot',1,'folded',0);t.run(.3,true);t.fallNow()}`);
    const until = async (cond, sec) => js(`(()=>{const t=__test;let s=0;while(!(${cond})&&s<${sec}){t.run(.05,false,true);s+=.05}t.run(.02);return s<${sec}})()`);
    const steps = [['fall', "t.mode==='fall'", 14], ['landed', "t.phase==='land'", 10]];
    for (const [n, c, s] of steps) { console.log(n, await until(c, s) ? 'ok' : 'FAIL'); await js(n === 'fall' ? '__test.run(.3)' : '__test.run(.8)'); await shot('pose-' + n); }
    console.log('walking', await until("t.phase==='walk'", 40) ? 'ok' : 'no walk this time'); await js('__test.run(.7)'); await shot('pose-walk');
    const feet = await js('-__test.body.y'); console.log('feet on taskbar', feet, Math.abs(feet - 759) < 2 ? 'ok' : 'FAIL');
    console.log('rises', await until("t.mode==='rise'", 40) ? 'ok' : 'FAIL'); await js('__test.run(.7)'); await shot('pose-rise');
    console.log('back to hanging', await until("t.mode==='hang'", 18) ? 'ok' : 'FAIL');
    await js(`{const t=__test;t.state.size=98;t.place(750,100);t.stance('foot',1,'folded',0);t.plunge()}`);
    console.log('drops low', await until('-t.body.y>330', 9) ? 'ok' : 'FAIL', 'and returns', await until('-t.body.y<230', 22) ? 'ok' : 'FAIL');
    // Clicks: one to sit on an app, three to move again
    const tap = async n => {
      const p = await js('({x:Math.round(__test.hero.centre.x),y:Math.round(-__test.hero.centre.y)})');
      for (let i = 0; i < n; i++) { mouse('mouseDown', p.x, p.y); await wait(35); mouse('mouseUp', p.x, p.y); await wait(60); }
      await wait(560);
    };
    const seated = () => until("t.mode==='rest'&&t.perch==='app'", 40), at = () => js('({x:__test.body.x,y:-__test.body.y,m:__test.mode,p:__test.perch})');
    await js(`{const t=__test;t.window(null);t.state.size=98;t.place(700,100);t.stance('foot',1,'folded',0);t.run(.2,true);t.setWindows([{id:5,x:900,y:300,w:500,free:[[910,1390]]}])}`);
    await tap(1); let ok = await seated(), q = await at(); await js('__test.run(40,false,true)'); let r = await at();
    console.log('one click sits and stays', ok && Math.abs(q.y - 300) < 3 && r.p === 'app' && Math.abs(r.y - 300) < 3 ? 'ok' : 'FAIL'); await js('__test.run(.02)'); await shot('rest-app');
    await js('__test.seat({id:5,x:800,y:360,w:500});__test.run(2,false,true)'); q = await at();
    console.log('rides along', Math.abs(q.x - r.x + 100) < 4 && Math.abs(q.y - 360) < 4 ? 'ok' : 'FAIL');
    await js(`__test.setWindows([{id:6,x:-8,y:-8,w:1516,free:[[10,1490]]}]);__test.seat(null);__test.run(.1)`); await wait(100);
    ok = await seated(); q = await at(); console.log('window closed, moves to a maximized one', ok && Math.abs(q.y - 55) < 3 ? 'ok' : 'FAIL');
    await js('__test.run(1)'); await shot('rest-app-max');
    await tap(3); console.log('three clicks move again', !(await js('__test.parked')) && await until("t.mode==='travel'", 6) ? 'ok' : 'FAIL');
    await js(`{const t=__test;t.place(700,100);t.stance('foot',1,'folded',0);t.setWindows([])}`); await tap(1);
    console.log('no windows open', !(await js('__test.parked')) ? 'ok' : 'FAIL');
    // Cross to another screen on each side and arrive on it
    for (const side of ['right', 'left', 'up', 'down']) {
      await js(`{const t=__test;t.state.size=98;t.place(750,100);t.stance('foot',1,'folded',0);t.state.sides={${side}:2};t.restOn('cross')}`);
      const left = await until("t.mode==='away'", 25);
      await js(`__test.state.sides={};__test.enter({side:'${side}',w:innerWidth,h:innerHeight})`);
      const back = await until("t.mode==='hang'||t.mode==='travel'", 15), p = await js('({x:__test.body.x,y:-__test.body.y})');
      console.log('cross', side, left && back && p.x > 20 && p.x < 1480 && p.y > 0 && p.y < 760 ? 'ok' : 'FAIL');
    }
    }
    if (part === 'looks') { app.quit(); return; }
    // How much they move in ten simulated minutes, idle versus working
    const moved = {};
    for (const b of [false, true]) moved[b ? 'working' : 'idle'] = Math.round(await js(`(()=>{const t=__test;t.window(null);t.state.size=98;t.place(750,100);t.stance('foot',1,'folded',0);t.busy(${b});const a=t.travelled;t.run(600,false,true);return t.travelled-a})()`) / 10);
    await js('__test.busy(false)');
    console.log('pixels moved per minute', JSON.stringify(moved), 'working/idle', (moved.working / moved.idle).toFixed(2), moved.working <= moved.idle * 0.55 ? 'ok' : 'FAIL');
    // Four simulated minutes on their own
    await js(`{const t=__test;t.state.size=98;t.state.inset=40;t.place(750,100);t.stance('foot',1,'folded',0)}`);
    const before = await js('__test.counts'); let peak = 0;
    const seen = {}; let still = 0, worst = 0, px = 0, py = 0, minX = 1e9, maxX = 0, maxLen = 0, bad = 0, lx = 750, ly = 100;
    for (let k = 0; k < 24; k++) {
      const rows = await js(`(()=>{const t=__test,o=[];t.window(${k % 2 ? '{id:9,x:300,y:360,w:700}' : 'null'});for(let i=0;i<50;i++){t.run(.2,false,true);o.push([t.mode,t.perch,t.body.x,-t.body.y,t.len])}return o})()`);
      for (const [m, p, x, y, l] of rows) {
        const n = m === 'rest' ? 'rest:' + p + (p === 'side' ? (x < 750 ? ' left' : ' right') : '') : m; seen[n] = (seen[n] || 0) + 0.2;
        still = Math.hypot(x - px, y - py) < 2 ? still + 0.2 : 0; worst = Math.max(worst, still); px = x; py = y;
        if (m === 'travel') peak = Math.max(peak, Math.min(5000, Math.hypot(x - lx, y - ly) / 0.2)); lx = x; ly = y; minX = Math.min(minX, x); maxX = Math.max(maxX, x); maxLen = Math.max(maxLen, l);
        if (!Number.isFinite(x + y) || x < -1 || x > 1501 || y < -1 || y > 800) bad++;
      }
    }
    for (const n in seen) seen[n] = Math.round(seen[n]);
    const after = await js('__test.counts'); console.log('lines thrown', after.thrown - before.thrown, 'gestures', after.gestured - before.gestured, 'falls', after.falls - before.falls, 'peak travel px/s', Math.round(peak));
    console.log('soak seconds per activity', JSON.stringify(seen));
    console.log(JSON.stringify({ minX, maxX, maxLen, longestStill: worst, bad, ok: !bad && minX < 300 && maxX > 1200 && worst < 24 }));
  } catch (e) { console.error(e); process.exitCode = 1; }
  app.quit();
});
