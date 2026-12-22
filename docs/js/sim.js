// The whole game world, with no drawing, sound or browser code, so it can also be run by the tests.
// Everything that moves is always "on tile (x, y), t of the way to the next tile in direction dir",
// so nothing can drift off the aisles or get wedged between them.
import { ROOMS, DIFFICULTY, ANTIQUES, CHASERS, BUMP_POINTS, EXTRA_LIFE_AT } from './data.js';

export const DX = [0, 1, 0, -1]; // up, right, down, left
export const DY = [-1, 0, 1, 0];
export const STEP = 1 / 120;
const opposite = d => (d + 2) % 4;

export function makeRng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Maze {
  constructor(room) {
    const rows = room.map.trim().split('\n');
    this.w = rows[0].length;
    this.h = rows.length;
    this.cells = rows.join('');
    this.kibble = [];
    this.fish = [];
    this.den = [];
    this.open = []; // tiles the cat can use
    const all = [];
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (c === '#') continue;
      all.push(i);
      if (c === 'D') this.den.push(i);
      else if (c === '-') this.gate = i;
      else {
        this.open.push(i);
        if (c === '.') this.kibble.push(i);
        else if (c === 'o') this.fish.push(i);
        else this.start = i;
      }
    }
    // Shortest walking distance between every pair of tiles.
    this.dist = new Map();
    for (const from of all) {
      const d = new Int16Array(this.cells.length).fill(-1);
      const queue = [from];
      d[from] = 0;
      for (let q = 0; q < queue.length; q++) {
        for (let k = 0; k < 4; k++) {
          const n = this.next(queue[q], k);
          if (this.cells[n] !== '#' && d[n] < 0) { d[n] = d[queue[q]] + 1; queue.push(n); }
        }
      }
      this.dist.set(from, d);
    }
    for (let k = 0; k < 4; k++) if (this.isOpen(this.next(this.gate, k))) this.exit = this.next(this.gate, k);
  }
  next(i, d) { return i + DX[d] + DY[d] * this.w; }
  isOpen(i) { const c = this.cells[i]; return c !== '#' && c !== 'D' && c !== '-' && c !== undefined; }
  x(i) { return i % this.w; }
  y(i) { return (i / this.w) | 0; }
  exits(i) { const o = []; for (let d = 0; d < 4; d++) if (this.isOpen(this.next(i, d))) o.push(d); return o; }
  // First step of a shortest path, den included.
  toward(from, to) {
    if (from === to) return -1;
    const d = this.dist.get(to);
    for (let k = 0; k < 4; k++) if (d[this.next(from, k)] === d[from] - 1) return k;
    return -1;
  }
}

const mazeCache = new Map();
export function mazeFor(roomIndex) {
  if (!mazeCache.has(roomIndex)) mazeCache.set(roomIndex, new Maze(ROOMS[roomIndex]));
  return mazeCache.get(roomIndex);
}

export class Game {
  constructor({ difficulty = 'relaxed', seed = Date.now(), level = 0, collected = [] } = {}) {
    this.difficulty = difficulty;
    this.cfg = DIFFICULTY[difficulty];
    this.rng = makeRng(seed);
    this.collected = new Set(collected);
    this.score = 0;
    this.lives = 3;
    this.extraLifeGiven = false;
    this.events = [];
    this.time = 0;
    this.loadLevel(level);
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  pick(list) { return list[(this.rng() * list.length) | 0]; }

  loadLevel(level) {
    this.level = level;
    this.room = level % ROOMS.length;
    this.loop = (level / ROOMS.length) | 0;
    this.maze = mazeFor(this.room);
    this.kibble = new Set(this.maze.kibble);
    this.fish = new Set(this.maze.fish);
    this.totalKibble = this.kibble.size;
    this.antique = null;
    this.antiquesShown = 0;
    this.catches = 0;
    // Gentle climb: a touch per room, a bigger touch each time round the house.
    const climb = 1 + 0.01 * this.room + 0.07 * this.loop;
    this.catSpeed = this.cfg.cat * Math.min(1.25, 1 + 0.045 * this.loop);
    this.chaserSpeed = Math.min(this.cfg.chaser * climb, this.catSpeed * 0.97);
    this.scaredTime = Math.max(3, this.cfg.scared * Math.pow(0.88, this.loop));
    // The skunk guards whichever fish is farthest from the cat's starting spot.
    const d = this.maze.dist.get(this.maze.start);
    this.guardSpot = [...this.maze.fish].sort((a, b) => d[b] - d[a])[0];
    this.placeAll();
  }

  placeAll() {
    const m = this.maze;
    this.cat = { at: m.start, dir: -1, face: 1, t: 0, want: -1, slow: 0, eating: 0, ox: 0, oy: 0 };
    this.cat.px = m.x(m.start); this.cat.py = m.y(m.start);
    const seats = [0, 1, 3, 4];
    // After a catch in this room the animals set off a little later, so nobody gets worn down.
    const patience = 1 + 0.3 * Math.min(4, this.catches);
    this.chasers = CHASERS.map((c, i) => {
      const at = m.den[seats[i]];
      return {
        id: c.id, index: i, at, seat: at, dir: -1, face: 2, t: 0, px: m.x(at), py: m.y(at),
        mode: 'den', wait: this.cfg.release[i] * patience, scared: false, target: -1, breakClock: i * 3, onBreak: false,
        dead: 0, deadIn: 8 + this.rng() * 6, sprint: 0, cloudIn: 4, harmless: false,
      };
    });
    this.clouds = [];
    this.scaredLeft = 0;
    this.chain = 0;
    this.setState('ready');
  }

  setState(s) { this.state = s; this.stateTime = 0; }

  pos(e) {
    const d = e.dir < 0 ? 0 : e.dir;
    const t = e.dir < 0 ? 0 : e.t;
    return [this.maze.x(e.at) + DX[d] * t + (e.ox || 0), this.maze.y(e.at) + DY[d] * t + (e.oy || 0)];
  }

  // Player input, as a maze direction.
  steer(d) {
    const c = this.cat, m = this.maze;
    if (this.state === 'ready') {
      if (this.stateTime < 0.35) { c.want = d; return; }
      this.setState('play');
      this.emit('go');
    }
    if (this.state !== 'play') return;
    c.want = d;
    if (c.dir < 0 || c.t === 0 || d === c.dir) return;
    if (d === opposite(c.dir)) {
      c.at = m.next(c.at, c.dir);
      c.t = 1 - c.t;
      c.dir = c.face = d;
    } else if (c.t < 0.38 && m.isOpen(m.next(c.at, d))) {
      // Swiped a moment after the corner: take the turn anyway and glide the picture across.
      const [x0, y0] = this.pos(c);
      c.dir = c.face = d;
      const [x1, y1] = this.pos(c);
      c.ox += x0 - x1;
      c.oy += y0 - y1;
    }
  }

  addScore(n) {
    this.score += n;
    if (!this.extraLifeGiven && this.score >= EXTRA_LIFE_AT) {
      this.extraLifeGiven = true;
      this.lives++;
      this.emit('extraLife');
    }
  }

  step(dt = STEP) {
    this.time += dt;
    this.stateTime += dt;
    [this.cat.px, this.cat.py] = this.pos(this.cat);
    for (const c of this.chasers) [c.px, c.py] = this.pos(c);

    if (this.state === 'ready') {
      if (this.cat.want >= 0 && this.stateTime >= 0.35) this.steer(this.cat.want);
    } else if (this.state === 'play') this.play(dt);
    else if (this.state === 'caught' && this.stateTime >= 1.7) {
      this.lives--;
      if (this.lives <= 0) { this.setState('over'); this.emit('over'); }
      else { this.placeAll(); this.emit('ready'); }
    } else if (this.state === 'clear' && this.stateTime >= 2.4) {
      this.loadLevel(this.level + 1);
      this.emit('level');
    }
  }

  play(dt) {
    const cat = this.cat;
    const ease = Math.exp(-dt * 16);
    cat.ox *= ease; cat.oy *= ease;
    cat.slow = Math.max(0, cat.slow - dt);
    cat.eating = Math.max(0, cat.eating - dt);
    this.advance(cat, this.catSpeed * (cat.slow > 0 ? 0.62 : 1) * dt, () => this.chooseCat());
    this.eat();
    if (this.state !== 'play') return;
    this.updateAntique(dt);

    if (this.scaredLeft > 0) {
      this.scaredLeft -= dt;
      if (this.scaredLeft <= 0) {
        this.scaredLeft = 0;
        this.chain = 0;
        for (const c of this.chasers) c.scared = false;
        this.emit('calm');
      }
    }
    for (const c of this.chasers) this.updateChaser(c, dt);
    for (const cl of this.clouds) {
      cl.life -= dt;
      const [x, y] = this.pos(cat);
      if (cl.life > 0.4 && Math.hypot(x - this.maze.x(cl.at), y - this.maze.y(cl.at)) < 0.75) {
        if (cat.slow <= 0) this.emit('scent');
        cat.slow = 1.2;
      }
    }
    this.clouds = this.clouds.filter(c => c.life > 0);
    this.collide();
  }

  advance(e, dist, choose) {
    if (e.dir < 0) { e.dir = choose(); e.t = 0; if (e.dir < 0) return; e.face = e.dir; }
    e.t += dist;
    while (e.t >= 1) {
      const rest = e.t - 1;
      e.at = this.maze.next(e.at, e.dir);
      e.t = 0;
      const was = e.dir;
      e.dir = -1;
      const d = choose(was);
      e.dir = d;
      if (d < 0) return;
      e.face = d;
      e.t = rest;
    }
  }

  chooseCat(was = -1) {
    const c = this.cat, m = this.maze;
    if (c.want >= 0 && m.isOpen(m.next(c.at, c.want))) return c.want;
    if (was >= 0 && m.isOpen(m.next(c.at, was))) return was;
    return -1;
  }

  nearTile(e, reach) {
    if (e.dir < 0 || e.t <= reach) return e.at;
    if (e.t >= 1 - reach) return this.maze.next(e.at, e.dir);
    return -1;
  }

  eat() {
    const i = this.nearTile(this.cat, 0.36);
    if (i < 0) return;
    if (this.kibble.delete(i)) {
      this.cat.eating = 0.3;
      this.addScore(10);
      this.emit('kibble', { at: i });
      const eaten = 1 - this.kibble.size / this.totalKibble;
      if (!this.antique && ((this.antiquesShown === 0 && eaten > 0.25) || (this.antiquesShown === 1 && eaten > 0.62))) this.showAntique();
      if (!this.kibble.size) {
        this.setState('clear');
        this.emit('clear');
        return;
      }
    } else if (this.fish.delete(i)) {
      this.cat.eating = 0.4;
      this.addScore(50);
      this.scaredLeft = this.scaredTime;
      this.chain = 0;
      for (const c of this.chasers) {
        if (c.mode !== 'out') continue;
        c.scared = true;
        c.dead = 0;
        c.sprint = 0;
        const back = opposite(c.dir);
        if (c.dir >= 0 && c.t > 0) { c.at = this.maze.next(c.at, c.dir); c.t = 1 - c.t; c.dir = c.face = back; }
      }
      this.emit('fish', { at: i });
    }
    if (this.antique && this.antique.at === i) {
      const a = ANTIQUES.find(q => q.id === this.antique.id);
      const isNew = !this.collected.has(a.id);
      this.collected.add(a.id);
      this.cat.eating = 0.3;
      this.addScore(a.points);
      this.antique = null;
      this.emit('antique', { at: i, id: a.id, points: a.points, isNew });
    }
  }

  showAntique() {
    const d = this.maze.dist.get(this.cat.at);
    let spots = this.maze.open.filter(i => d[i] >= 5 && d[i] <= 13 && !this.fish.has(i) && !this.kibble.has(i));
    if (!spots.length) spots = this.maze.open.filter(i => d[i] >= 4 && d[i] <= 13 && !this.fish.has(i));
    const missing = ANTIQUES.filter(a => !this.collected.has(a.id));
    const a = this.pick(missing.length ? missing : ANTIQUES);
    this.antiquesShown++;
    this.antique = { id: a.id, at: this.pick(spots), left: this.cfg.antique };
    this.emit('antiqueShown', { id: a.id });
  }

  updateAntique(dt) {
    if (this.antique && (this.antique.left -= dt) <= 0) this.antique = null;
  }

  updateChaser(c, dt) {
    if (c.mode === 'den') {
      if (this.scaredLeft <= 0 || c.wait > 0.6) c.wait -= dt;
      if (c.wait > 0) return;
      c.mode = 'leaving';
    }
    let speed = this.chaserSpeed * { raccoon: 1, snake: 0.96, skunk: 0.9, opossum: 0.9 }[c.id];
    if (c.mode === 'home') speed = Math.max(9, this.chaserSpeed * 2);
    else if (c.mode === 'leaving') speed *= 0.75;
    else if (c.scared) speed *= 0.55;
    else {
      c.breakClock += dt;
      const cycle = this.cfg.breakEvery + this.cfg.breakFor;
      c.onBreak = c.breakClock % cycle > this.cfg.breakEvery;
      if (c.id === 'skunk') this.skunkScent(c, dt);
      if (c.id === 'opossum') {
        if (this.opossumPlaysDead(c, dt)) return;
        if (c.sprint > 0) { c.sprint -= dt; speed *= 1.3; }
      }
    }
    this.advance(c, speed * dt, was => this.chooseChaser(c, was));
  }

  skunkScent(c, dt) {
    c.cloudIn -= dt;
    if (c.cloudIn > 0 || c.t > 0.2) return;
    c.cloudIn = 6 + this.rng() * 3;
    if (this.maze.dist.get(this.maze.start)[c.at] < 3) return;
    this.clouds.push({ at: c.at, life: 4, max: 4 });
    this.emit('cloud', { at: c.at });
  }

  opossumPlaysDead(c, dt) {
    if (c.dead > 0) {
      c.dead -= dt;
      if (c.dead > 0) return true;
      // Never wake up already touching the cat.
      const [x, y] = this.pos(c), [a, b] = this.pos(this.cat);
      if (Math.hypot(x - a, y - b) < 1.3) c.harmless = true;
      return false;
    }
    if (c.harmless) {
      const [x, y] = this.pos(c), [a, b] = this.pos(this.cat);
      if (Math.hypot(x - a, y - b) >= 1.3) c.harmless = false;
    }
    c.deadIn -= dt;
    if (c.deadIn <= 0 && c.sprint <= 0) {
      c.dead = 2;
      c.deadIn = 9 + this.rng() * 7;
      this.emit('playDead');
      return true;
    }
    return false;
  }

  canSee(c) {
    const m = this.maze;
    for (let d = 0; d < 4; d++) {
      for (let i = c.at, n = 0; n < 9 && (i === c.at || m.isOpen(i)); n++, i = m.next(i, d)) if (i === this.cat.at) return true;
    }
    return false;
  }

  aheadOfCat(steps) {
    const m = this.maze;
    let i = this.cat.at, d = this.cat.face;
    for (let n = 0; n < steps; n++) {
      if (!m.isOpen(m.next(i, d))) {
        const o = m.exits(i).filter(k => k !== opposite(d));
        if (!o.length) break;
        d = o[0];
      }
      i = m.next(i, d);
    }
    return i;
  }

  // Runs whenever a chaser reaches the middle of a tile.
  chooseChaser(c, was = -1) {
    const m = this.maze;
    if (c.mode === 'leaving') {
      if (c.at !== m.exit) return m.toward(c.at, m.exit);
      c.mode = 'out';
      c.target = -1;
    }
    if (c.mode === 'home') {
      if (c.at !== c.seat) return m.toward(c.at, c.seat);
      c.mode = 'den';
      c.wait = 2;
      c.face = 2;
      this.emit('backHome');
      return -1;
    }
    let options = m.exits(c.at);
    const back = was >= 0 ? opposite(was) : -1;
    const catD = m.dist.get(this.cat.at);

    if (c.scared) {
      options = options.filter(d => d !== back || options.length === 1);
      if (this.rng() < 0.2) return this.pick(options);
      return options.sort((a, b) => catD[m.next(c.at, b)] - catD[m.next(c.at, a)])[0];
    }

    let target = -1;
    if (c.id === 'opossum') {
      if (this.canSee(c)) {
        if (c.sprint <= 0) this.emit('spotted');
        c.sprint = 1.6;
        target = this.cat.at;
      }
    } else if (c.id === 'skunk') {
      if (m.dist.get(this.guardSpot)[this.cat.at] <= this.cfg.guard) target = this.cat.at;
      else {
        const g = m.dist.get(this.guardSpot);
        if (c.target < 0 || c.target === c.at || g[c.target] > 6) c.target = this.pick(m.open.filter(i => g[i] <= 6));
        target = c.target;
      }
    } else if (!c.onBreak) {
      target = c.id === 'snake' && catD[c.at] > 3 ? this.aheadOfCat(4) : this.cat.at;
    }
    if (target >= 0 && target !== c.at && (c.id === 'opossum' || catD[c.at] <= 1)) return m.toward(c.at, target);

    options = options.filter(d => d !== back || options.length === 1);
    if (target < 0 || target === c.at) return this.pick(options);
    const td = m.dist.get(target);
    let best = [];
    for (const d of options) {
      const v = td[m.next(c.at, d)];
      if (!best.length || v < best[0][1]) best = [[d, v]];
      else if (v === best[0][1]) best.push([d, v]);
    }
    return this.pick(best)[0];
  }

  collide() {
    const [x, y] = this.pos(this.cat);
    for (const c of this.chasers) {
      if (c.mode !== 'out') continue;
      const [a, b] = this.pos(c);
      const gap = Math.hypot(x - a, y - b);
      if (c.scared) {
        if (gap < 0.85) {
          const points = BUMP_POINTS[Math.min(this.chain++, BUMP_POINTS.length - 1)];
          c.scared = false;
          c.mode = 'home';
          this.addScore(points);
          this.emit('bump', { x: a, y: b, points, chain: this.chain });
        }
      } else if (c.dead <= 0 && !c.harmless && gap < this.cfg.hit) {
        this.setState('caught');
        this.catches++;
        this.emit('caught', { by: c.id });
        return;
      }
    }
  }
}
