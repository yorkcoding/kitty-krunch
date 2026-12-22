// Screens, input, the game loop, saving and updates.
import { CATS, CHASERS, ANTIQUES, ROOMS, DIFFICULTY } from './data.js';
import { Game, STEP } from './sim.js';
import { Renderer } from './render.js';
import { loadAll } from './assets.js';
import { MenuCat, updateMenuCats } from './menucat.js';
import { sound } from './audio.js';
import { store, save, recordScore } from './store.js';

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-US');
const catOf = id => CATS.find(c => c.id === id) || CATS[0];

let screen = 'loading';
let game = null;       // the current game, kept while paused
let playingCat = null; // the cat used in this game
let renderer, titleCat, pickedCat, overCat;
let hold = 0;          // short breather after resuming
let newBest = false;
let roomNote = 0;
let redraw = false;
let back = 'title';

// ---------- Screens ----------
const OVER_GAME = ['pause', 'over'];
function show(name) {
  if (name === 'settings') back = screen;
  screen = name;
  document.body.dataset.screen = name;
  for (const s of document.querySelectorAll('main > section')) {
    s.hidden = !(s.id === name || (s.id === 'game' && OVER_GAME.includes(name)));
  }
  document.body.toggleAttribute('data-over-game', name === 'game' || OVER_GAME.includes(name));
  sound.duck(name === 'pause' || name === 'over');
  if (name === 'title') { drawShelf(); applyUpdate(); }
  if (name === 'choose') drawChooser();
  if (name === 'collection') drawCollection();
  if (name === 'settings') drawSettings();
  if (name === 'game' || name === 'pause' || name === 'over') redraw = true;
  updateMenuCats(0); // no empty frame while a screen opens
}

function drawShelf() {
  $('shelf').innerHTML = ANTIQUES.map(a => `<img src="assets/antiques/${a.id}.png" alt="">`).join('');
}

function bestText(id) { return store.best[id] ? 'Best ' + fmt(store.best[id]) : 'No score yet'; }

function drawChooser() {
  const cat = catOf(store.lastCat);
  if (!pickedCat) pickedCat = new MenuCat($('picked-cat'), cat.id, { big: true });
  else if (pickedCat.catId !== cat.id) pickedCat.set(cat.id);
  $('picked-cat').setAttribute('role', 'img');
  $('picked-cat').setAttribute('aria-label', cat.name);
  $('picked-name').textContent = cat.name;
  $('picked-best').textContent = bestText(cat.id);
  $('others').replaceChildren(...CATS.filter(c => c !== cat).map(c => {
    const b = document.createElement('button'), canvas = document.createElement('canvas');
    b.dataset.cat = c.id;
    if (c.star) { b.className = 'star'; b.innerHTML = '<svg aria-hidden="true"><use href="#i-star"/></svg>'; }
    b.prepend(canvas);
    b.append(c.name);
    const s = document.createElement('small');
    s.textContent = bestText(c.id);
    b.append(s);
    b.addEventListener('click', () => chooseCat(c.id));
    new MenuCat(canvas, c.id);
    return b;
  }));
  segments();
}
function chooseCat(id) {
  store.lastCat = id;
  save();
  drawChooser();
  pickedCat.pick();
  updateMenuCats(0);
  sound.play('chomp');
}

function segments() {
  for (const id of ['seg-choose', 'seg-settings']) {
    $(id).replaceChildren(...Object.entries(DIFFICULTY).map(([key, d]) => {
      const b = document.createElement('button');
      b.textContent = d.name;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', store.settings.difficulty === key);
      b.addEventListener('click', () => { store.settings.difficulty = key; save(); segments(); sound.play('tap'); });
      return b;
    }));
  }
}
function drawSettings() {
  for (const k of ['music', 'sound', 'arrows']) $('set-' + k).checked = store.settings[k];
  $('diff-note').hidden = back !== 'pause';
  segments();
}
function applySettings() {
  sound.setMusic(store.settings.music);
  sound.setSound(store.settings.sound);
  document.body.classList.toggle('arrows', store.settings.arrows);
}

function drawCollection() {
  $('found-count').textContent = `${store.collection.length} of ${ANTIQUES.length}`;
  $('cards').innerHTML = ANTIQUES.map(a => {
    const found = store.collection.includes(a.id);
    return `<article class="card${found ? '' : ' missing'}"><img src="assets/antiques/${a.id}.png" alt=""><div><h3>${found ? a.name : 'Not found yet'}</h3><p>${found ? a.fact : 'Watch the aisles. It will turn up while you play.'}</p></div></article>`;
  }).join('');
}

// ---------- Game ----------
function newGame() {
  playingCat = catOf(store.lastCat).id;
  game = new Game({ difficulty: store.settings.difficulty, collected: store.collection, seed: (Math.random() * 1e9) | 0 });
  newBest = false;
  hold = 0;
  roomNote = 0;
  renderer.reset();
  show('game');
  layout();
  hud(true);
  roomTitle();
  banner(ROOMS[game.room].name, startHint());
}
const startHint = () => store.settings.arrows ? 'Swipe or tap an arrow to start' : 'Swipe to start';

function banner(title, text = '') {
  $('banner').hidden = !title;
  if (title) { $('banner').firstElementChild.textContent = title; $('banner').lastElementChild.textContent = text; }
}
function roomTitle() {
  $('room').innerHTML = `${ROOMS[game.room].name}<small>Room ${game.level + 1}</small>`;
}
const shown = {};
function hud(force) {
  if (force || shown.score !== game.score) {
    shown.score = game.score;
    $('score').textContent = fmt(game.score);
    if (recordScore(playingCat, game.score)) newBest = true;
    $('best').textContent = fmt(store.best[playingCat] || 0);
  }
  const lives = game.state === 'over' ? 0 : game.lives;
  if (force || shown.lives !== lives) {
    shown.lives = lives;
    $('lives').setAttribute('aria-label', `${lives} lives`);
    $('lives').innerHTML = `<img src="assets/cats/${playingCat}_idle.png" alt="">`.repeat(Math.min(5, lives));
  }
}

function layout() {
  if (!game) return;
  const w = window.innerWidth, h = window.innerHeight, css = getComputedStyle($('probe'));
  const px = k => parseFloat(css[k]) || 0;
  const top = px('paddingTop') + 74, bottom = px('paddingBottom') + 10, left = px('paddingLeft') + 10, right = px('paddingRight') + 10;
  const area = { x: left, y: top, w: w - left - right, h: h - top - bottom };
  if (store.settings.arrows) { if (w > h) area.w -= 214; else area.h -= 222; }
  renderer.layout(w, h, area, game.room, playingCat);
  redraw = true;
}

function handle(e) {
  renderer.onEvent(e);
  sound.play(e.type);
  switch (e.type) {
    case 'go': banner(''); break;
    case 'ready': banner(game.lives === 1 ? 'Last life' : `${game.lives} lives left`, startHint()); break;
    case 'clear': banner('Room cleared!'); break;
    case 'level': renderer.reset(); layout(); roomTitle(); banner(ROOMS[game.room].name, startHint()); break;
    case 'extraLife': note('Extra life!'); break;
    case 'antique':
      if (e.isNew) { store.collection = [...game.collected]; save(); }
      note(ANTIQUES.find(a => a.id === e.id).name, e.isNew ? 'Added to your Collection' : 'Found again');
      break;
    case 'over': gameOver(); break;
  }
}
function note(title, text = '') {
  $('room').innerHTML = `${title}<small>${text}</small>`;
  roomNote = 3;
}
function gameOver() {
  banner('');
  hud();
  $('over-title').textContent = newBest ? 'New best!' : 'Closing time';
  $('over-score').textContent = fmt(game.score);
  $('over-note').textContent = `${catOf(playingCat).name} reached room ${game.level + 1}` + (newBest ? '' : ` · Best ${fmt(store.best[playingCat] || 0)}`);
  if (!overCat) overCat = new MenuCat($('over-cat'), playingCat, { big: true });
  else if (overCat.catId !== playingCat) overCat.set(playingCat);
  overCat.resting = newBest ? 'happy' : 'idle';
  show('over');
}
function pause() {
  if (screen !== 'game' || game.state === 'over') return;
  swipe = null;
  show('pause');
}
function resume() {
  hold = 0.9;
  show('game');
  layout();
  if (game.state === 'play') banner('Ready…');
}

// screen direction: 0 up, 1 right, 2 down, 3 left
function input(d) {
  if (screen !== 'game') return;
  const m = renderer.turn(d);
  if (hold > 0 && game.state === 'ready') return;
  game.steer(m);
}

// ---------- Loop: fixed steps, so play runs at the same speed on every screen ----------
let last = 0, bank = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (screen === 'game') {
    if (hold > 0) {
      hold -= dt;
      if (hold <= 0 && game.state === 'play') banner('');
    } else {
      bank += dt;
      while (bank >= STEP && screen === 'game') { bank -= STEP; tick(); }
    }
    if (roomNote > 0 && (roomNote -= dt) <= 0) roomTitle();
    hud();
    renderer.draw(game, hold > 0 ? 1 : bank / STEP, dt);
  } else {
    if (redraw && game && OVER_GAME.includes(screen)) renderer.draw(game, 1, 0);
    updateMenuCats(dt);
  }
  redraw = false;
}
function tick() {
  if (beforeTick) beforeTick(game);
  game.step(STEP);
  for (const e of game.events.splice(0)) handle(e);
}
let beforeTick = null;

// ---------- Input ----------
let swipe = null;
const SWIPE = 20;
function setupInput() {
  const g = $('game');
  g.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', e => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    input(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    swipe.x = e.clientX; swipe.y = e.clientY; // keep the finger down and draw the next turn
  });
  const end = e => { if (swipe && e.pointerId === swipe.id) swipe = null; };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  for (const b of $('pad').children) b.addEventListener('pointerdown', e => { e.preventDefault(); input(+b.dataset.dir); });

  window.addEventListener('keydown', e => {
    const d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[e.key];
    if (d !== undefined && screen === 'game') { e.preventDefault(); if (!e.repeat) { sound.unlock(); input(d); } }
    if ((e.key === 'Escape' || e.key === 'p') && !e.repeat) { if (screen === 'game') pause(); else if (screen === 'pause') resume(); }
  });

  // No scrolling, zooming, or text selection.
  const stop = e => e.preventDefault();
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || !scrollable(e.target)) e.preventDefault(); }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) document.addEventListener(t, stop, { passive: false });
  const scrollable = el => { const s = el.closest && el.closest('.screen'); return s && s.scrollHeight > s.clientHeight + 1 && getComputedStyle(s).overflowY === 'auto'; };

  // Sound may only start from a tap; also wakes it after an interruption.
  for (const t of ['pointerup', 'touchend', 'click']) window.addEventListener(t, () => sound.unlock(), { capture: true, passive: true });
}

function setupButtons() {
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (!b.dataset.cat && !b.closest('.seg') && !b.closest('#pad')) sound.play('tap');
    if (b.dataset.go) show(b.dataset.go);
    if ('back' in b.dataset) { show(back); if (back === 'pause') layout(); }
  });
  $('to-choose').onclick = () => show('choose');
  $('play').onclick = $('again').onclick = newGame;
  $('change').onclick = () => show('choose');
  $('pause-btn').onclick = pause;
  $('resume').onclick = resume;
  $('quit').onclick = () => { game.setState('over'); sound.play('over'); gameOver(); };
  for (const k of ['music', 'sound', 'arrows']) $('set-' + k).onchange = e => {
    store.settings[k] = e.target.checked;
    save();
    applySettings();
    sound.play('tap');
  };
}

function setupLifecycle() {
  let wide = window.innerWidth > window.innerHeight;
  window.addEventListener('resize', () => {
    const now = window.innerWidth > window.innerHeight;
    if (now !== wide) { wide = now; pause(); }
    layout();
  });
  const away = () => { pause(); sound.sleep(); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) away();
    else { if (sound.ctx) sound.unlock(); checkForUpdate(); }
  });
  window.addEventListener('pagehide', away);
  window.addEventListener('blur', pause);
}

// ---------- Offline and updates ----------
// A new version downloads in the background and takes over the next time the title screen is showing.
let registration = null, updating = false, updated = false;
function setupOffline() {
  if (!('serviceWorker' in navigator)) return;
  const hadOne = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    updated = hadOne && updating;
    applyUpdate();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    registration = r;
    applyUpdate();
    r.addEventListener('updatefound', () => {
      const w = r.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed') applyUpdate(); });
    });
  }).catch(() => { /* offline play is a bonus; the game works without it */ });
}
function applyUpdate() {
  if (screen !== 'title') return; // never interrupt a game
  if (updated) { location.reload(); return; }
  if (!registration || !registration.waiting || !navigator.serviceWorker.controller) return;
  updating = true;
  registration.waiting.postMessage('take-over');
}
function checkForUpdate() { if (registration) registration.update().catch(() => {}); }

// ---------- Start ----------
async function start() {
  $('retry').hidden = true;
  try {
    await loadAll(p => { $('bar').style.width = p * 100 + '%'; });
  } catch {
    $('loading').querySelector('p').textContent = 'Some pictures did not load. Check the connection.';
    $('retry').hidden = false;
    return;
  }
  renderer = new Renderer($('board'));
  titleCat = new MenuCat($('title-cat'), 'ginger', { big: true });
  $('title-cat').onclick = () => { titleCat.pick(); sound.play('chomp'); };
  $('who').innerHTML = CHASERS.map(c => `<div><img src="assets/chasers/${c.id}_a.png" alt=""><span><b>${c.name}</b>${c.tip}</span></div>`).join('');
  applySettings();
  setupInput();
  setupButtons();
  setupLifecycle();
  show('title');
  requestAnimationFrame(t => { last = t; frame(t); });
  setupOffline();
}
const probe = document.createElement('div');
probe.id = 'probe';
probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:var(--st) var(--sr) var(--sb) var(--sl)';
document.body.append(probe);
$('retry').onclick = () => location.reload();
start();

// Hooks for the automated tests only (open the page with #test).
if (location.hash === '#test') {
  window.kittyKrunch = {
    store, sound,
    get game() { return game; }, get screen() { return screen; }, get renderer() { return renderer; },
    set beforeTick(f) { beforeTick = f; },
    fast(seconds) { for (let i = 0; i < seconds / STEP && screen === 'game'; i++) tick(); },
    layout,
  };
}
