// Scores, settings, last cat and Collection, kept on this device only.
const KEY = 'kitty-krunch.v1';
const fresh = () => ({ best: {}, lastCat: 'ginger', collection: [], settings: { music: true, sound: true, arrows: false, difficulty: 'relaxed' } });

function read() {
  const base = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    return { ...base, ...saved, best: { ...saved.best }, settings: { ...base.settings, ...saved.settings } };
  } catch { return base; }
}
export const store = read();
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage full or blocked: keep playing */ }
}
export function recordScore(cat, score) {
  if (score <= (store.best[cat] || 0)) return false;
  store.best[cat] = score;
  save();
  return true;
}
