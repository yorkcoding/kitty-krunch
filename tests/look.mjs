// Takes a picture of every screen in both orientations: node tests/look.mjs  (saved in tests/shots)
import { webkit } from 'playwright';
import fs from 'node:fs';
import { serve } from './server.mjs';
const out = 'tests/shots/';
fs.mkdirSync(out, { recursive: true });
const { server, url } = await serve();
const browser = await webkit.launch();
const only = process.argv[2];
for (const [name, viewport] of [['portrait', { width: 820, height: 1180 }], ['landscape', { width: 1180, height: 820 }]]) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('console', m => console.log(name, m.type(), m.text()));
  page.on('pageerror', e => console.log(name, 'ERROR', e.stack));
  const shot = async n => { if (!only || n.includes(only)) await page.screenshot({ path: `${out}${name}-${n}.png` }); };
  await page.goto(url + '#test');
  await page.waitForSelector('#title:not([hidden])', { timeout: 60000 });
  await page.waitForTimeout(500);
  await shot('title');
  for (const s of ['help', 'settings']) { await page.tap(`[data-go=${s}]`); await page.waitForTimeout(150); await shot(s); await page.tap(`#${s} .round`); }
  await page.evaluate(() => { kittyKrunch.store.collection = ['teapot', 'oil_lamp', 'vase']; kittyKrunch.store.best = { ginger: 12840, binx: 3310 }; });
  await page.tap('[data-go=collection]'); await page.waitForTimeout(200); await shot('collection'); await page.tap('#collection .round');
  await page.tap('#to-choose'); await page.waitForTimeout(500); await shot('choose');
  for (const c of ['dixie', 'kitten', 'orange', 'hercules', 'binx', 'gizmo', 'ginger']) {
    await page.tap(`[data-cat=${c}]`); await page.waitForTimeout(700); await shot('choose-' + c);
  }
  await page.tap('#play'); await page.waitForTimeout(600); await shot('ready');
  for (let room = 0; room < 5; room++) {
    await page.evaluate(room => {
      const g = kittyKrunch.game; g.loadLevel(room); g.emit('level'); kittyKrunch.fast(0.01); g.time = 0;
      while (g.state !== 'play') { g.step(); g.steer(g.maze.exits(g.maze.start)[0]); }
      document.getElementById('banner').hidden = true;
      let n = 0; g.lives = 50;
      while (n++ < 120 * 14 || g.state !== 'play') { if (n % 30 === 0) { const e = g.maze.exits(g.cat.at); g.steer(e[(n / 30 * 7 + room) % e.length | 0]); } if (g.state === 'ready') g.steer(0); g.step(); }
      g.events.length = 0;
      g.showAntique(); g.events.length = 0; g.lives = 3;
    }, room);
    await page.waitForTimeout(250); await shot('room' + (room + 1));
  }
  await page.tap('#pause-btn'); await page.waitForTimeout(150); await shot('pause');
  await page.tap('#quit'); await page.waitForTimeout(300); await shot('over');
  await ctx.close();
}
await browser.close(); server.close();
