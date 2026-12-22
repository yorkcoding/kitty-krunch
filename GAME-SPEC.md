# After Hours: game spec

Build "After Hours", an original maze-chase game for iPad Safari, opened from the home screen. The player is a casual adult gamer who loves cats and antiques. It should be easy to pick up, charming and polished. Do not stop to ask questions; make sensible choices and list them at the end.

## Artwork (already made, use it as is)
The /art folder holds finished, original artwork. Read art/manifest.json first: it lists every file, frame and suggested timing.
- Copy what the game needs into /docs/assets. Do not redraw, recolor, trace or replace the cats, chasers, kibble or fish.
- Every frame uses the same square canvas and anchor point, so frames can be swapped without shifting. Never crop or auto-trim them.
- Files are 256px PNG with transparency, plus SVG masters for larger uses. Scale down smoothly, never pixelated.
- Anything new you draw (antiques, walls, buttons, icons) must match this style: thick dark outline, soft flat shading, thin cream edge.

## Choose your cat (shown before every new game)
- Seven cats: Ginger, Dixie, Kitten, Orange Kitty, Hercules, Binx, Gizmo. Use exactly these names.
- **Ginger is the star.** She appears first, largest, and is selected by default on first launch. She is also the face of the title screen and the home screen icon (art/icons). After that, remember the last cat chosen.
- Show the selected cat large and animated, with the others in a row or grid around it. Tap a cat to select it, then a big Play button. All seven must be visible without scrolling in portrait and landscape.
- Animate all seven at slightly different times: gentle bob, blinks every 2 to 5 seconds, occasional ear twitch. When picked, the cat does a quick chomp, then the happy face.
- All cats play identically. Keep a best score per cat and show it under the name.
- Offer "Play again" and "Change cat" after a game.

## Game
- The cat explores an estate auction house after closing. Wild animals have wandered in too. Eat all the kibble to finish a level.
- Four chasers, each with its own behavior:
  - Raccoon: follows the cat directly.
  - Snake: aims for the spot ahead of the cat to cut it off.
  - Skunk: guards an area, and leaves a short-lived scent cloud that slows the cat briefly.
  - Opossum: wanders, then speeds up when it has a clear view; now and then it plays dead for two seconds and is harmless while it does.
- Four fish per level. Eating one makes the chasers scared for a few seconds: they slow down, run away, and can be bumped back to their den for rising bonus points. Flash between the scared and normal frames before it ends.
- Kibble pieces are small in the aisles; the fish are clearly larger and gently pulse.
- Antiques appear briefly for bonus points: teapot, pocket watch, vase, oil lamp, music box. Each one found is added to a Collection screen with one accurate fact about that kind of antique.
- Five rooms with different mazes: furniture hall, china room, clock room, barn, attic. After the fifth, repeat with gradually higher speed.
- Three lives, an extra life at 10,000 points, and pause. Difficulty: Relaxed (default), Normal, Hard.
- Every kibble must be reachable, nothing may get stuck, and chasers must never trap the cat at the start.

## Animating the heads in the maze
- Characters are front-facing heads. Show direction by leaning and shifting toward the direction of travel plus a small bob. Never rotate a head upside down.
- Do not mirror the cats: their markings are not symmetrical, and those details matter.
- Eating: cycle idle, chomp_half, chomp_open, chomp_half while moving over kibble. Return to idle when not eating.
- Caught: show the caught frame, shrink gently and return to the start. Level complete: happy frame with a small hop.
- Chasers alternate frames a and b, with occasional blinks. When scared, use the scared frame, add a small shiver and make them paler. Once bumped, they fade to about 40% and hurry back to the den.
- Draw characters about 1.6 times the aisle width so faces stay readable, with a smaller fair collision area. Never let them hide the kibble ahead.

## Controls
- Swipe anywhere to turn, remembering the next turn so corners feel forgiving. Optional on-screen arrows in Settings, plus keyboard arrows.
- Prevent page scrolling, zooming and text selection during play. Pause when the app is hidden or the iPad rotates.

## Look and sound
- Warm lamplight, wood tones and deep evening blue. The floor behind characters should be dark and calm so every cat stands out, including Binx and Gizmo.
- Original soft sound effects and a quiet looping tune made with the Web Audio API, started only after a tap. Separate music and sound switches. Respect reduced motion.

## Originality
- Mazes, sounds, names and layouts must be original. Do not copy the name, characters, maze layouts, sounds or look of any existing game.

## Technical
- Plain HTML, CSS and JavaScript with canvas in /docs. No build step, no outside services, relative paths only, and an empty /docs/.nojekyll. It is hosted on GitHub Pages at /after-hours/.
- Load all art before play begins, with a simple loading state. Pre-scale sprites for the screen so drawing stays fast.
- Fixed-timestep game loop, same speed on 60Hz and 120Hz screens, sharp on Retina, portrait and landscape.
- Save scores, settings, last cat and Collection on the device. Works offline. Include a manifest, the supplied icons, and a service worker that delivers future updates.
- The repo is public: no people's names or personal details anywhere, and no mention of who the game is for. Add GAME-SPEC.md to .gitignore.

## Testing
- Playwright with WebKit and touch at 820x1180 and 1180x820. Look at every screen and fix anything ugly, cut off or hard to read.
- Screenshot all seven cats on the choice screen and in the maze. Check that each is recognizable at play size and that frames do not jump.
- Verify in code that every maze is fully connected. Run an automated player through all five rooms on each difficulty to find crashes, stuck characters and unfair difficulty.
- Test swiping, pause, rotation, changing cats, losing all lives, saved scores, offline and sound switches. Confirm no console errors.

## Finish
- Write a short README. Compare the game with this file line by line and fix gaps. Commit and push to main.
- End with choices made, anything unverified, and what to check by hand on a real iPad.
