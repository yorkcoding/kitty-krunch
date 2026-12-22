// Draws the still part of each room once: floor, furniture (the maze walls), den and lamplight.
import { makeRng } from './sim.js';

const CREAM = 'rgba(255,246,228,.62)';
const INK = '#1d1210';

const ROOM_STYLE = {
  furniture: { floor: '#20233a', plank: '#262a44', frame: '#6b4128', frameTop: '#8a5836' },
  china: { floor: '#1c2838', plank: '#223045', frame: '#5c4a3a', frameTop: '#7b6650' },
  clock: { floor: '#241f36', plank: '#2b2541', frame: '#5a2f24', frameTop: '#794335' },
  barn: { floor: '#262330', plank: '#2e2a38', frame: '#6a3a28', frameTop: '#884f37' },
  attic: { floor: '#1f2136', plank: '#272a42', frame: '#544238', frameTop: '#70594b' },
};

export function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Small drawing kit for one piece of furniture; all measures are in tiles.
class Pen {
  constructor(ctx, u, x, y) { this.c = ctx; this.u = u; this.ox = x; this.oy = y; this.line = Math.max(1.5, u * 0.05); }
  box(x, y, w, h, r, fill, edge = this.line) {
    const { c, u } = this;
    rr(c, this.ox + x * u, this.oy + y * u, w * u, h * u, r * u);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.lineWidth = edge; c.strokeStyle = INK; c.stroke(); }
  }
  oval(x, y, rx, ry, fill, edge = 0, ink = INK) {
    const { c, u } = this;
    c.beginPath();
    c.ellipse(this.ox + x * u, this.oy + y * u, rx * u, ry * u, 0, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.lineWidth = edge; c.strokeStyle = ink; c.stroke(); }
  }
  path(points, color, width) {
    const { c, u } = this;
    c.beginPath();
    points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](this.ox + x * u, this.oy + y * u));
    c.lineWidth = width * u; c.strokeStyle = color; c.lineCap = c.lineJoin = 'round'; c.stroke();
  }
  // The body every piece shares: cream edge, dark outline, top surface and a darker front.
  body(w, h, top, front, r = 0.14, lip = 0.3) {
    const i = 0.09, { c, u, line } = this;
    const cream = line * 0.75;
    rr(c, this.ox + i * u - line - cream, this.oy + i * u - line - cream, (w - 2 * i) * u + 2 * (line + cream), (h - 2 * i) * u + 2 * (line + cream), r * u + line + cream);
    c.fillStyle = CREAM; c.fill();
    rr(c, this.ox + i * u - line, this.oy + i * u - line, (w - 2 * i) * u + 2 * line, (h - 2 * i) * u + 2 * line, r * u + line);
    c.fillStyle = INK; c.fill();
    this.box(i, i, w - 2 * i, h - 2 * i, r, front, 0);
    this.box(i, i, w - 2 * i, h - 2 * i - lip, r, top, 0);
    this.path([[i + 0.12, h - i - lip], [w - i - 0.12, h - i - lip]], 'rgba(20,10,8,.55)', 0.035);
    this.path([[i + 0.16, i + 0.08], [w - i - 0.16, i + 0.08]], 'rgba(255,235,200,.22)', 0.05);
  }
}

const shades = (list, rnd) => list[(rnd() * list.length) | 0];

function drawFurniture(p, w, h, rnd) {
  const [top, front] = shades([['#8a5a38', '#69401f'], ['#7a4a33', '#5a3020'], ['#94683f', '#6f4a28']], rnd);
  if (w === 1 && h === 1) {
    p.body(w, h, top, front, 0.4, 0.14);
    p.oval(0.5, 0.45, 0.28, 0.25, '#7d3b46', p.line * 0.7);
    p.oval(0.43, 0.38, 0.1, 0.06, 'rgba(255,220,210,.3)');
  } else if (w > 1 && h > 1) {
    p.body(w, h, top, front, 0.2);
    p.box(0.35, 0.35, w - 0.7, h - 1, 0.12, '#38566a', p.line * 0.7);
    p.box(0.47, 0.47, w - 0.94, h - 1.24, 0.08, null, 0);
    p.c.strokeStyle = 'rgba(240,214,160,.55)'; p.c.lineWidth = p.line * 0.7; p.c.stroke();
    const cy = (h - 0.3) / 2;
    p.oval(w / 2, cy, 0.3, 0.26, '#c99a4a', p.line * 0.7);
    p.oval(w / 2, cy, 0.16, 0.13, '#8d6326');
    for (const x of w > 2 ? [w / 2 - 0.75, w / 2 + 0.75] : []) { p.oval(x, cy, 0.11, 0.1, '#efe3c8', p.line * 0.6); p.oval(x, cy, 0.04, 0.04, '#f5a742'); }
  } else if (w > h) {
    if (rnd() < 0.4) { // sofa
      const [a, b, c] = shades([['#7d3b46', '#5c2833', '#97505a'], ['#3d6462', '#2a4847', '#52807c']], rnd);
      p.body(w, h, a, b, 0.2, 0.22);
      const n = Math.max(1, w - 1), cw = (w - 0.6) / n;
      for (let i = 0; i < n; i++) p.box(0.3 + i * cw + 0.03, 0.34, cw - 0.06, 0.38, 0.1, c, p.line * 0.6);
      p.box(0.09, 0.2, 0.2, 0.7, 0.1, c, p.line * 0.6); p.box(w - 0.29, 0.2, 0.2, 0.7, 0.1, c, p.line * 0.6);
    } else { // dresser
      p.body(w, h, top, front, 0.1, 0.42);
      for (let i = 0; i < w; i++) {
        p.box(i + 0.17, 0.57, 0.66, 0.25, 0.05, top, p.line * 0.5);
        p.oval(i + 0.5, 0.695, 0.05, 0.05, '#e0b356');
      }
      p.box(w / 2 - 0.45, 0.16, 0.9, 0.25, 0.04, 'rgba(238,220,184,.5)', 0);
    }
  } else if (rnd() < 0.4) { // daybed
    const [a, b] = shades([['#4a5f86', '#35476a'], ['#7d3b46', '#5c2833']], rnd);
    p.body(w, h, top, front, 0.14, 0.2);
    p.box(0.2, 0.25, 0.6, h - 0.65, 0.1, a, p.line * 0.6);
    p.box(0.26, 0.31, 0.48, 0.3, 0.1, '#dccfb4', p.line * 0.6);
    p.box(0.2, h * 0.55, 0.6, 0.14, 0.02, b, 0);
  } else { // sideboard seen from its end
    p.body(w, h, top, front, 0.1, 0.32);
    p.box(0.24, 0.26, 0.52, h - 0.84, 0.06, null, p.line * 0.5);
    p.path([[0.5, 0.45], [0.5, h - 0.8]], 'rgba(255,225,180,.16)', 0.07);
    p.oval(0.5, h - 0.25, 0.05, 0.05, '#e0b356');
  }
}

function plate(p, x, y, r, kind) {
  p.oval(x, y, r, r * 0.95, '#e6e6e2', p.line * 0.55);
  p.oval(x, y, r * 0.72, r * 0.68, null, p.line * 0.6, ['#4a6fae', '#b06a5a', '#5d9080'][kind]);
  p.oval(x, y, r * 0.22, r * 0.2, ['#4a6fae', '#b06a5a', '#5d9080'][kind]);
}
function drawChina(p, w, h, rnd) {
  const [top, front] = shades([['#4f7376', '#34504f'], ['#5a6f86', '#3d4d63']], rnd), kind = (rnd() * 3) | 0;
  p.body(w, h, top, front, 0.1, w > h ? 0.26 : 0.22);
  if (w === 1 && h === 1) { // vase on a stand
    p.oval(0.5, 0.42, 0.2, 0.2, '#e6e6e2', p.line * 0.6);
    p.box(0.41, 0.16, 0.18, 0.12, 0.04, '#e6e6e2', p.line * 0.6);
    p.path([[0.34, 0.42], [0.66, 0.42]], ['#4a6fae', '#b06a5a', '#5d9080'][kind], 0.07);
  } else if (w > 1 && h > 1) {
    p.box(0.28, 0.28, w - 0.56, h - 0.82, 0.12, '#2c4244', p.line * 0.6);
    plate(p, w / 2, (h - 0.25) / 2, 0.46, kind);
    for (const [x, y] of [[0.6, 0.62], [w - 0.6, 0.62], [0.6, h - 0.88], [w - 0.6, h - 0.88]]) plate(p, x, y, 0.2, (kind + 1) % 3);
  } else if (w > h) for (let i = 0; i < w; i++) {
    plate(p, i + 0.5, 0.4, 0.24, (kind + i) % 3);
    p.box(i + 0.2, 0.71, 0.6, 0.12, 0.03, 'rgba(180,220,225,.25)', 0);
  } else for (let i = 0; i < h; i++) plate(p, 0.5, i * (h - 0.25) / h + 0.42, 0.24, (kind + i) % 3);
}

function face(p, x, y, r, rnd) {
  p.oval(x, y, r, r, '#c0903f', p.line * 0.7);
  p.oval(x, y, r * 0.78, r * 0.78, '#e9dfc6');
  const { c, u } = p;
  c.fillStyle = '#5a4630';
  for (let i = 0; i < 12; i += r > 0.4 ? 1 : 3) {
    const a = i * Math.PI / 6;
    c.beginPath(); c.arc(p.ox + (x + Math.sin(a) * r * 0.6) * u, p.oy + (y - Math.cos(a) * r * 0.6) * u, Math.max(0.8, r * 0.055 * u), 0, 7); c.fill();
  }
  const a = rnd() * 6.28, b = rnd() * 6.28;
  p.path([[x, y], [x + Math.sin(a) * r * 0.5, y - Math.cos(a) * r * 0.5]], '#2d2436', 0.035);
  p.path([[x, y], [x + Math.sin(b) * r * 0.34, y - Math.cos(b) * r * 0.34]], '#2d2436', 0.05);
}
function drawClock(p, w, h, rnd) {
  const [top, front] = shades([['#7a3f2c', '#57281b'], ['#6d4630', '#4b2d1d'], ['#834b2e', '#5f321d']], rnd);
  if (w === 1 && h === 1) { p.body(w, h, top, front, 0.42, 0.1); face(p, 0.5, 0.47, 0.32, rnd); return; }
  p.body(w, h, top, front, 0.12, 0.2);
  if (w > 1 && h > 1) {
    p.box(0.26, 0.26, w - 0.52, h - 0.74, 0.12, '#4b2d1d', p.line * 0.6);
    face(p, w / 2, (h - 0.2) / 2, Math.min(w, h) * 0.3, rnd);
  } else if (w > h) {
    for (let i = 0; i < w; i++) if (i % 2 === 0) face(p, i + 0.5, 0.42, 0.26, rnd);
    else { p.box(i + 0.2, 0.24, 0.6, 0.38, 0.05, front, p.line * 0.5); p.path([[i + 0.34, 0.43], [i + 0.66, 0.43]], '#c0903f', 0.05); }
  } else { // longcase clock: face, then a glass door with its pendulum
    face(p, 0.5, 0.47, 0.29, rnd);
    p.box(0.27, 0.92, 0.46, h - 1.32, 0.06, '#2e1a14', p.line * 0.6);
    const y = 0.92 + (h - 1.32) * 0.72, x = 0.5 + (rnd() - 0.5) * 0.12;
    p.path([[0.5, 0.98], [x, y]], '#c0903f', 0.04);
    p.oval(x, y, 0.12, 0.12, '#dcae52', p.line * 0.5);
  }
}

function drawBarn(p, w, h, rnd) {
  if (w === 1 && h === 1) { // barrel
    p.body(w, h, '#7f5636', '#5b3a22', 0.45, 0.12);
    p.oval(0.5, 0.45, 0.31, 0.28, '#94683f', p.line * 0.7);
    for (const x of [0.38, 0.5, 0.62]) p.path([[x, 0.24], [x, 0.66]], 'rgba(50,28,14,.6)', 0.03);
    return;
  }
  if (rnd() < 0.62 || (w > 1 && h > 1)) { // hay
    p.body(w, h, '#a9853f', '#846328', 0.16, 0.26);
    for (let i = 0; i < w * h * 11; i++) {
      const x = 0.2 + rnd() * (w - 0.4), y = 0.2 + rnd() * (h - 0.4), a = (rnd() - 0.5) * 1.2;
      p.path([[x, y], [x + Math.cos(a) * 0.13, y + Math.sin(a) * 0.13]], shades(['#caa758', '#8b6a2c', '#bb964a'], rnd), 0.03);
    }
    if (w >= h) for (let x = 0.5; x < w; x++) p.path([[x, 0.12], [x, h - 0.13]], '#6d3a22', 0.06);
    if (h > w || (w > 1 && h > 1)) for (let y = 0.5; y < h; y++) p.path([[0.12, y], [w - 0.12, y]], '#6d3a22', 0.06);
  } else { // crates
    p.body(w, h, '#7a5337', '#573722', 0.06, 0.24);
    const n = Math.max(w, h);
    for (let i = 0; i < n; i++) {
      const x = w > h ? i : 0, y = w > h ? 0 : i * (h - 0.24) / h, e = w > h ? 0.72 : (h - 0.24) / h - 0.06;
      p.box(x + 0.17, y + 0.17, 0.66, e - 0.12, 0.04, '#8d6442', p.line * 0.6);
      p.path([[x + 0.25, y + 0.25], [x + 0.75, y + e - 0.05]], '#5f3f27', 0.07);
    }
  }
}

function drawAttic(p, w, h, rnd) {
  if (w === 1 && h === 1) { // hat box
    const c = shades(['#6e5a86', '#86566a', '#4f7376'], rnd);
    p.body(w, h, c, '#40344f', 0.45, 0.14);
    p.oval(0.5, 0.44, 0.31, 0.27, c, p.line * 0.7);
    p.path([[0.5, 0.18], [0.5, 0.7]], '#d9c08a', 0.07); p.path([[0.2, 0.44], [0.8, 0.44]], '#d9c08a', 0.07);
    return;
  }
  if (w > 1 && h > 1) { // something under a dust sheet
    p.body(w, h, '#8f8f9f', '#6b6b7d', 0.3, 0.34);
    for (let i = 0; i < w * 2; i++) { const x = 0.35 + i * (w - 0.7) / (w * 2 - 1); p.path([[x, h * 0.42 + rnd() * 0.3], [x + (rnd() - 0.5) * 0.16, h - 0.2]], 'rgba(60,60,80,.45)', 0.05); }
    p.oval(w / 2, h * 0.32, w * 0.27, h * 0.13, 'rgba(255,255,255,.13)');
    return;
  }
  const [top, front] = shades([['#6d4a36', '#4c3022'], ['#4e6156', '#35443b'], ['#74503a', '#52341f'], ['#5c5474', '#403a55']], rnd);
  p.body(w, h, top, front, 0.12, 0.3);
  const strap = '#b98f4d';
  if (w > h) {
    for (const x of w > 2 ? [0.55, w / 2, w - 0.55] : [0.5, w - 0.5]) p.path([[x, 0.14], [x, 0.86]], strap, 0.09);
    p.box(w / 2 - 0.13, 0.53, 0.26, 0.2, 0.04, '#e0b356', p.line * 0.5);
  } else {
    for (const y of h > 2 ? [0.6, h / 2, h - 0.75] : [0.5, h - 0.75]) p.path([[0.14, y], [0.86, y]], strap, 0.09);
    p.box(0.37, h - 0.46, 0.26, 0.2, 0.04, '#e0b356', p.line * 0.5);
  }
}

const DRAW = { furniture: drawFurniture, china: drawChina, clock: drawClock, barn: drawBarn, attic: drawAttic };

// Cover every wall tile with rectangles, largest first, so walls read as separate pieces.
export function splitIntoPieces(isWall, W, H) {
  const free = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && isWall(x, y) && !used.has(y * W + x);
  const used = new Set(), pieces = [];
  const sizes = [];
  for (let w = 1; w <= 5; w++) for (let h = 1; h <= 5; h++) {
    if (Math.min(w, h) === 1 && Math.max(w, h) > 4) continue;
    sizes.push([w, h]);
  }
  sizes.sort((a, b) => (Math.min(...b) > 1) - (Math.min(...a) > 1) || b[0] * b[1] - a[0] * a[1]);
  for (const [w, h] of sizes) for (let y = 1; y + h < H; y++) for (let x = 1; x + w < W; x++) {
    let ok = true;
    for (let j = 0; ok && j < h; j++) for (let i = 0; ok && i < w; i++) ok = free(x + i, y + j);
    if (!ok) continue;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used.add((y + j) * W + x + i);
    pieces.push({ x, y, w, h });
  }
  return pieces;
}

// view: { u: tile size in pixels, x0, y0: pixel position of tile (0,0), W, H, at(x, y): maze character in view space }
export function drawRoom(ctx, roomId, view, seed) {
  const { u, x0, y0, W, H, at } = view, style = ROOM_STYLE[roomId], rnd = makeRng(seed * 977 + 5);
  const line = Math.max(2, u * 0.06), cream = u * 0.04;
  const X = x => x0 + x * u, Y = y => y0 + y * u;

  // Outer room frame.
  const e = 0.42;
  rr(ctx, X(e) - line - cream, Y(e) - line - cream, (W - 2 * e) * u + 2 * (line + cream), (H - 2 * e) * u + 2 * (line + cream), u * 0.42);
  ctx.fillStyle = CREAM; ctx.fill();
  rr(ctx, X(e) - line, Y(e) - line, (W - 2 * e) * u + 2 * line, (H - 2 * e) * u + 2 * line, u * 0.38);
  ctx.fillStyle = INK; ctx.fill();
  rr(ctx, X(e), Y(e), (W - 2 * e) * u, (H - 2 * e) * u, u * 0.32);
  ctx.fillStyle = style.frame; ctx.fill();
  rr(ctx, X(e) + u * 0.12, Y(e) + u * 0.12, (W - 2 * e - 0.24) * u, (H - 2 * e - 0.24) * u, u * 0.24);
  ctx.strokeStyle = style.frameTop; ctx.lineWidth = u * 0.12; ctx.stroke();
  rr(ctx, X(0.94), Y(0.94), (W - 1.88) * u, (H - 1.88) * u, u * 0.16);
  ctx.fillStyle = style.floor; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.stroke();

  // Quiet floorboards (tiles in the china and clock rooms).
  ctx.save();
  rr(ctx, X(0.94), Y(0.94), (W - 1.88) * u, (H - 1.88) * u, u * 0.16); ctx.clip();
  ctx.strokeStyle = style.plank; ctx.lineWidth = Math.max(1, u * 0.035);
  ctx.beginPath();
  if (roomId === 'china' || roomId === 'clock') {
    for (let x = 1; x < W; x++) { ctx.moveTo(X(x), Y(0)); ctx.lineTo(X(x), Y(H)); }
    for (let y = 1; y < H; y++) { ctx.moveTo(X(0), Y(y)); ctx.lineTo(X(W), Y(y)); }
  } else {
    for (let y = 1; y < H; y += 0.5) {
      ctx.moveTo(X(0), Y(y)); ctx.lineTo(X(W), Y(y));
      for (let x = rnd() * 5; x < W; x += 3 + rnd() * 3) { ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x), Y(y + 0.5)); }
    }
  }
  ctx.stroke();
  ctx.restore();

  // The den: one big open crate with a blanket inside and a low gate.
  let a = [W, H, 0, 0], gate;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(x, y) === 'D') a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)];
    if (at(x, y) === '-') gate = [x, y];
  }
  const [dx, dy, dw, dh] = [a[0], a[1], a[2] - a[0] + 1, a[3] - a[1] + 1];
  const inDen = (x, y) => x >= dx - 1 && x <= dx + dw && y >= dy - 1 && y <= dy + dh;

  for (const q of splitIntoPieces((x, y) => at(x, y) === '#' && !inDen(x, y), W, H)) DRAW[roomId](new Pen(ctx, u, X(q.x), Y(q.y)), q.w, q.h, rnd);

  const crate = new Pen(ctx, u, X(dx - 1), Y(dy - 1));
  crate.body(dw + 2, dh + 2, '#6f5446', '#4e382d', 0.16, 0.24);
  const n = (dw + 2) * 2;
  for (let i = 1; i < n; i++) crate.path([[i / 2, 0.14], [i / 2, dh + 1.86]], 'rgba(40,22,16,.35)', 0.03);
  crate.box(0.86, 0.86, dw + 0.28, dh + 0.28, 0.2, '#2b2030', line);
  crate.box(1.04, 1.04, dw - 0.08, dh - 0.08, 0.16, '#4b2f42', 0);
  for (let i = 0; i < 5; i++) {
    const [px, py] = dw > dh ? [1.3 + i * (dw - 0.6) / 4, 1.5] : [1.5, 1.3 + i * (dh - 0.6) / 4];
    crate.oval(px, py, 0.1, 0.1, '#5d3c51');
  }
  { // Gate opening.
    const g = new Pen(ctx, u, X(gate[0]), Y(gate[1]));
    const flat = gate[1] < dy || gate[1] >= dy + dh;
    const before = flat ? gate[1] < dy : gate[0] < dx; // which side of the den the gate is on
    const from = before ? 0.03 : -0.2;
    g.box(flat ? 0.02 : from, flat ? from : 0.02, flat ? 0.96 : 1.17, flat ? 1.17 : 0.96, 0.02, '#2b2030', 0);
    for (const s of [0.1, 0.37, 0.63, 0.9]) flat ? g.path([[s, 0.32], [s, 0.68]], '#c79a5b', 0.07) : g.path([[0.32, s], [0.68, s]], '#c79a5b', 0.07);
    flat ? g.path([[0.06, 0.5], [0.94, 0.5]], '#e0b670', 0.08) : g.path([[0.5, 0.06], [0.5, 0.94]], '#e0b670', 0.08);
  }

  // Evening shade with pools of warm lamplight.
  ctx.save();
  rr(ctx, X(e), Y(e), (W - 2 * e) * u, (H - 2 * e) * u, u * 0.32); ctx.clip();
  ctx.fillStyle = 'rgba(14,16,46,.30)'; ctx.fillRect(X(0), Y(0), W * u, H * u);
  ctx.globalCompositeOperation = 'lighter';
  for (const [fx, fy, r] of [[0.22, 0.2, 6], [0.8, 0.42, 6.5], [0.3, 0.8, 6.5]]) {
    const g = ctx.createRadialGradient(X(W * fx), Y(H * fy), 0, X(W * fx), Y(H * fy), r * u);
    g.addColorStop(0, 'rgba(255,178,84,.17)'); g.addColorStop(0.5, 'rgba(255,160,70,.07)'); g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g; ctx.fillRect(X(0), Y(0), W * u, H * u);
  }
  ctx.restore();
}
