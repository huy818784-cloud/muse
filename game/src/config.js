// Lantern Deep — shared constants: the five depths, directions and palette.
export const GAME_TITLE = 'Lantern Deep';
export const TAGLINE = 'Map the drowned labyrinth. Find the key. Reach the gate.';

// Each depth is a fresh procedural maze: bigger, more looped, more wisps.
export const LEVELS = [
  { name: 'Depth I — The Shallows', cols: 13, rows: 9, braid: 0.10, wisps: 0, flares: 3 },
  { name: 'Depth II — Salt Galleries', cols: 15, rows: 11, braid: 0.14, wisps: 1, flares: 3 },
  { name: 'Depth III — The Inkworks', cols: 17, rows: 11, braid: 0.18, wisps: 2, flares: 3 },
  { name: 'Depth IV — Choir of Stone', cols: 19, rows: 13, braid: 0.22, wisps: 3, flares: 4 },
  { name: 'Depth V — The Lantern Deep', cols: 21, rows: 15, braid: 0.26, wisps: 4, flares: 4 },
];

export const SHARDS_PER_LEVEL = 3;
export const WISP_TIME_PENALTY = 8; // seconds added when a wisp catches you
export const STEP_SECONDS = 0.155; // one cell of travel
export const SIGHT_DEPTH = 3; // passages the lantern lights, in steps
export const FLARE_DEPTH = 8;
export const FLARE_SECONDS = 4.5;

// Wall bits per cell.
export const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;
export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: NORTH, opposite: SOUTH },
  { name: 'east', dx: 1, dy: 0, wall: EAST, opposite: WEST },
  { name: 'south', dx: 0, dy: 1, wall: SOUTH, opposite: NORTH },
  { name: 'west', dx: -1, dy: 0, wall: WEST, opposite: EAST },
];

export const PALETTE = {
  ink: '#0a101d',
  deep: '#0e1626',
  floor: '#16233a',
  floorAlt: '#182741',
  explored: '#1d3355',
  wall: '#3ec6b8',
  wallDark: '#1f7a72',
  ghostWall: 'rgba(62,198,184,0.16)',
  lantern: '#ffc857',
  lanternSoft: '#ffe3a3',
  exit: '#ff6b5e',
  exitSoft: '#ffb3a7',
  key: '#ffd166',
  shard: '#8be9fd',
  wisp: '#c792ff',
  chalk: '#f4f1de',
  text: '#eef3ff',
  muted: '#93a5c4',
};
