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
    console.log('launch', JSON.stringify(start), Math.abs(start.x - 1260) < 60 && Math.abs(start.yaw) < 0.2 ? 'ok' : 'FAIL');
    console.log('triangles', await js('__test.manual(true);__test.triangles'));
    const list = [['folded', 0], ['folded', Math.PI], ['relaxed', 0.6], ['swing', Math.PI - 0.7], ['fly', 2.4]];
    for (const [i, [pose, yaw]] of list.entries()) {
      await js(`{const t=__test;t.state.size=480;t.hero.flip=t.hero.flipTarget=${i > 2 ? 0 : 1};t.hero.setPose('${pose}');t.hero.yaw=t.hero.yawTarget=${yaw};t.place(750,150);t.run(2.5,true)}`);
      await js(`document.body.style.background='${i % 2 ? '#1b1f27' : '#e9ecf1'}'`);
      await shot(`pose${i}-${pose}`);
    }
    // Tray and installer icon
    await js(`document.body.style.background='transparent';{const t=__test;t.portrait(true);t.state.size=1500;t.hero.flip=t.hero.flipTarget=0;t.hero.setPose('folded');t.hero.yaw=t.hero.yawTarget=0.35;t.place(750,700);t.run(2.5,true);window.__h=t.hero.head}`);
    await wait(250);
    const h = await js('({x:__h.x,y:-__h.y})'), full = await w.webContents.capturePage(), k = full.getSize().width / 1500;
    fs.mkdirSync(path.join(__dirname, '..', 'assets'), { recursive: true });
    const box = { x: Math.round((h.x - 185) * k), y: Math.max(0, Math.round((h.y - 170) * k)), width: Math.round(370 * k), height: Math.round(370 * k) };
    fs.writeFileSync(path.join(__dirname, '..', 'assets', 'icon.png'), full.crop(box).resize({ width: 256, height: 256, quality: 'best' }).toPNG());
    // Drag and fling with real input events
    await js(`document.body.style.background='#e9ecf1';{const t=__test;t.portrait(false);t.state.size=130;t.hero.flip=t.hero.flipTarget=1;t.hero.setPose('folded');t.hero.yaw=t.hero.yawTarget=0;t.place(900,240);t.run(1,true)}`);
    const c = await js('({x:Math.round(__test.hero.centre.x),y:Math.round(-__test.hero.centre.y)})');
    const mouse = (type, x, y, m = []) => w.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1, modifiers: m });
    mouse('mouseMove', c.x, c.y); mouse('mouseDown', c.x, c.y);
    for (let i = 1; i <= 8; i++) { mouse('mouseMove', c.x - i * 35, c.y + i * 10, ['leftButtonDown']); await wait(30); await js('__test.run(.05)'); }
    const held = await js('__test.body.x'); mouse('mouseUp', c.x - 280, c.y + 80); await wait(60);
    await js('__test.run(4,true)'); const back = await js('__test.body.x');
    console.log('drag', Math.round(held), 'settled', Math.round(back), held < 760 && Math.abs(back - 900) < 90 ? 'ok' : 'FAIL');
    await js(`{const t=__test;t.state.size=130;t.hero.flip=t.hero.flipTarget=1;t.hero.setPose('folded');t.hero.yaw=t.hero.yawTarget=0;t.place(1250,240);t.run(1,true);t.startSwing()}`);
    let minX = 1e9, maxX = 0, low = 0, bad = 0;
    for (let i = 0; i < 40; i++) {
      const s = await js(`__test.run(.2);({x:__test.body.x,y:-__test.body.y,m:__test.mode})`);
      if (!Number.isFinite(s.x + s.y)) bad++;
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); low = Math.max(low, s.y);
      if (i % 3 === 0 && i < 27) await shot(`swing${String(i).padStart(2, '0')}`);
      if (i % 3 === 0) console.log(i, s.m, Math.round(s.x), Math.round(s.y));
    }
    console.log(JSON.stringify({ minX, maxX, low, bad, ok: !bad && minX < 400 && maxX > 1100 && low < 700 }));
  } catch (e) { console.error(e); process.exitCode = 1; }
  app.quit();
});
