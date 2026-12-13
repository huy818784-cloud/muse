// Game state and rules: levels, movement, the filling map, key and shards,
// patrolling wisps, flares, chalk marks, timing, counting and scoring.
import {
  LEVELS, SHARDS_PER_LEVEL, WISP_TIME_PENALTY, STEP_SECONDS,
  SIGHT_DEPTH, FLARE_DEPTH, FLARE_SECONDS, DIRS,
} from './config.js';
import { makeRng, shuffle } from './random.js';
import {
  generateMaze, distancesFrom, shortestPath, litCells,
  farthestCell, deadEnds, indexOf, isOpen,
} from './maze.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_LEVEL_DONE = 'level-done';
export const SCREEN_VICTORY = 'victory';

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.screen = SCREEN_TITLE;
    this.levelIndex = 0;
    this.totalTime = 0;
    this.totalMoves = 0;
    this.totalShards = 0;
    this.events = []; // drained by main.js for sound: 'step','bump','key','shard',...
    this.startLevel(0, seed);
  }

  /** Build a fresh depth: maze, gate at the far end, key off the direct route. */
  startLevel(levelIndex, seed = this.seed) {
    const spec = LEVELS[levelIndex];
    const rng = makeRng(seed * 100003 + levelIndex * 7919 + 17);
    this.levelIndex = levelIndex;
    this.spec = spec;
    this.maze = generateMaze(spec.cols, spec.rows, rng, spec.braid);
    this.start = { x: 0, y: spec.rows - 1 };
    this.exit = farthestCell(this.maze, this.start.x, this.start.y, rng);

    const distStart = distancesFrom(this.maze, this.start.x, this.start.y);
    const distExit = distancesFrom(this.maze, this.exit.x, this.exit.y);
    const direct = distStart[indexOf(this.maze, this.exit.x, this.exit.y)];

    // Key: a dead end (or far cell) that forces a real detour off the direct route.
    const ends = shuffle(deadEnds(this.maze), rng)
      .filter((c) => !(c.x === this.start.x && c.y === this.start.y) && !(c.x === this.exit.x && c.y === this.exit.y));
    const detour = (c) => distStart[indexOf(this.maze, c.x, c.y)] + distExit[indexOf(this.maze, c.x, c.y)] - direct;
    ends.sort((a, b) => detour(b) - detour(a));
    const keyCell = ends.find((c) => detour(c) >= 6) || ends[0] ||
      farthestCell(this.maze, this.exit.x, this.exit.y, rng);
    this.key = { ...keyCell, taken: false };

    // Shards hide in other dead ends, spread away from the key.
    this.shards = ends
      .filter((c) => c !== keyCell && Math.abs(c.x - keyCell.x) + Math.abs(c.y - keyCell.y) > 4)
      .slice(0, SHARDS_PER_LEVEL)
      .map((c) => ({ ...c, taken: false }));

    // Par: the perfect run — start to key to gate, no wrong turns.
    this.par = distStart[indexOf(this.maze, this.key.x, this.key.y)] +
      distExit[indexOf(this.maze, this.key.x, this.key.y)];

    // Wisps patrol a corridor stretch away from the start.
    this.wisps = [];
    for (let k = 0; k < spec.wisps; k++) {
      const anchor = ends[(k * 3 + 2) % Math.max(1, ends.length)] || this.exit;
      const far = farthestCell(this.maze, anchor.x, anchor.y, rng);
      const route = shortestPath(this.maze, anchor.x, anchor.y, far.x, far.y) || [anchor];
      const clearOf = (c) => [this.start, this.key, this.exit]
        .every((g) => Math.abs(c.x - g.x) + Math.abs(c.y - g.y) > 2);
      const safe = route.filter(clearOf);
      const patrol = (safe.length >= 3 ? safe : route).slice(0, Math.min(route.length, 7 + k * 2));
      this.wisps.push({
        route: patrol, at: (k * 2.3) % Math.max(1, patrol.length - 1),
        dir: 1, speed: 0.82 + levelIndex * 0.11 + k * 0.05, phase: rng() * 6.28,
      });
    }

    this.player = { x: this.start.x, y: this.start.y, px: this.start.x, py: this.start.y, facing: 'east' };
    this.checkpoint = { ...this.start };
    this.anim = null; // { fromX, fromY, toX, toY, t }
    this.queue = []; // queued direction names (held keys / click-to-walk)
    this.explored = new Set();
    this.trail = [indexOf(this.maze, this.start.x, this.start.y)];
    this.chalk = new Set();
    this.moves = 0;
    this.time = 0;
    this.penalty = 0;
    this.flares = spec.flares;
    this.flareLeft = 0;
    this.hasKey = false;
    this.invulnerable = 0;
    this.banner = '';
    this.bannerLeft = 0;
    this.flash = 0;
    this.reveal();
  }

  get elapsed() { return this.time + this.penalty; }
  get shardsTaken() { return this.shards.filter((s) => s.taken).length; }
  get exploredPercent() {
    return Math.round((this.explored.size / (this.maze.cols * this.maze.rows)) * 100);
  }
  /** Compass bearing to the current objective (key first, then the gate). */
  get objective() { return this.hasKey ? this.exit : this.key; }

  reveal() {
    const depth = this.flareLeft > 0 ? FLARE_DEPTH : SIGHT_DEPTH;
    this.lit = litCells(this.maze, this.player.x, this.player.y, depth);
    for (const i of this.lit) this.explored.add(i);
  }

  say(text, seconds = 2.6) { this.banner = text; this.bannerLeft = seconds; }

  beginRun() {
    this.totalTime = 0; this.totalMoves = 0; this.totalShards = 0;
    this.startLevel(0);
    this.screen = SCREEN_PLAY;
    this.say('Find the brass key, then reach the gate.', 3.2);
  }

  /** Queue one step; held keys and click-to-walk both feed this. */
  queueStep(dirName) {
    if (this.screen !== SCREEN_PLAY) return;
    if (this.queue.length < 64) this.queue.push(dirName);
  }

  /** Click-to-walk: path through corridors already inked on the map. */
  walkTo(x, y) {
    if (this.screen !== SCREEN_PLAY) return false;
    const path = shortestPath(this.maze, this.player.x, this.player.y, x, y,
      (i) => this.explored.has(i));
    if (!path || path.length < 2) return false;
    this.queue = [];
    for (let k = 1; k < path.length; k++) {
      const dx = path[k].x - path[k - 1].x, dy = path[k].y - path[k - 1].y;
      this.queue.push(DIRS.find((d) => d.dx === dx && d.dy === dy).name);
    }
    return true;
  }

  useFlare() {
    if (this.screen !== SCREEN_PLAY || this.flares <= 0 || this.flareLeft > 0) return;
    this.flares--;
    this.flareLeft = FLARE_SECONDS;
    this.reveal();
    this.events.push('flare');
    this.say('Flare lit — the map drinks the light.', 2);
  }

  toggleChalk() {
    if (this.screen !== SCREEN_PLAY) return;
    const i = indexOf(this.maze, this.player.x, this.player.y);
    if (this.chalk.has(i)) this.chalk.delete(i); else this.chalk.add(i);
    this.events.push('chalk');
  }

  restartLevel() {
    const keep = this.screen;
    this.startLevel(this.levelIndex);
    this.screen = keep === SCREEN_TITLE ? SCREEN_TITLE : SCREEN_PLAY;
    this.say('The lantern is relit. Again, from the shallows of this depth.', 2.4);
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) { this.screen = SCREEN_VICTORY; return; }
    this.startLevel(this.levelIndex + 1);
    this.screen = SCREEN_PLAY;
    this.say(`${this.spec.name}. The key is somewhere in the dark.`, 3.2);
  }

  /** Star rating for a finished depth: route efficiency, shards and map inked. */
  rating() {
    const efficiency = this.par / Math.max(1, this.moves);
    let score = efficiency * 60 + (this.shardsTaken / SHARDS_PER_LEVEL) * 25 +
      Math.min(1, this.exploredPercent / 85) * 15;
    if (this.penalty > 0) score -= Math.min(12, this.penalty);
    return score >= 78 ? 3 : score >= 52 ? 2 : 1;
  }

  update(dt) {
    if (this.bannerLeft > 0) this.bannerLeft -= dt;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.screen !== SCREEN_PLAY) return;
    this.time += dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.flareLeft > 0) { this.flareLeft -= dt; if (this.flareLeft <= 0) this.reveal(); }

    // Wisps glide along their patrol routes.
    for (const w of this.wisps) {
      w.at += w.dir * w.speed * dt;
      if (w.at >= w.route.length - 1) { w.at = w.route.length - 1; w.dir = -1; }
      if (w.at <= 0) { w.at = 0; w.dir = 1; }
    }

    // Movement: one cell at a time, smoothly interpolated.
    if (this.anim) {
      this.anim.t += dt / STEP_SECONDS;
      const t = Math.min(1, this.anim.t);
      const ease = t * t * (3 - 2 * t);
      this.player.px = this.anim.fromX + (this.anim.toX - this.anim.fromX) * ease;
      this.player.py = this.anim.fromY + (this.anim.toY - this.anim.fromY) * ease;
      if (t >= 1) { this.anim = null; this.onArrive(); }
    }
    if (!this.anim && this.queue.length && this.screen === SCREEN_PLAY) {
      this.tryStep(this.queue.shift());
    }
    this.checkWispCatch();
  }

  tryStep(dirName) {
    const dir = DIRS.find((d) => d.name === dirName);
    this.player.facing = dirName;
    const { x, y } = this.player;
    if (!isOpen(this.maze, x, y, dir)) {
      this.events.push('bump');
      this.queue = this.queue.filter((q) => q !== dirName || false).slice(0, 0);
      return;
    }
    const nx = x + dir.dx, ny = y + dir.dy;
    // The gate stays shut without the brass key.
    if (nx === this.exit.x && ny === this.exit.y && !this.hasKey) {
      this.events.push('locked');
      this.say('The gate is locked. It wants a brass key.', 2.6);
      this.queue = [];
      return;
    }
    this.moves++;
    this.anim = { fromX: x, fromY: y, toX: nx, toY: ny, t: 0 };
    this.player.x = nx; this.player.y = ny;
    this.events.push('step');
  }

  onArrive() {
    const { x, y } = this.player;
    this.player.px = x; this.player.py = y;
    const i = indexOf(this.maze, x, y);
    if (this.trail[this.trail.length - 1] !== i) this.trail.push(i);
    this.reveal();

    if (!this.key.taken && x === this.key.x && y === this.key.y) {
      this.key.taken = true;
      this.hasKey = true;
      this.checkpoint = { x, y };
      this.events.push('key');
      this.say('Brass key in hand. Now — the gate.', 3);
    }
    for (const shard of this.shards) {
      if (!shard.taken && x === shard.x && y === shard.y) {
        shard.taken = true;
        this.events.push('shard');
        this.say(`Star-shard gathered (${this.shardsTaken}/${SHARDS_PER_LEVEL}).`, 2.2);
      }
    }
    if (x === this.exit.x && y === this.exit.y && this.hasKey) this.finishLevel();
  }

  wispPosition(w) {
    const a = w.route[Math.floor(w.at)];
    const b = w.route[Math.min(w.route.length - 1, Math.floor(w.at) + 1)];
    const f = w.at - Math.floor(w.at);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  checkWispCatch() {
    if (this.invulnerable > 0 || this.screen !== SCREEN_PLAY) return;
    for (const w of this.wisps) {
      const p = this.wispPosition(w);
      if (Math.hypot(p.x - this.player.px, p.y - this.player.py) < 0.36) {
        this.penalty += WISP_TIME_PENALTY;
        this.flash = 1;
        this.invulnerable = 3.5;
        this.queue = [];
        w.at = w.dir > 0 ? 0 : w.route.length - 1; // the wisp recoils to its patrol's end
        this.reveal();
        this.events.push('caught');
        this.say(`A wisp snuffs your lantern! +${WISP_TIME_PENALTY}s to relight it.`, 3.4);
        return;
      }
    }
  }

  finishLevel() {
    this.totalTime += this.elapsed;
    this.totalMoves += this.moves;
    this.totalShards += this.shardsTaken;
    this.events.push('win');
    this.screen = this.levelIndex + 1 >= LEVELS.length ? SCREEN_VICTORY : SCREEN_LEVEL_DONE;
  }
}
