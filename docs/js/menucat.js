// The living cat portraits on the menus.
import { TIMING } from './data.js';
import { images, prescale } from './assets.js';

const still = window.matchMedia('(prefers-reduced-motion: reduce)');
const live = new Set();

export class MenuCat {
  constructor(canvas, catId, { big = false } = {}) {
    Object.assign(this, { canvas, big, clock: Math.random() * 6, blinkIn: 0.6 + Math.random() * 3.5, twitchIn: 2 + Math.random() * 7, acting: null, resting: 'idle' });
    this.speed = 1.6 + Math.random() * 0.5;
    this.set(catId);
    live.add(this);
  }
  set(catId) { this.catId = catId; this.frames = {}; this.size = 0; }
  // Quick chomp, then the happy face.
  pick() { this.acting = { list: TIMING.selected, t: 0 }; }

  sprite(frame) {
    if (!this.frames[frame]) this.frames[frame] = prescale(images[(this.big ? 'big/' : '') + this.catId + '/' + frame], this.size * 0.95);
    return this.frames[frame];
  }
  update(dt) {
    const c = this.canvas, css = c.clientWidth;
    if (!css || !c.isConnected) return;
    const size = Math.round(css * Math.min(3, window.devicePixelRatio || 1));
    if (size !== this.size) { this.size = c.width = c.height = size; this.frames = {}; }
    this.clock += dt;
    let frame = this.resting;
    if (this.acting) {
      this.acting.t += dt * 1000;
      let t = this.acting.t;
      const step = this.acting.list.find(([, d]) => { if (t < d) return true; t -= d; return false; });
      if (step) frame = step[0]; else this.acting = null;
    }
    if (!this.acting && this.resting === 'idle') {
      this.blinkIn -= dt;
      this.twitchIn -= dt;
      if (this.blinkIn < 0) {
        frame = 'blink';
        if (this.blinkIn < -TIMING.blink / 1000) { this.blinkIn = 2 + Math.random() * 3; }
      } else if (this.twitchIn < 0) {
        const ms = -this.twitchIn * 1000;
        frame = ms < 110 || ms >= 200 ? 'ear_twitch' : 'idle';
        if (ms > 310) { this.twitchIn = 5 + Math.random() * 8; frame = 'idle'; }
      }
    }
    const s = this.sprite(frame), x = c.getContext('2d');
    const bob = still.matches ? 0 : Math.sin(this.clock * this.speed) * size * 0.018;
    x.clearRect(0, 0, size, size);
    x.drawImage(s, (size - s.width) / 2, (size - s.height) / 2 + bob);
  }
}
export function updateMenuCats(dt) {
  for (const m of live) if (!m.canvas.isConnected) live.delete(m); else m.update(dt);
}
