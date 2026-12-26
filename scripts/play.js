// Checks pointer play, petting, naps and the focus timer. Run with PART=play.
module.exports = async ({ w, js, wait, shot }) => {
  let failed = 0;
  const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(name, ok ? 'ok' : 'FAIL', extra); };
  const until = (cond, sec) => js(`(()=>{const t=__test;let s=0;while(!(${cond})&&s<${sec}){t.run(.05,false,true);s+=.05}t.run(.02);return s<${sec}})()`);
  const send = (type, x, y, m = []) => w.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, modifiers: m });
  const move = async (x, y) => { send('mouseMove', x, y); await wait(45); };
  const centre = () => js('({x:__test.hero.centre.x,y:-__test.hero.centre.y})');
  const play = () => js('__test.play');
  const tap = async n => { const p = await centre(); for (let i = 0; i < n; i++) { send('mouseDown', p.x, p.y); await wait(35); send('mouseUp', p.x, p.y); await wait(60); } };
  const reset = (x = 750, y = 110) => js(`{const t=__test;t.stopFocus();t.state.size=98;t.state.inset=40;t.state.sides={};t.setWindows([]);t.clock(14);t.idle(0);t.busy(false);t.place(${x},${y});t.stance('foot',1,'folded',0);t.hero.gesture=null;t.run(.3,true);document.body.style.background='#e9ecf1';0}`);

  // Pointer
  await reset(); await move(600, 200); await js('__test.run(.9,true)'); const a = await js('__test.hero.cur.head.y');
  await move(900, 200); await js('__test.run(.9,true)'); const b = await js('__test.hero.cur.head.y');
  check('head follows the pointer', Math.abs(a - b) > 0.6 && Math.sign(a) !== Math.sign(b), `${a.toFixed(2)} ${b.toFixed(2)}`);
  await reset(); await move(850, 210); await js('__test.idle(5);__test.run(1.5,true)'); check('reaches for a resting pointer', (await play()).reach); await shot('play-reach');
  await reset(); await move(930, 330); await js('__test.idle(20);__test.eager()');
  check('hangs from the pointer', await until("t.mode==='dangle'", 40)); await js('__test.run(3)'); await shot('play-dangle');
  let above = 0; for (let i = 0; i < 12; i++) { const [m, b] = await js('__test.run(.1,false,true);[__test.mode,__test.body.y-__test.play.mouse.y]'); if (m === 'dangle' && b > -20) above++; }
  check('hangs below the pointer, not over it', above === 0);
  const d = await js('({m:__test.mode,len:Math.hypot(__test.body.x-__test.play.mouse.x,__test.body.y-__test.play.mouse.y),hit:__test.hero.hit(__test.play.mouse.x,__test.play.mouse.y)})');
  check('stays on a short line, pointer still clickable', (d.m !== 'dangle' || d.len < 130) && !d.hit, Math.round(d.len) + 'px');
  await js('__test.run(.05)'); await move(300, 150); await js('__test.run(.1)'); check('lets go when it moves fast', (await js('__test.mode')) !== 'dangle');
  check('and goes back to hanging', await until("t.mode==='hang'||t.mode==='rest'||t.mode==='floor'", 40));
  await reset(); const before = (await play()).dangled; await move(930, 330); await js('__test.eager();for(let i=0;i<440;i++){__test.idle(0);__test.run(.05,false,true)}');
  check('leaves the pointer alone while typing', (await play()).dangled === before);
  await reset(); await js('__test.state.cursor=false'); await move(930, 330); await js('__test.idle(20);__test.eager();__test.run(22,false,true)');
  check('pointer play can be turned off', (await play()).dangled === before); await js('__test.state.cursor=true');

  // Petting and poking
  await reset(); let c = await centre(); const pets = (await play()).pets;
  for (let i = 0; i < 9; i++) { await move(c.x + (i % 2 ? 9 : -9), c.y); await js('__test.run(.02,true)'); }
  check('petting makes them happy', (await play()).pets === pets + 1, await js('__test.hero.gesture')); await js('__test.run(.7,true)'); await shot('play-pet');
  await reset(); c = await centre(); await move(c.x - 200, c.y); await move(c.x + 200, c.y); check('just passing over does nothing', (await play()).pets === pets + 1);
  await reset(); await move((await centre()).x, (await centre()).y); await tap(7); await wait(60); await js('__test.run(3,true)');
  const s = await js('({s:__test.play.sulk,g:__test.hero.gesture,yaw:Math.abs(Math.cos(__test.hero.yaw)+1),parked:__test.parked})');
  check('too many pokes: back turned, arms folded', s.s > 0 && s.g === 'sulk' && s.yaw < 0.15 && !s.parked); await shot('play-sulk');
  await js('__test.run(5,true)'); check('and they forgive you', (await play()).sulk === 0 && !(await js('__test.hero.gesture')));

  // Naps
  await reset(1200); await move(5, 790); await js('__test.clock(23);__test.idle(300)');
  check('naps late at night when you are away', await until('t.play.asleep', 40)); await js('__test.run(3)'); await shot('play-nap');
  const p1 = await js('[__test.body.x,__test.body.y]'); await js('__test.run(120,false,true)');
  const n = await play(); check('keeps sleeping', n.asleep && n.hammock === 1); void p1;
  await js('__test.run(.02)'); await js('__test.idle(0)'); await tap(1); await wait(80); check('a click wakes them', (await play()).waking); await js('__test.run(.8)'); await shot('play-wake');
  check('then they swing off and the hammock goes', await until("!t.perch&&t.play.hammock===0", 20));
  await reset(1200); await js('__test.clock(3);__test.idle(300)'); await until('t.play.asleep', 40); await js('__test.clock(6)'); check('wakes in the morning', await until('!t.play.napping', 12));
  await reset(1200); await js('__test.clock(14);__test.idle(300);__test.run(40,false,true)'); check('no naps in the daytime', !(await play()).napping);
  await reset(1200); await js('__test.state.naps=false;__test.clock(23);__test.idle(300);__test.run(40,false,true)'); check('naps can be turned off', !(await play()).napping); await js('__test.state.naps=true');
  await reset(300); await js('__test.goNap(true)'); check('nap now works in the daytime', await until('t.play.asleep', 40));

  // Focus timer
  await reset(700); await js(`__test.setWindows([{id:5,x:900,y:320,w:500,free:[[910,1390]]}]);__test.startFocus(25)`); await wait(60);
  check('focus: goes and sits', await until("t.mode==='rest'&&t.perch==='app'", 40));
  const q0 = await js('__test.counts'); await js('__test.advance(15*60000);__test.run(90,false,true)'); await js('__test.run(.02)'); const q1 = await js('__test.counts');
  check('focus: stays quiet', q0.gestured === q1.gestured && q0.thrown === q1.thrown && (await js('__test.perch')) === 'app'); await shot('play-focus');
  await js('__test.advance(10*60000)'); check('focus: drops down when time is up', await until("t.mode==='floor'", 12));
  await js('__test.run(3.4)'); check('focus: celebrates', (await js('__test.hero.gesture')) === 'cheer' && !(await play()).focus); await shot('play-party');
  check('focus: back to normal after', await until("t.mode==='hang'", 60));
  await reset(700); await js(`__test.setWindows([{id:5,x:600,y:320,w:500,free:[[610,1090]]}]);__test.startFocus(50)`); await wait(60); await until("t.perch==='app'", 40);
  await js('__test.startFocus(0)'); check('focus: can be stopped', !(await play()).focus);
  await reset(700); await js('__test.startFocus(25)'); await wait(60); await js('__test.run(60,false,true)'); check('focus: fine with no windows open', (await play()).focus); await js('__test.stopFocus()');
  console.log(failed ? `${failed} FAILED` : 'all play checks passed');
};
