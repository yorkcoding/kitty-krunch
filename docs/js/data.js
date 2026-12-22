// Names, facts, room layouts and tuning. No logic lives here.

export const CATS = [
  { id: 'ginger', name: 'Ginger', star: true },
  { id: 'dixie', name: 'Dixie' },
  { id: 'kitten', name: 'Kitten' },
  { id: 'orange', name: 'Orange Kitty' },
  { id: 'hercules', name: 'Hercules' },
  { id: 'binx', name: 'Binx' },
  { id: 'gizmo', name: 'Gizmo' },
];
export const CAT_FRAMES = ['idle', 'blink', 'ear_twitch', 'chomp_half', 'chomp_open', 'happy', 'caught'];

export const CHASERS = [
  { id: 'raccoon', name: 'Raccoon', tip: 'Follows you directly.' },
  { id: 'snake', name: 'Snake', tip: 'Heads for the spot ahead of you.' },
  { id: 'skunk', name: 'Skunk', tip: 'Guards one area. Its scent slows you.' },
  { id: 'opossum', name: 'Opossum', tip: 'Wanders, sprints if it sees you, plays dead.' },
];
export const CHASER_FRAMES = ['a', 'b', 'blink', 'scared'];

// Frame timings, from art/manifest.json (milliseconds).
export const TIMING = {
  eat: [['idle', 70], ['chomp_half', 60], ['chomp_open', 90], ['chomp_half', 60]],
  selected: [['chomp_open', 160], ['chomp_half', 90], ['happy', 900]],
  blink: 130,
  twitch: [['ear_twitch', 110], ['idle', 90], ['ear_twitch', 110]],
  move: [['a', 260], ['b', 220]],
  chaserBlink: 120,
  scaredEnding: 180,
  fish: 220,
};

export const ANTIQUES = [
  { id: 'teapot', name: 'Teapot', points: 400,
    fact: 'Unglazed clay teapots have been made in Yixing, China, since about the 1500s. The porous clay slowly takes on the flavor of the tea.' },
  { id: 'vase', name: 'Vase', points: 500,
    fact: 'The blue on classic blue-and-white porcelain vases comes from cobalt, painted on before the clear glaze is added and fired.' },
  { id: 'oil_lamp', name: 'Oil lamp', points: 600,
    fact: 'A lamp design from the 1780s, with a round hollow wick and a glass chimney, burned far brighter than earlier oil lamps.' },
  { id: 'music_box', name: 'Music box', points: 800,
    fact: 'In a cylinder music box, tiny pins on a turning cylinder pluck the tuned teeth of a steel comb to play the melody.' },
  { id: 'pocket_watch', name: 'Pocket watch', points: 1000,
    fact: 'Early pocket watches were wound with a small separate key. Winding by the crown became common in the later 1800s.' },
];

// # furniture   . kibble   o fish   C cat start   D den   - den gate
export const ROOMS = [
  { id: 'furniture', name: 'Furniture hall', map: `
###############
#.....o...#...#
#.###.#.#.#.#.#
#.###.#.......#
#.###.#.#####.#
#.....#...###.#
#.#.###.#.###.#
#.#.......#...#
#.#########o#.#
#...#DDDDD#...#
#.#.###-###.#.#
#o#.#.....#.#.#
#.#.#.#.#.#.#.#
#.....#.....#.#
#.###.#.###.#.#
#.###...###..o#
#.###########.#
#......C......#
#.#.#.#.#.#.#.#
#.....#...#...#
###############` },
  { id: 'china', name: 'China room', map: `
###############
#..o..........#
#.###.#.#####.#
#.#...........#
#.#.#####.###.#
#.....###....o#
#.###.#####.###
#.......#.....#
#.#####.#.###.#
#.............#
#.#.###-###.###
#...#DDDDD#...#
#.#.#######.#o#
#...#.....#...#
#.#.#.###.###.#
#o#......C#...#
#.#.#####.#.###
#.....###.....#
#.###.###.###.#
#.............#
###############` },
  { id: 'clock', name: 'Clock room', map: `
###############
#.....o.#.....#
#.###.#.#.#.#.#
#.............#
#.###########.#
#.#.........#.#
#.#.#.###.#.#.#
#.#.#.....#...#
#.#.###-###.#.#
#...#DDDDD#o#.#
#.#.#######.#.#
#o#.........#.#
#.###.#.#.#.#.#
#.#...#...#...#
#.#.#######.#.#
#...........#.#
#.#########.#.#
#.....#.....#.#
#.###.#.#.#.#o#
#....C........#
###############` },
  { id: 'barn', name: 'Barn', map: `
###############
#.....#...#...#
#.#.#.#.#.#.#.#
#.#...#...#...#
#.#.#.#.#.#.#.#
#...#.o.....#o#
#.#.#.#######.#
#.#.#.#DDDDD#.#
#.#.#.###-###.#
#.#...#.......#
#.###.#.#.#.#.#
#.###...#.#.#.#
#.###.#.#.#.#.#
#C..#.#.#.#...#
#.#.#.#.#.###.#
#...#.#...###.#
#.#.#.#.#.###.#
#.#...#.#.....#
#.###.#.#.#.#o#
#.....o...#...#
###############` },
  { id: 'attic', name: 'Attic', map: `
###############
###..o......###
###.#.###.#.###
#...#.....#...#
#.###.###.###.#
#.....###.....#
#.#.#####.###.#
#.#.....#.###.#
#.###.#.#.###.#
#.....#...#o..#
#.#######.#.#.#
#.#DDDDD#o#.#.#
#.###-###.#.#.#
#.........#...#
#.#.#.###.#.#.#
#.....#.......#
#.#####.#####.#
#o..###...###.#
#.#.#####.###.#
#........C....#
###############` },
];

// Speeds are aisle tiles per second; times are seconds.
export const DIFFICULTY = {
  relaxed: { name: 'Relaxed', cat: 4.7, chaser: 3.0, scared: 8.5, release: [1.5, 7, 14, 21], breakEvery: 8, breakFor: 5, guard: 5, hit: 0.55, antique: 12 },
  normal: { name: 'Normal', cat: 5.0, chaser: 4.1, scared: 7, release: [1, 4, 8, 12], breakEvery: 13, breakFor: 4, guard: 7, hit: 0.6, antique: 10 },
  hard: { name: 'Hard', cat: 5.3, chaser: 4.75, scared: 5.5, release: [0.5, 2.5, 5, 7.5], breakEvery: 18, breakFor: 3, guard: 9, hit: 0.62, antique: 9 },
};
export const BUMP_POINTS = [300, 600, 900, 1200];
export const EXTRA_LIFE_AT = 10000;
