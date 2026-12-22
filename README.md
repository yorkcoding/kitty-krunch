# Kitty Krunch

An original maze-chase game for iPad. Pick one of seven cats, explore an auction house after closing, and eat all the kibble while a raccoon, a snake, a skunk and an opossum wander the aisles.

**To play:** open the site in Safari, then Share → Add to Home Screen. It works offline after the first visit. Swipe anywhere to turn; arrow keys work too, and on-screen arrows can be switched on in Settings.

## What is here

| Folder | Contents |
| --- | --- |
| `docs/` | The whole game: plain HTML, CSS and JavaScript, no build step. Serve it with GitHub Pages (branch `main`, folder `/docs`). |
| `docs/js/data.js` | Room layouts, facts, speeds and difficulty settings |
| `docs/js/sim.js` | Game rules, with no drawing or sound |
| `art/` | Original artwork, with SVG masters |
| `tests/` | Automated players and browser checks |

## Changing the game

After any change in `docs/`, run this so installed copies pick up the update:

```
node tools/update-sw.mjs
```

Players get the new version the next time they reach the title screen.

## Testing

```
npm install
npx playwright install webkit
npm test
```

`node tests/server.mjs` serves the game locally at `http://localhost:8080/kitty-krunch/`.
