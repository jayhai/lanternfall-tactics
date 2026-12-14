// Lanternfall — static game data: the map, the terrain and both rosters.
// Everything here is original: names, numbers and the ember-lit vale itself.

export const COLS = 11;
export const ROWS = 8;
export const TILE = 72;

// Terrain legend for MAP rows:
//   . embergrass plain    F pinewood (cover, slow)   H high crag (range+)
//   ~ lantern river       = stone bridge             R old ruin (heals)
//   * ember shrine (heals more, the warlord guards it)
export const TERRAIN = {
  '.': { name: 'Embergrass', cost: 1, def: 0, heal: 0, passable: true },
  'F': { name: 'Pinewood', cost: 2, def: 2, heal: 0, passable: true },
  'H': { name: 'High crag', cost: 2, def: 1, heal: 0, passable: true, high: true },
  '~': { name: 'Lantern river', cost: 99, def: 0, heal: 0, passable: false },
  '=': { name: 'Stone bridge', cost: 1, def: 0, heal: 0, passable: true },
  'R': { name: 'Old ruin', cost: 1, def: 2, heal: 4, passable: true },
  '*': { name: 'Ember shrine', cost: 1, def: 2, heal: 6, passable: true },
};

// The vale: the river splits the board, one bridge at row 3, the shrine
// in the south-east corner where Kazghar makes his stand.
export const MAP = [
  '..F...~..F.',
  '.R..H.~.F..',
  '...F..~..H.',
  '.H....=....',
  '....F.~.F..',
  '..F...~..R.',
  '.H..F.~.F..',
  '...R..~...*',
];

// Unit classes. range is [min, max] in Manhattan tiles; a ranged unit on a
// high crag reaches one tile farther. `splash` spreads part of a hit to the
// target's neighbours, `heal` restores an ally instead of harming a foe, and
// `guard` shields adjacent allies.
export const CLASSES = {
  knight: { title: 'Lantern Knight', glyph: '♞', move: 4, hp: 34, atk: 11, def: 5, range: [1, 1], guard: 2, color: '#f2c14e', dark: '#8a5a12' },
  archer: { title: 'Thorn Archer', glyph: '➶', move: 5, hp: 24, atk: 10, def: 2, range: [2, 3], color: '#7fd08a', dark: '#2c6e3c' },
  mage: { title: 'Ember Mage', glyph: '✦', move: 4, hp: 22, atk: 13, def: 1, range: [1, 2], splash: 0.45, color: '#ff8a5c', dark: '#9c3d14' },
  cleric: { title: 'Dawn Cleric', glyph: '☀', move: 5, hp: 25, atk: 7, def: 2, range: [1, 2], heal: 11, color: '#ffe9a8', dark: '#a87c1e' },
  brute: { title: 'Cindermaw Brute', glyph: '♜', move: 4, hp: 30, atk: 11, def: 3, range: [1, 1], color: '#c65b6e', dark: '#6e2434' },
  skitter: { title: 'Ash Skitter', glyph: '♟', move: 6, hp: 19, atk: 9, def: 1, range: [1, 1], color: '#a98fd0', dark: '#513a7a' },
  spitter: { title: 'Coal Spitter', glyph: '♝', move: 4, hp: 21, atk: 10, def: 1, range: [2, 2], color: '#d08a4e', dark: '#7a4a1e' },
  hexer: { title: 'Gloam Hexer', glyph: '♛', move: 4, hp: 23, atk: 12, def: 1, range: [1, 2], splash: 0.35, color: '#7a8fd0', dark: '#33457a' },
  warlord: { title: 'Ember Warlord', glyph: '♚', move: 4, hp: 42, atk: 14, def: 5, range: [1, 1], guard: 1, color: '#ff5c5c', dark: '#7a1414' },
};

// Starting rosters: [name, class, x, y]. The Lantern Guard holds the west
// bank; the Cindermaw warband has crossed to seize the ember shrine.
export const PLAYER_ROSTER = [
  ['Bram', 'knight', 1, 3],
  ['Sella', 'archer', 0, 2],
  ['Ivo', 'mage', 1, 5],
  ['Mira', 'cleric', 0, 4],
];

export const ENEMY_ROSTER = [
  ['Ghor', 'brute', 8, 3],
  ['Skrit', 'skitter', 9, 1],
  ['Vess', 'spitter', 8, 5],
  ['Morvain', 'hexer', 9, 6],
  ['Tusk', 'brute', 7, 4],
  ['Pell', 'skitter', 10, 3],
  ['Kazghar', 'warlord', 10, 7],
];

export const INTRO = [
  'The Cindermaw warband has crossed the lantern river to claim the ember shrine.',
  'Bram and the Lantern Guard are all that stand on the west bank.',
  'Defeat every foe. Pinewood and ruins blunt blows; high crags extend a bow.',
];
