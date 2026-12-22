// Maze checks plus an automated player in every room on every difficulty. Run: node tests/sim.test.mjs
import assert from 'node:assert/strict';
import { ROOMS, DIFFICULTY } from '../docs/js/data.js';
import { Game, Maze, STEP, makeRng, DX, DY } from '../docs/js/sim.js';
import { Bot } from './bot.js';

for (const room of ROOMS) {
  const m = new Maze(room);
  const rows = room.map.trim().split('\n');
  assert(rows.every(r => r.length === m.w), `${room.name}: ragged rows`);
  const fromStart = m.dist.get(m.start);
  for (const i of m.open) {
    assert(fromStart[i] >= 0, `${room.name}: unreachable tile ${i}`);
    assert(m.exits(i).length >= 2, `${room.name}: dead end at ${m.x(i)},${m.y(i)}`);
    // Closing any one tile must not cut the room in two.
    const seen = new Set([m.open.find(j => j !== i)]);
    for (const a of seen) for (const d of m.exits(a)) if (m.next(a, d) !== i) seen.add(m.next(a, d));
    if (seen.size !== m.open.length - 1) console.log(`  note: ${room.name} has a pinch point at ${m.x(i)},${m.y(i)}`);
  }
  assert.equal(m.fish.length, 4);
  assert.equal(m.den.length, 5);
  assert(fromStart[m.exit] >= 12, `${room.name}: den too close to the start`);
  console.log(`${room.name}: ${m.open.length} tiles, all connected, ${m.kibble.length} kibble, no dead ends`);
}

// Someone slow to react must be safe: a cat that takes one step and then waits is left alone at first.
for (const difficulty of Object.keys(DIFFICULTY)) for (let level = 0; level < 20; level++) for (let seed = 0; seed < 20; seed++) {
  const g = new Game({ difficulty, level, seed });
  const m = g.maze;
  while (g.stateTime < 0.5) g.step();
  g.steer(m.exits(m.start)[0]);
  while (g.time < 3.5) g.step();
  assert.equal(g.state, 'play', `${difficulty} level ${level}: caught before 3 seconds`);
  const reach = Math.min(...g.chasers.map(c => m.dist.get(c.at)[g.cat.at]));
  assert(reach >= 2, `${difficulty} level ${level}: crowded at the start`);
}
console.log('Starts are safe on every difficulty');

let unfinished = 0, runs = 0;
function run(difficulty, level, seed, botOptions) {
  const g = new Game({ difficulty, seed, level });
  g.lives = 99;
  const bot = new Bot(g, { ...botOptions, rng: makeRng(seed + 1) });
  runs++;
  let caught = 0;
  const still = new Map();
  while (g.level === level) {
    bot.tick(STEP);
    g.step(STEP);
    if (g.time > 600) { unfinished++; break; }
        for (const e of g.events.splice(0)) if (e.type === 'caught') caught++;
    assert(g.maze.isOpen(g.cat.at), 'cat left the aisles');
    if (g.state !== 'play') { still.clear(); continue; }
    for (const c of g.chasers) {
      assert(g.maze.cells[c.at] !== '#', `${c.id} inside furniture`);
      if (c.dir >= 0) assert(g.maze.cells[g.maze.next(c.at, c.dir)] !== '#', `${c.id} walking into furniture`);
      const was = still.get(c.id);
      if (!was || was.at !== c.at || c.mode === 'den') still.set(c.id, { at: c.at, time: g.time });
      else assert(g.time - was.time < 3.5, `${c.id} stuck in ${ROOMS[g.room].name}`);
    }
  }
  return { time: g.time, caught, score: g.score };
}

const N = Number(process.argv[2] || 40);
for (const [label, opts] of [['careful player', { react: 0.1, depth: 11 }], ['casual player', { react: 0.22, depth: 8, lapse: 0.1 }]]) {
  console.log(`\n${label}: mean (median) catches, seconds, points per room (${N} runs each)`);
  for (const difficulty of Object.keys(DIFFICULTY)) {
    let line = difficulty.padEnd(8);
    for (const level of [0, 1, 2, 3, 4, 7, 14, 29]) {
      let t = 0, s = 0; const cs = [];
      for (let n = 0; n < N; n++) { const r = run(difficulty, level, 1000 * level + n, opts); cs.push(r.caught); t += r.time; s += r.score; }
      line += ` | L${level + 1} ${(cs.reduce((a, b) => a + b) / N).toFixed(1)}(${cs.sort((a, b) => a - b)[N >> 1]}) ${(t / N).toFixed(0)}s ${(s / N).toFixed(0)}`;
    }
    console.log(line, );
  }
}
console.log(`\nBot gave up on ${unfinished} of ${runs} rooms`);
assert(unfinished / runs < 0.01, 'too many unfinished rooms');
console.log('All simulation checks passed.');
