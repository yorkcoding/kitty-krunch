// Draws the game. The room is painted once; only things that move are drawn every frame.
// On a wide screen the room is laid on its side (x and y swapped) so it always fills the display.
import { ROOMS, CHASERS, CHASER_FRAMES, CAT_FRAMES, ANTIQUES, TIMING } from './data.js';
import { images, prescale, makeCanvas } from './assets.js';
import { drawRoom } from './furniture.js';
import { mazeFor } from './sim.js';

const HEAD = 1.8; // canvas size in tiles; the drawn face inside it is about 1.6 tiles across
const LEAN = [[0, -1], [1, 0], [0, 1], [-1, 0]];

const cycle = (list, ms) => {
  let t = ms % list.reduce((a, b) => a + b[1], 0);
  for (const [f, d] of list) { if (t < d) return f; t -= d; }
  return list[0][0];
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.particles = [];
    this.popups = [];
    this.reset();
  }

  reset() {
    this.lean = {};
    this.particles.length = this.popups.length = 0;
    this.clock = 0;
    this.eatClock = 0;
    this.blink = {};
    this.twitchAt = 5;
  }

  // area: the free rectangle (CSS pixels) for the room.
  layout(w, h, area, roomIndex, catId) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const maze = mazeFor(roomIndex);
    this.flip = area.w > area.h;
    const W = this.flip ? maze.h : maze.w, H = this.flip ? maze.w : maze.h;
    const u = Math.floor(Math.min(area.w / (W - 0.7), area.h / (H - 0.7)) * dpr);
    const key = [w, h, dpr, u, this.flip, area.x, area.y, roomIndex].join();
    if (key !== this.key) {
      this.key = key;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.u = u;
      this.x0 = Math.round((area.x + area.w / 2) * dpr - W * u / 2);
      this.y0 = Math.round((area.y + area.h / 2) * dpr - H * u / 2);
      this.maze = maze;
      this.back = makeCanvas(this.canvas.width, this.canvas.height);
      const b = this.back.getContext('2d');
      const g = b.createLinearGradient(0, 0, 0, this.back.height);
      g.addColorStop(0, '#1b2448'); g.addColorStop(1, '#0f1430');
      b.fillStyle = g;
      b.fillRect(0, 0, this.back.width, this.back.height);
      const at = (x, y) => maze.cells[this.flip ? x * maze.w + y : y * maze.w + x];
      drawRoom(b, ROOMS[roomIndex].id, { u, x0: this.x0, y0: this.y0, W, H, at }, roomIndex + 1);
    }
    if (this.spriteSize !== u) {
      this.spriteSize = u;
      this.sprites = {};
      this.catId = null;
      for (const c of CHASERS) {
        for (const f of CHASER_FRAMES) this.sprites[`${c.id}/${f}`] = prescale(images[`${c.id}/${f}`], u * HEAD);
        for (const f of ['scared', 'a']) this.sprites[`${c.id}/pale_${f}`] = this.paler(this.sprites[`${c.id}/${f}`]);
      }
      for (const a of ANTIQUES) this.sprites[a.id] = prescale(images[a.id], u * 1.45);
      this.sprites.kibble = prescale(images.kibble, u * 0.44);
      this.sprites.fish_a = prescale(images.fish_a, u * 1.25);
      this.sprites.fish_b = prescale(images.fish_b, u * 1.25);
      this.sprites.glow = this.glow(u * 4);
      this.sprites.cloud = this.cloud(u * 1.9);
    }
    if (this.catId !== catId) {
      this.catId = catId;
      for (const f of CAT_FRAMES) this.sprites['cat/' + f] = prescale(images[`${catId}/${f}`], u * HEAD);
    }
  }

  paler(sprite) {
    const c = makeCanvas(sprite.width, sprite.height), x = c.getContext('2d');
    x.drawImage(sprite, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(214,228,255,.42)';
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  glow(size) {
    const c = makeCanvas(size, size), x = c.getContext('2d'), r = c.width / 2;
    const g = x.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(255,196,110,.34)'); g.addColorStop(0.45, 'rgba(255,180,90,.13)'); g.addColorStop(1, 'rgba(255,170,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  cloud(size) {
    const c = makeCanvas(size, size), x = c.getContext('2d'), s = c.width;
    const puffs = [[0.32, 0.56, 0.17], [0.5, 0.42, 0.2], [0.68, 0.54, 0.17], [0.5, 0.64, 0.17]];
    for (const [grow, color] of [[0.055, '#fff6e4'], [0.03, '#4c5530'], [0, '#b9c37c']]) {
      x.fillStyle = color;
      for (const [a, b, r] of puffs) { x.beginPath(); x.arc(a * s, b * s, (r + grow) * s, 0, 7); x.fill(); }
    }
    x.fillStyle = 'rgba(255,255,230,.4)';
    x.beginPath(); x.ellipse(0.45 * s, 0.33 * s, 0.09 * s, 0.05 * s, -0.4, 0, 7); x.fill();
    return c;
  }

  // Maze tile position to canvas pixels (tile centre).
  px(x, y) { return this.flip ? [this.x0 + (y + 0.5) * this.u, this.y0 + (x + 0.5) * this.u] : [this.x0 + (x + 0.5) * this.u, this.y0 + (y + 0.5) * this.u]; }
  // Screen direction to maze direction, and back.
  turn(d) { return this.flip ? 3 - d : d; }

  // React to things that happened in the game.
  onEvent(e) {
    const m = this.maze;
    const at = e.at !== undefined ? this.px(m.x(e.at), m.y(e.at)) : e.x !== undefined ? this.px(e.x, e.y) : null;
    if (e.type === 'kibble' && !this.still.matches) this.burst(at, 3, ['#c8803c', '#eeb777'], 1.6);
    if (e.type === 'fish') this.burst(at, 10, ['#7cc7e6', '#eaf8ff'], 3);
    if (e.type === 'bump') { this.popup(at, '+' + e.points, 1); this.burst(at, 12, ['#ffe2a0', '#ffffff'], 4); }
    if (e.type === 'antique') { this.popup(at, '+' + e.points, 1.2); this.burst(at, 16, ['#ffd66b', '#fff6e4', '#f0a040'], 4); }
  }
  burst([x, y], n, colors, speed) {
    if (this.still.matches) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (0.4 + Math.random() * 0.6) * speed * this.u;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.25, age: 0, r: (0.03 + Math.random() * 0.045) * this.u, c: colors[i % colors.length] });
    }
  }
  popup([x, y], text, size) { this.popups.push({ x, y, text, size, age: 0 }); }

  head(id, sprite, x, y, dir, dt, { bob = 0, scale = 1, alpha = 1, tilt = 0, shift = 1 } = {}) {
    const l = this.lean[id] || (this.lean[id] = [0, 0]);
    const [tx, ty] = dir >= 0 ? LEAN[this.turn(dir)] : [0, 0];
    const k = 1 - Math.exp(-dt * 12);
    l[0] += (tx - l[0]) * k;
    l[1] += (ty - l[1]) * k;
    const { ctx, u } = this;
    ctx.save();
    ctx.translate(x + l[0] * u * 0.07 * shift, y + l[1] * u * 0.08 * shift + bob * u);
    ctx.rotate(l[0] * 0.14 + tilt);
    ctx.scale(scale, scale * (1 - Math.abs(l[1]) * 0.04));
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    ctx.restore();
  }

  blinking(id, dt, every = 3.5) {
    if (this.blink[id] === undefined) this.blink[id] = 1 + Math.random() * every;
    this.blink[id] -= dt;
    if (this.blink[id] < -TIMING.blink / 1000) this.blink[id] = 2 + Math.random() * 3;
    return this.blink[id] < 0;
  }

  draw(game, alpha, dt) {
    const { ctx, u, sprites } = this, still = this.still.matches, m = this.maze;
    this.clock += dt;
    const t = this.clock;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.back, 0, 0);
    const put = (s, x, y, k = 1) => ctx.drawImage(s, x - s.width * k / 2, y - s.height * k / 2, s.width * k, s.height * k);
    const between = e => {
      const [a, b] = game.pos(e);
      return this.px(e.px + (a - e.px) * alpha, e.py + (b - e.py) * alpha);
    };
    const cat = game.cat, [cx, cy] = between(cat);

    put(sprites.glow, cx, cy);

    for (const c of game.clouds) {
      const [x, y] = this.px(m.x(c.at), m.y(c.at));
      ctx.globalAlpha = Math.min(1, c.life / 0.8, (c.max - c.life) / 0.3) * 0.6;
      put(sprites.cloud, x, y, still ? 1 : 1 + 0.06 * Math.sin(t * 3 + c.at));
    }
    ctx.globalAlpha = 1;

    const fish = sprites[(t * 1000 / TIMING.fish | 0) % 2 && !still ? 'fish_b' : 'fish_a'];
    for (const i of game.fish) put(fish, ...this.px(m.x(i), m.y(i)), still ? 1 : 1 + 0.075 * Math.sin(t * 4 + i));

    if (game.antique) {
      const a = game.antique, [x, y] = this.px(m.x(a.at), m.y(a.at));
      ctx.globalAlpha = a.left < 2.5 && !still ? 0.55 + 0.45 * Math.sin(a.left * 14) : 1;
      put(sprites.glow, x, y, 0.8);
      put(sprites[a.id], x, y + (still ? 0 : Math.sin(t * 3) * u * 0.05));
      ctx.globalAlpha = 1;
    }

    // Animals.
    if (game.state !== 'clear' && game.state !== 'over') for (const c of game.chasers) {
      const [x, y] = between(c);
      const inDen = c.mode === 'den';
      let frame = cycle(TIMING.move, t * 1000 + c.index * 137), tilt = 0, dx = 0, a = 1;
      if (this.blinking(c.id, dt)) frame = 'blink';
      const ending = game.scaredLeft < 2.2;
      if (c.scared) {
        frame = ending && ((game.scaredLeft * 1000 / TIMING.scaredEnding) | 0) % 2 ? 'a' : 'pale_scared';
        if (!still) dx = Math.sin(t * 55 + c.index) * u * 0.035;
      } else if (c.mode === 'home') { frame = 'scared'; a = 0.4; }
      else if (c.dead > 0) {
        frame = 'blink';
        tilt = 0.3 + (c.dead < 0.5 && !still ? Math.sin(t * 40) * 0.06 : 0);
        a = 0.85;
      }
      const size = (this.den ||= {})[c.id] = (this.den[c.id] ?? 0.66) + ((inDen || (c.mode === 'leaving' && c.at !== m.gate && c.at !== m.exit) ? 0.66 : 1) - (this.den[c.id] ?? 0.66)) * (1 - Math.exp(-dt * 7));
      this.head(c.id, sprites[`${c.id}/${frame}`], x + dx, y, c.dead > 0 || inDen ? -1 : c.dir < 0 ? c.face : c.dir, dt, { bob: still || c.dead > 0 ? 0 : Math.sin(t * 9 + c.index * 2) * 0.035, scale: size * (c.dead > 0 ? 0.92 : 1), alpha: a, tilt });
      if (c.dead > 0) this.label('z z', x + u * 0.7, y - u * 0.75 - (still ? 0 : ((2 - c.dead) * u * 0.12)), 0.42, '#e7ddff');
    }

    // The cat.
    if (game.state !== 'over') {
      let frame = 'idle', bob = 0, scale = 1, a = 1, dir = cat.dir;
      if (game.state === 'caught') {
        frame = 'caught';
        const k = Math.min(1, Math.max(0, (game.stateTime - 0.75) / 0.8));
        scale = 1 - k * k * (3 - 2 * k) * 0.85;
        a = 1 - Math.max(0, k - 0.6) / 0.4;
        dir = -1;
      } else if (game.state === 'clear') {
        frame = 'happy';
        dir = -1;
        if (!still) bob = -Math.abs(Math.sin(game.stateTime * 6)) * 0.32 * Math.max(0, 1 - game.stateTime / 2);
      } else {
        if (cat.eating > 0) { this.eatClock += dt * 1000; frame = cycle(TIMING.eat, this.eatClock); }
        else {
          this.eatClock = 70;
          this.twitchAt -= dt;
          if (this.twitchAt < 0) {
            frame = cycle([...TIMING.twitch, ['idle', 9e9]], -this.twitchAt * 1000);
            if (this.twitchAt < -0.35) this.twitchAt = 4 + Math.random() * 5;
          } else if (this.blinking('cat', dt)) frame = 'blink';
        }
        if (!still) bob = Math.sin(t * (cat.dir >= 0 ? 13 : 3)) * 0.03;
      }
      this.head('cat', sprites['cat/' + frame], cx, cy, dir, dt, { bob, scale, alpha: a });
      if (cat.slow > 0) {
        ctx.globalAlpha = Math.min(0.55, cat.slow);
        put(sprites.cloud, cx - u * 0.55, cy + u * 0.5, 0.42);
        put(sprites.cloud, cx + u * 0.6, cy + u * 0.35, 0.34);
        ctx.globalAlpha = 1;
      }
    }

    // Kibble goes over the characters so a face never hides what is still to be eaten.
    // It fades a little right under an animal's nose so the face stays readable too.
    const k = sprites.kibble, half = k.width / 2;
    const faces = game.state === 'clear' ? [] : game.chasers.filter(c => c.mode === 'out').map(between);
    for (const i of game.kibble) {
      if (game.antique && game.antique.at === i) continue;
      const [x, y] = this.px(m.x(i), m.y(i));
      let gap = 1;
      for (const [a, b] of faces) gap = Math.min(gap, Math.hypot(a - x, b - y) / u);
      ctx.globalAlpha = Math.max(0.3, Math.min(1, (gap - 0.2) * 1.8));
      ctx.drawImage(k, x - half, y - half);
    }
    ctx.globalAlpha = 1;

    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    this.particles = this.particles.filter(p => p.age < p.life);
    for (const p of this.popups) {
      p.age += dt;
      ctx.globalAlpha = Math.min(1, (1.2 - p.age) * 3);
      this.label(p.text, p.x, p.y - (still ? 0 : p.age * u * 0.6), 0.62 * p.size, '#ffe9b8');
    }
    this.popups = this.popups.filter(p => p.age < 1.2);
    ctx.globalAlpha = 1;
  }

  label(text, x, y, size, color) {
    const { ctx, u } = this;
    ctx.font = `800 ${size * u}px "Avenir Next", "Trebuchet MS", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = u * 0.16;
    ctx.strokeStyle = '#2a1712';
    const pad = ctx.measureText(text).width / 2 + u * 0.1;
    x = Math.max(pad, Math.min(this.canvas.width - pad, x));
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
}
