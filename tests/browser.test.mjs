// Plays the real page in WebKit with touch. Run: node tests/browser.test.mjs  (pictures go to tests/shots)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium, webkit } from 'playwright';
import { serve } from './server.mjs';

const out = 'tests/shots/';
fs.mkdirSync(out, { recursive: true });
execFileSync('node', ['tools/update-sw.mjs', '--check'], { stdio: 'inherit' });

const rewrite = {};
const { server, url } = await serve(0, rewrite);
const browser = await webkit.launch();
const botSource = fs.readFileSync('tests/bot.js', 'utf8').replace('export class Bot', 'window.Bot = class Bot');
const PORTRAIT = { width: 820, height: 1180 }, LANDSCAPE = { width: 1180, height: 820 };
const CATS = ['ginger', 'dixie', 'kitten', 'orange', 'hercules', 'binx', 'gizmo'];
const problems = [];
const only = process.argv[2];

async function open({ engine = browser, ...options } = {}) {
  const ctx = await engine.newContext({ viewport: PORTRAIT, hasTouch: true, deviceScaleFactor: 2, ...options });
  const page = await ctx.newPage();
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/registration blocked by Playwright/.test(m.text())) problems.push(m.text()); });
  page.on('pageerror', e => problems.push(e.stack || String(e)));
  page.on('request', r => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) problems.push('outside request ' + r.url()); });
  await page.goto(url + '#test');
  await ready(page);
  return { ctx, page };
}
const ready = page => page.waitForSelector('#title:not([hidden])', { timeout: 60000 });
const state = page => page.evaluate(() => ({ screen: kittyKrunch.screen, state: kittyKrunch.game?.state, lives: kittyKrunch.game?.lives, score: kittyKrunch.game?.score, level: kittyKrunch.game?.level }));
const start = async page => { await page.tap('#to-choose'); await page.tap('#play'); await page.waitForTimeout(500); };
// A finger drag, as touch pointer events.
const swipe = (page, dx, dy) => page.evaluate(([dx, dy]) => {
  const el = document.getElementById('board'), x = 400, y = 500;
  const fire = (t, a, b) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', clientX: a, clientY: b }));
  fire('pointerdown', x, y);
  for (let i = 1; i <= 4; i++) fire('pointermove', x + dx * i / 4, y + dy * i / 4);
  fire('pointerup', x + dx, y + dy);
}, [dx, dy]);
const noScroll = async (page, what) => assert.deepEqual(await page.evaluate(() => [scrollX, scrollY, document.querySelector('main').scrollTop, document.documentElement.scrollLeft]), [0, 0, 0, 0], what + ' scrolled');
async function test(name, fn) {
  if (only && !name.includes(only)) return;
  const before = problems.length, t = Date.now();
  await fn();
  assert.deepEqual(problems.slice(before), [], name + ': console problems');
  console.log(`ok  ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
}

await test('choice screen shows all seven cats without scrolling', async () => {
  for (const [label, viewport] of [['portrait', PORTRAIT], ['landscape', LANDSCAPE]]) {
    const { ctx, page } = await open({ viewport, serviceWorkers: 'block' });
    await page.tap('#to-choose');
    assert.equal(await page.textContent('#picked-name'), 'Ginger');
    for (const cat of CATS) {
      if (cat !== 'ginger') await page.tap(`[data-cat=${cat}]`);
      const boxes = await page.$$eval('#picked-cat, #picked-name, #others button, #play, #seg-choose button', els => els.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
      assert.equal(boxes.length, 1 + 1 + 6 + 1 + 3);
      for (const [l, t, r, b] of boxes) assert(l >= 0 && t >= 0 && r <= viewport.width && b <= viewport.height, `${label}: something is cut off`);
      await page.waitForTimeout(60);
      if (label === 'portrait') await page.screenshot({ path: `${out}pick-${cat}-chomp.png` });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${out}pick-${cat}-${label}.png` });
    }
    await page.reload(); await ready(page);
    await page.tap('#to-choose');
    assert.equal(await page.textContent('#picked-name'), 'Gizmo', 'last cat is remembered');
    await ctx.close();
  }
});

await test('nothing is cut off on other iPad sizes', async () => {
  const { ctx, page } = await open({ serviceWorkers: 'block' });
  // Room taken by the status bar and home bar when opened from the home screen.
  await page.evaluate(() => { document.documentElement.style.setProperty('--st', '24px'); document.documentElement.style.setProperty('--sb', '20px'); });
  for (const [a, b] of [[744, 1133], [768, 1024], [820, 1180], [834, 1194], [1024, 1366], [1032, 1376]]) for (const [width, height] of [[a, b], [b, a]]) {
    await page.setViewportSize({ width, height });
    for (const [screen, go, back] of [['title'], ['choose', '#to-choose', '#choose .round'], ['help', '[data-go=help]', '#help .round'], ['settings', '#title [data-go=settings]', '#settings .round'], ['collection', '[data-go=collection]', '#collection .round']]) {
      if (go) await page.tap(go);
      const cut = await page.$$eval(`#${screen} button, #${screen} p, #${screen} canvas, #${screen} h1, #${screen} h2, #${screen} h3, #${screen} label, #${screen} article`, els => els.map(e => [e.id || e.textContent.trim().slice(0, 20), e.getBoundingClientRect()]).filter(([, q]) => q.width && (q.left < 0 || q.top < 24 || q.right > innerWidth || q.bottom > innerHeight - 20)).map(q => q[0]));
      assert.deepEqual(cut, [], `${screen} at ${width}x${height}`);
      if (screen === 'choose') {
        const overlap = await page.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), a = q('#picked-best'), o = q('#others'), s = q('.start'); const hit = (m, n) => m.left < n.right && n.left < m.right && m.top < n.bottom - 1 && n.top < m.bottom - 1; return hit(a, o) || hit(o, s) || hit(a, s); });
        assert(!overlap, `choice screen overlaps at ${width}x${height}`);
      }
      if ([744, 1133].includes(width)) await page.screenshot({ path: `${out}mini-${width}-${screen}.png` });
      if (back) await page.tap(back);
    }
  }
  await ctx.close();
});

await test('cat frames share one canvas and do not jump', async () => {
  const { ctx, page } = await open({ serviceWorkers: 'block' });
  const report = await page.evaluate(async cats => {
    const { images } = await import('./js/assets.js');
    const frames = ['idle', 'blink', 'ear_twitch', 'chomp_half', 'chomp_open', 'happy', 'caught'], bad = [];
    const box = img => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, 256, 256).data; let l = 256, r = 0, t = 256;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 40) { const p = i >> 2, a = p % 256, b = p >> 8; l = Math.min(l, a); r = Math.max(r, a); t = Math.min(t, b); }
      return [l, r, t];
    };
    for (const cat of cats) {
      const base = box(images[`${cat}/idle`]);
      for (const f of frames) {
        const img = images[`${cat}/${f}`], b = box(img);
        if (img.naturalWidth !== 256 || img.naturalHeight !== 256) bad.push(`${cat}/${f} size`);
        if (Math.abs(b[0] - base[0]) > (f === 'ear_twitch' ? 6 : 3) || Math.abs(b[1] - base[1]) > 3 || Math.abs(b[2] - base[2]) > (f === 'ear_twitch' ? 14 : 3)) bad.push(`${cat}/${f} moved ${base} -> ${b}`);
      }
    }
    return bad;
  }, CATS);
  assert.deepEqual(report, []);
  await ctx.close();
});

await test('every cat in the maze, every animal mood', async () => {
  const { ctx, page } = await open({ serviceWorkers: 'block' });
  for (const cat of CATS) {
    await page.evaluate(c => { kittyKrunch.store.lastCat = c; }, cat);
    await page.tap('#to-choose'); await page.tap('#play'); await page.waitForTimeout(450);
    await swipe(page, -90, 0); await page.waitForTimeout(700);
    assert.equal((await state(page)).state, 'play');
    await page.screenshot({ path: `${out}maze-${cat}.png` });
    if (cat !== 'gizmo') { await page.tap('#pause-btn'); await page.tap('#quit'); await page.tap('#over [data-go=title]'); }
  }
  // Scared, returning home, playing dead, scent cloud, caught, cleared.
  const pose = (name, f, wait = 150) => page.evaluate(f).then(() => page.waitForTimeout(wait)).then(() => page.screenshot({ path: `${out}mood-${name}.png` }));
  await page.evaluate(() => { const g = kittyKrunch.game, m = g.maze; [16, 24, 106, 112].forEach((at, i) => Object.assign(g.chasers[i], { mode: 'out', at, dir: -1, t: 0, wait: 0 })); });
  await pose('scared', () => { const g = kittyKrunch.game; g.scaredLeft = 6; g.chasers.forEach((c, i) => { c.scared = i !== 1; }); g.chasers[1].mode = 'home'; });
  await pose('dead', () => { const g = kittyKrunch.game; g.scaredLeft = 0; g.chasers.forEach(c => { c.scared = false; }); g.chasers[3].dead = 1.6; g.clouds.push({ at: g.chasers[2].at, life: 3, max: 4 }, { at: g.cat.at, life: 3, max: 4 }); });
  await pose('caught', () => { const g = kittyKrunch.game; g.setState('caught'); }, 400);
  await pose('clear', () => { const g = kittyKrunch.game; g.setState('clear'); g.emit('clear'); }, 300);
  await ctx.close();
});

await test('swiping, buffered turns, keyboard and arrows', async () => {
  const { ctx, page } = await open({ serviceWorkers: 'block' });
  for (const viewport of [PORTRAIT, LANDSCAPE]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(200);
    await page.evaluate(() => { if (kittyKrunch.screen === 'pause') document.getElementById('quit').click(); if (kittyKrunch.screen === 'over') document.querySelector('#over [data-go=title]').click(); });
    await start(page);
    const where = () => page.evaluate(() => { const r = kittyKrunch.renderer; return r.px(...kittyKrunch.game.pos(kittyKrunch.game.cat)).map(v => v / r.u); });
    const room = await page.evaluate(() => { const g = kittyKrunch.game, m = g.maze; return m.exits(m.start).map(d => kittyKrunch.renderer.turn(d)); });
    const dirs = [[0, -90], [90, 0], [0, 90], [-90, 0]];
    for (const d of [room[0], (room[0] + 2) % 4]) {
      const a = await where();
      await swipe(page, ...dirs[d]); await page.waitForTimeout(150);
      const b = await where();
      assert(Math.sign(b[0] - a[0]) === Math.sign(dirs[d][0]) || dirs[d][0] === 0, 'moved the wrong way');
      assert((b[0] - a[0]) * dirs[d][0] + (b[1] - a[1]) * dirs[d][1] > 0, 'did not follow the swipe');
    }
    await noScroll(page, 'swiping');
  }
  // A turn asked for early is remembered until it is possible.
  const turned = await page.evaluate(() => {
    const g = kittyKrunch.game, m = g.maze; g.placeAll(); while (g.stateTime < 0.4) g.step();
    const first = m.exits(m.start)[0]; g.steer(first); g.step(); g.step();
    let i = m.next(m.start, first), side;
    while (!(side = m.exits(i).find(d => d % 2 !== first % 2)) && side !== 0) i = m.next(i, first);
    g.steer(side);
    for (let n = 0; n < 600 && g.cat.dir !== side; n++) g.step();
    return g.cat.dir === side && g.state === 'play';
  });
  assert(turned, 'early turn was forgotten');
  await page.keyboard.press('p'); assert.equal((await state(page)).screen, 'pause');
  await page.tap('#pause [data-go=settings]'); await page.tap('#set-arrows'); await page.tap('#settings [data-back]');
  assert.equal((await state(page)).screen, 'pause');
  await page.tap('#resume'); await page.waitForTimeout(1100);
  for (const viewport of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(100);
    if ((await state(page)).screen === 'pause') { await page.tap('#resume'); await page.waitForTimeout(1100); }
    const ok = await page.evaluate(() => { const r = kittyKrunch.renderer, d = devicePixelRatio, p = document.getElementById('pad').getBoundingClientRect(), W = (r.flip ? r.maze.h : r.maze.w) * r.u / d, H = (r.flip ? r.maze.w : r.maze.h) * r.u / d; return p.right <= innerWidth && p.bottom <= innerHeight && (p.left >= r.x0 / d + W - 15 || p.top >= r.y0 / d + H - 15); });
    assert(ok, 'arrows overlap the room');
    await page.screenshot({ path: `${out}arrows-${viewport.width}.png` });
  }
  await page.evaluate(() => { const g = kittyKrunch.game; g.placeAll(); });
  await page.waitForTimeout(450);
  const d = await page.evaluate(() => kittyKrunch.renderer.turn(kittyKrunch.game.maze.exits(kittyKrunch.game.maze.start)[0]));
  await page.tap(`#pad [data-dir="${d}"]`); await page.waitForTimeout(100);
  assert.equal((await state(page)).state, 'play', 'arrow button starts the cat');
  await page.keyboard.press(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][(d + 2) % 4]); await page.waitForTimeout(60);
  assert.equal(await page.evaluate(() => kittyKrunch.renderer.turn(kittyKrunch.game.cat.want)), (d + 2) % 4, 'keyboard');
  await ctx.close();
});

await test('pause button, hidden app and rotation', async () => {
  const { ctx, page } = await open({ serviceWorkers: 'block' });
  await start(page); await swipe(page, 90, 0); await page.waitForTimeout(300);
  await page.tap('#pause-btn');
  const t = await page.evaluate(() => kittyKrunch.game.time); await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => kittyKrunch.game.time), t, 'time stands still while paused');
  await page.tap('#resume'); assert.equal((await state(page)).screen, 'game'); await page.waitForTimeout(1200);
  assert((await page.evaluate(() => kittyKrunch.game.time)) > t);
  await page.setViewportSize(LANDSCAPE); await page.waitForTimeout(200);
  assert.equal((await state(page)).screen, 'pause', 'rotation pauses');
  await page.screenshot({ path: `${out}rotated.png` });
  await page.tap('#resume'); await page.waitForTimeout(1000);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal((await state(page)).screen, 'pause', 'hiding pauses');
  await ctx.close();
});

await test('losing all lives, saved scores, changing cats', async () => {
  const { ctx, page } = await open({ serviceWorkers: 'block' });
  await page.tap('#to-choose'); await page.tap('[data-cat=binx]'); await page.tap('#play'); await page.waitForTimeout(450);
  for (let life = 3; life > 0; life--) {
    assert.equal((await state(page)).lives, life);
    await page.waitForTimeout(400);
    const d = await page.evaluate(() => kittyKrunch.renderer.turn(kittyKrunch.game.maze.exits(kittyKrunch.game.maze.start)[0]));
    await swipe(page, ...[[0, -90], [90, 0], [0, 90], [-90, 0]][d]);
    await page.waitForTimeout(300);
    await page.evaluate(() => { const g = kittyKrunch.game; Object.assign(g.chasers[0], { mode: 'out', at: g.cat.at, dir: -1, t: 0 }); });
    await page.waitForFunction(() => kittyKrunch.game.state === 'caught');
    await page.waitForFunction(() => kittyKrunch.game.state !== 'caught');
  }
  assert.equal((await state(page)).screen, 'over');
  const { score } = await state(page);
  assert(score > 0);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}over.png` });
  await page.tap('#again'); assert.deepEqual([(await state(page)).screen, (await state(page)).lives, (await state(page)).score], ['game', 3, 0]);
  await page.tap('#pause-btn'); await page.tap('#quit'); await page.tap('#change');
  assert.equal((await state(page)).screen, 'choose');
  assert.equal(await page.textContent('#picked-best'), `Best ${score}`);
  await page.tap('[data-cat=dixie]'); await page.tap('#play');
  assert.equal(await page.evaluate(() => kittyKrunch.renderer.catId), 'dixie');
  await page.reload(); await ready(page); await page.tap('#to-choose');
  assert.equal(await page.textContent('#picked-name'), 'Dixie');
  assert.match(await page.textContent('[data-cat=binx]'), new RegExp(`Best ${score}`));
  await ctx.close();
});

await test('extra life, antiques and Collection', async () => {
  const { ctx, page } = await open({ serviceWorkers: 'block' });
  await start(page); await swipe(page, 90, 0);
  for (let i = 0; i < 5; i++) await page.evaluate(() => { const g = kittyKrunch.game; g.antique = null; g.showAntique(); g.antique.at = g.cat.at; g.cat.t = 0; g.eat(); kittyKrunch.fast(0.02); });
  await page.waitForTimeout(150); await page.screenshot({ path: `${out}antique.png` });
  assert.equal(await page.evaluate(() => kittyKrunch.store.collection.length), 5);
  await page.evaluate(() => { const g = kittyKrunch.game; g.addScore(10000 - g.score); });
  assert.equal((await state(page)).lives, 4);
  await page.evaluate(() => kittyKrunch.game.addScore(20000));
  assert.equal((await state(page)).lives, 4, 'only one extra life');
  await page.tap('#pause-btn'); await page.tap('#quit'); await page.tap('#over [data-go=title]'); await page.tap('[data-go=collection]');
  assert.equal(await page.textContent('#found-count'), '5 of 5');
  for (const v of [PORTRAIT, LANDSCAPE]) {
    await page.setViewportSize(v); await page.waitForTimeout(150);
    await page.screenshot({ path: `${out}collection-${v.width}.png` });
    for (const [b, r] of await page.$$eval('#cards article, #cards p', e => e.map(x => { const q = x.getBoundingClientRect(); return [q.bottom, q.right]; }))) assert(b <= v.height && r <= v.width, 'Collection cut off');
  }
  await ctx.close();
});

await test('sound starts on a tap and has separate switches', async () => {
  // Some WebKit builds (Windows) have no Web Audio; use Chrome or Edge for this one test there.
  const probe = await browser.newPage();
  const has = await probe.evaluate(() => typeof AudioContext !== 'undefined');
  await probe.close();
  let engine = browser;
  if (!has) {
    engine = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch({ channel: 'chrome' })).catch(() => null);
    if (!engine) { console.log('    no Web Audio in this browser: SKIPPED'); return; }
    console.log('    this WebKit build has no Web Audio, using ' + engine.browserType().name());
  }
  const { ctx, page } = await open({ engine, serviceWorkers: 'block' });
  assert.equal(await page.evaluate(() => kittyKrunch.sound.ctx), null, 'silent before a tap');
  await page.tap('[data-go=settings]'); await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => kittyKrunch.sound.ctx.state), 'running');
  const gain = () => page.evaluate(() => kittyKrunch.sound.tune.gain.value);
  await page.waitForTimeout(900); assert(await gain() > 0.1);
  const level = await page.evaluate(async () => {
    const s = kittyKrunch.sound, a = s.ctx.createAnalyser(), d = new Float32Array(a.fftSize = 2048);
    s.tune.connect(a); s.fx.connect(a);
    let peak = 0;
    for (let i = 0; i < 120; i++) { await new Promise(r => setTimeout(r, 25)); if (i % 20 === 5) s.play('fish'); a.getFloatTimeDomainData(d); for (const v of d) peak = Math.max(peak, Math.abs(v)); }
    return peak;
  });
  console.log('    loudest moment: ' + level.toFixed(2));
  assert(level > 0.02 && level < 1, 'silent or clipping');
  await page.tap('#set-music'); await page.waitForTimeout(1500); assert(await gain() < 0.01, 'music off');
  assert.equal(await page.evaluate(() => kittyKrunch.sound.sound), true, 'effects still on');
  await page.tap('#set-sound'); assert.equal(await page.evaluate(() => kittyKrunch.sound.sound), false);
  await page.tap('#set-music'); await page.waitForTimeout(1500); assert(await gain() > 0.1, 'music back on');
  // Every sound can be made without an error.
  await page.evaluate(() => { const s = kittyKrunch.sound; s.setSound(true); for (const n of ['kibble', 'fish', 'bump', 'antique', 'antiqueShown', 'caught', 'clear', 'extraLife', 'over', 'scent', 'cloud', 'spotted', 'playDead', 'tap', 'chomp']) s.play(n); for (let b = 0; b < 32; b++) s.playBar(b, s.ctx.currentTime + b * 0.01); });
  await page.reload(); await ready(page);
  assert.deepEqual(await page.evaluate(() => kittyKrunch.store.settings.sound), false, 'switch is remembered');
  await ctx.close();
  if (engine !== browser) await engine.close();
});

await test('reduced motion', async () => {
  const { ctx, page } = await open({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  assert.equal(await page.evaluate(() => kittyKrunch.renderer.still.matches), true);
  await start(page); await swipe(page, 90, 0); await page.waitForTimeout(600);
  assert.equal(await page.evaluate(() => kittyKrunch.renderer.particles.length), 0);
  await ctx.close();
});

await test('offline play and automatic updates', async () => {
  const { ctx, page } = await open();
  if (!await page.evaluate(() => 'serviceWorker' in navigator)) { console.log('    service workers are not available in this WebKit build: SKIPPED'); await ctx.close(); return; }
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 60000 });
  // Publish a "new version": it should download, then take over on the title screen.
  rewrite['sw.js'] = s => s.replace(/VERSION = '(.*?)'/, "VERSION = 'newer'");
  await page.reload(); await ready(page);
  await page.waitForFunction(async () => (await caches.keys()).join() === 'kitty-krunch-newer', null, { timeout: 60000 });
  await page.waitForTimeout(800); await ready(page);
  // Now with no server at all.
  await new Promise(ok => { server.closeAllConnections(); server.close(ok); });
  await page.reload(); await ready(page);
  await start(page); await swipe(page, 90, 0); await page.waitForTimeout(300);
  assert.equal((await state(page)).state, 'play', 'plays offline');
  await ctx.close();
  delete rewrite['sw.js'];
  await new Promise(ok => server.listen(new URL(url).port, ok));
});

await test('automated player: five rooms on each difficulty', async () => {
  for (const difficulty of ['relaxed', 'normal', 'hard']) {
    const { ctx, page } = await open({ viewport: difficulty === 'normal' ? LANDSCAPE : PORTRAIT, serviceWorkers: 'block' });
    await page.addScriptTag({ content: botSource });
    await page.evaluate(d => { kittyKrunch.store.settings.difficulty = d; }, difficulty);
    await start(page);
    const result = await page.evaluate(async () => {
      const g = kittyKrunch.game; g.lives = 99; g.extraLifeGiven = true;
      const bot = new Bot(g); let caught = 0, was = '';
      kittyKrunch.beforeTick = game => { bot.tick(1 / 120); if (game.state === 'caught' && was !== 'caught') caught++; was = game.state; };
      const slow = [];
      while (g.level < 5 && g.time < 3000) {
        kittyKrunch.fast(0.5);
        const t = performance.now();
        await new Promise(requestAnimationFrame);
        slow.push(performance.now() - t);
      }
      kittyKrunch.beforeTick = null;
      slow.sort((a, b) => a - b);
      return { level: g.level, seconds: Math.round(g.time), caught, score: g.score, frame: Math.round(slow[slow.length >> 1]) };
    });
    assert.equal(result.level, 5, difficulty + ' did not finish five rooms');
    console.log(`    ${difficulty}: five rooms in ${result.seconds}s of play, caught ${result.caught} times, ${result.score} points`);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}bot-${difficulty}.png` });
    await ctx.close();
  }
});

await browser.close();
server.close();
console.log('\nAll browser checks passed, no console errors.');
