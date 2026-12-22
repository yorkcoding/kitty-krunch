// An automated player. It plays through steer() only, exactly like a person, and looks a few
// tiles ahead, assuming every animal walks straight at it.
// react = seconds between looks; depth = tiles of foresight; lapse = chance of not noticing danger.
export class Bot {
  constructor(game, { react = 0.1, depth = 11, lapse = 0, rng = Math.random } = {}) {
    Object.assign(this, { game, react, depth, lapse, rng, clock: 0, left: -1, ate: 0, seen: new Map() });
  }

  tick(dt) {
    const g = this.game, m = g.maze, cat = g.cat;
    if (g.state !== 'ready' && g.state !== 'play') return;
    this.clock -= dt;
    if (this.clock > 0) return;
    this.clock = this.react;
    if (g.kibble.size !== this.left) { this.left = g.kibble.size; this.ate = g.time; this.seen.clear(); }
    this.seen.set(cat.at, (this.seen.get(cat.at) || 0) + 1);

    const blind = this.rng() < this.lapse;
    const animals = blind ? [] : g.chasers
      .filter(c => (c.mode === 'out' && !c.scared && c.dead <= 0.4) || c.mode === 'leaving')
      .map(c => ({ at: c.dir >= 0 ? m.next(c.at, c.dir) : c.at, prev: c.at, bank: c.dir >= 0 ? c.t - 1 : 0, rate: (c.sprint > 0 ? 1.25 : 1) * g.chaserSpeed / g.catSpeed }));
    this.food = this.foodMap(animals);

    let best = null;
    const consider = (d, tile, cost) => {
      const v = this.look(tile, cat.at, cost, animals, this.depth, 0);
      if (!best || v > best.v) best = { v, d, tile };
    };
    const moving = cat.dir >= 0 && cat.t > 0;
    if (!moving) for (const d of m.exits(cat.at)) consider(d, m.next(cat.at, d), 1);
    else {
      const ahead = m.next(cat.at, cat.dir);
      // Straight on, naming the turn to take at the next tile.
      for (const d of m.exits(ahead)) {
        if (d === (cat.dir + 2) % 4) continue;
        const mid = this.advance(animals, ahead, cat.at, 1 - cat.t);
        const v = mid ? this.gain(ahead) + 0.97 * this.look(m.next(ahead, d), ahead, 1, mid, this.depth - 1, 0) : -100;
        if (!best || v > best.v) best = { v, d };
      }
      const back = this.look(cat.at, ahead, cat.t, animals, this.depth, 0) - 1.2;
      if (back > best.v) best = { v: back, d: (cat.dir + 2) % 4 };
      else if (cat.t < 0.4 && best.d !== cat.dir && m.isOpen(m.next(cat.at, best.d))) return; // too early to swipe
    }
    if (best && (g.state === 'ready' || cat.want !== best.d || !moving)) g.steer(best.d);
  }

  // Distance to the nearest thing worth eating, from every tile.
  foodMap() {
    const g = this.game, m = g.maze, d = new Map(), queue = [];
    const put = (i, v) => { if (!d.has(i)) { d.set(i, v); queue.push(i); } };
    for (const i of g.kibble) put(i, 0);
    if (g.antique) put(g.antique.at, 0);
    for (let q = 0; q < queue.length; q++) for (const k of m.exits(queue[q])) put(m.next(queue[q], k), d.get(queue[q]) + 1);
    return d;
  }

  gain(i) {
    const g = this.game;
    let v = g.kibble.has(i) ? 1 : 0;
    if (g.fish.has(i)) v += this.danger ? 5 : g.time - this.ate > 15 ? 3 : -1;
    if (g.antique && g.antique.at === i) v += 6;
    if (g.scaredLeft > 1 && g.chasers.some(c => c.scared && c.at === i)) v += 4;
    return v;
  }

  // Move the imagined animals while the cat walks `cost` tiles to `tile`. Null means caught.
  advance(animals, tile, from, cost) {
    const m = this.game.maze, d = m.dist.get(tile), out = [];
    for (const a of animals) {
      let { at, prev, bank } = a;
      bank += a.rate * cost;
      while (bank >= 1) {
        let bn = -1;
        for (let k = 0; k < 4; k++) {
          const n = m.next(at, k);
          if (m.cells[n] === '#' || n === prev || (m.cells[n] === 'D') || (m.isOpen(at) && n === m.gate)) continue;
          if (bn < 0 || d[n] < d[bn]) bn = n;
        }
        if (at === tile || bn < 0) break;
        prev = at; at = bn; bank--;
        if (at === tile || (at === from && prev === tile)) return null;
      }
      if (at === tile || (prev === tile && at === from)) return null;
      out.push({ at, prev, bank, rate: a.rate });
    }
    return out;
  }

  look(tile, from, cost, animals, depth, n) {
    const g = this.game, m = g.maze;
    const next = this.advance(animals, tile, from, cost);
    if (!next) return (g => g.time - this.ate > 40 ? -15 : -60)(this.game) + n;
    this.danger = animals.some(a => m.dist.get(a.at)[tile] < 6);
    const here = this.gain(tile) * Math.pow(0.95, n);
    if (depth <= 0) return here - Math.min(40, this.food.get(tile) ?? 40) * (0.35 + Math.max(0, Math.min(1.5, (g.time - this.ate - 12) / 20))) - Math.min(20, (this.seen.get(tile) || 0) * (g.time - this.ate > 12 ? 0.25 : 0.02));
    let best = -99;
    for (const d of m.exits(tile)) {
      const to = m.next(tile, d);
      if (to === from) continue;
      best = Math.max(best, this.look(to, tile, 1, next, depth - 1, n + 1));
    }
    return here + best;
  }
}
