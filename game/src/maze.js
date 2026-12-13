// Maze generation and pathfinding: randomized Prim carving, braiding for loops,
// breadth-first distances for placing the key, shards, wisps and the exit gate.
import { DIRS, NORTH, EAST, SOUTH, WEST } from './config.js';
import { shuffle } from './random.js';

export const indexOf = (maze, x, y) => y * maze.cols + x;
export const cellX = (maze, i) => i % maze.cols;
export const cellY = (maze, i) => Math.floor(i / maze.cols);
export const inside = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

/** Open neighbours of a cell: [{ dir, x, y, i }] for each passage with no wall. */
export function openNeighbours(maze, x, y) {
  const walls = maze.walls[indexOf(maze, x, y)];
  const out = [];
  for (const dir of DIRS) {
    if (walls & dir.wall) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (inside(maze, nx, ny)) out.push({ dir, x: nx, y: ny, i: indexOf(maze, nx, ny) });
  }
  return out;
}

export function isOpen(maze, x, y, dir) {
  return !(maze.walls[indexOf(maze, x, y)] & dir.wall) && inside(maze, x + dir.dx, y + dir.dy);
}

function knockDown(maze, x, y, dir) {
  maze.walls[indexOf(maze, x, y)] &= ~dir.wall;
  maze.walls[indexOf(maze, x + dir.dx, y + dir.dy)] &= ~dir.opposite;
}

/**
 * Carve a maze. `braid` is the share of dead ends opened into loops, so later depths
 * offer real route choices (and wisp-dodging detours) instead of one forced path.
 */
export function generateMaze(cols, rows, rng, braid = 0.15) {
  // Randomized Prim's algorithm: many junctions and short branches, so routes
  // fork often and a wrong turn is a decision, not a long corridor sentence.
  const maze = { cols, rows, walls: new Uint8Array(cols * rows).fill(NORTH | EAST | SOUTH | WEST) };
  const seen = new Uint8Array(cols * rows);
  const frontier = [];
  const addFrontier = (x, y) => {
    for (const dir of DIRS) {
      const nx = x + dir.dx, ny = y + dir.dy;
      if (inside(maze, nx, ny) && !seen[indexOf(maze, nx, ny)]) frontier.push({ x, y, dir });
    }
  };
  seen[0] = 1;
  addFrontier(0, 0);
  while (frontier.length) {
    const k = Math.floor(rng() * frontier.length);
    const { x, y, dir } = frontier.splice(k, 1)[0];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (seen[indexOf(maze, nx, ny)]) continue;
    knockDown(maze, x, y, dir);
    seen[indexOf(maze, nx, ny)] = 1;
    addFrontier(nx, ny);
  }
  // Braid: open some dead ends into loops.
  const deadEnds = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (openNeighbours(maze, x, y).length === 1) deadEnds.push({ x, y });
  }
  shuffle(deadEnds, rng);
  const toOpen = Math.floor(deadEnds.length * braid);
  for (let k = 0; k < toOpen; k++) {
    const { x, y } = deadEnds[k];
    const closed = DIRS.filter((d) => inside(maze, x + d.dx, y + d.dy) && (maze.walls[indexOf(maze, x, y)] & d.wall));
    if (closed.length) knockDown(maze, x, y, closed[Math.floor(rng() * closed.length)]);
  }
  return maze;
}

/** Breadth-first distances (in steps) from a cell; -1 where unreachable. */
export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [indexOf(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head], x = cellX(maze, i), y = cellY(maze, i);
    for (const n of openNeighbours(maze, x, y)) {
      if (dist[n.i] === -1) { dist[n.i] = dist[i] + 1; queue.push(n.i); }
    }
  }
  return dist;
}

/** Shortest path as a list of cells [{x,y}, ...] from start to goal, both included. */
export function shortestPath(maze, sx, sy, gx, gy, passable = null) {
  const start = indexOf(maze, sx, sy), goal = indexOf(maze, gx, gy);
  if (start === goal) return [{ x: sx, y: sy }];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  prev[start] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (i === goal) break;
    for (const n of openNeighbours(maze, cellX(maze, i), cellY(maze, i))) {
      if (prev[n.i] !== -2) continue;
      if (passable && n.i !== goal && !passable(n.i)) continue;
      prev[n.i] = i;
      queue.push(n.i);
    }
  }
  if (prev[goal] === -2) return null;
  const path = [];
  for (let i = goal; i !== -1; i = prev[i]) path.push({ x: cellX(maze, i), y: cellY(maze, i) });
  return path.reverse();
}

/** Cells within `depth` steps through open passages — what the lantern lights. */
export function litCells(maze, sx, sy, depth) {
  const dist = distancesFrom(maze, sx, sy);
  const lit = new Set();
  for (let i = 0; i < dist.length; i++) if (dist[i] >= 0 && dist[i] <= depth) lit.add(i);
  return lit;
}

/** The farthest cell from (sx, sy) by corridor distance — where the gate belongs. */
export function farthestCell(maze, sx, sy, rng) {
  const dist = distancesFrom(maze, sx, sy);
  let best = 0, bestDist = -1;
  const order = shuffle([...dist.keys()], rng);
  for (const i of order) if (dist[i] > bestDist) { bestDist = dist[i]; best = i; }
  return { x: cellX(maze, best), y: cellY(maze, best), dist: bestDist };
}

/** Dead-end cells, the natural hiding places for shards and the brass key. */
export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (openNeighbours(maze, x, y).length === 1) out.push({ x, y });
  }
  return out;
}
