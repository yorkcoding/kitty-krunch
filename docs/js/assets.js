// Loads every picture before play begins.
import { CATS, CAT_FRAMES, CHASERS, CHASER_FRAMES, ANTIQUES } from './data.js';

export const images = {};
const jobs = [];
const add = (key, path) => jobs.push([key, 'assets/' + path]);
for (const c of CATS) for (const f of CAT_FRAMES) {
  add(`${c.id}/${f}`, `cats/${c.id}_${f}.png`);
  add(`big/${c.id}/${f}`, `svg/cats/${c.id}_${f}.svg`);
}
for (const c of CHASERS) for (const f of CHASER_FRAMES) add(`${c.id}/${f}`, `chasers/${c.id}_${f}.png`);
for (const a of ANTIQUES) add(a.id, `antiques/${a.id}.png`);
add('kibble', 'items/kibble.png');
add('fish_a', 'items/fish_a.png');
add('fish_b', 'items/fish_b.png');

function load(url, tries = 3) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => tries > 1
      ? setTimeout(() => load(url, tries - 1).then(resolve, reject), 400)
      : reject(new Error('Could not load ' + url));
    img.src = url;
  });
}

export async function loadAll(progress) {
  let done = 0;
  await Promise.all(jobs.map(async ([key, url]) => {
    images[key] = await load(url);
    progress(++done / jobs.length);
  }));
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Smoothly scale a picture once, so each frame only has to copy it.
export function prescale(img, size) {
  let src = img, s = img.naturalWidth || img.width;
  while (s > size * 2) { // halve in steps for clean small sprites
    s = Math.max(size, s / 2);
    const half = makeCanvas(s, s), h = half.getContext('2d');
    h.imageSmoothingQuality = 'high';
    h.drawImage(src, 0, 0, half.width, half.height);
    src = half;
  }
  const c = makeCanvas(size, size), x = c.getContext('2d');
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
