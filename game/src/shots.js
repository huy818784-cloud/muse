// Deterministic screenshot scenes behind ?shot=cover|title|deep|win. Each one
// plays the real rules forward — walking the true route to the key and gate —
// so every frame is a genuine moment of the game, identical for a given seed.
import { DIRS } from './config.js';
import { shortestPath } from './maze.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const STEP = 1 / 30;

/** Walk a list of cells through the real movement rules, a beat per step. */
function walkCells(world, cells, secondsPerStep = 0.3, depth = 0) {
  world.invulnerable = Math.max(world.invulnerable, 999); // staging walks the true route; wisps still patrol for the frame
  for (let k = 1; k < cells.length; k++) {
    const dx = cells[k].x - cells[k - 1].x, dy = cells[k].y - cells[k - 1].y;
    const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
    world.queueStep(dir.name);
    const frames = Math.round(secondsPerStep / STEP);
    for (let f = 0; f < frames; f++) world.update(STEP);
    // A wisp may have sent us back; re-plan from wherever we stand.
    if (world.player.x !== cells[k].x || world.player.y !== cells[k].y) {
      const retry = shortestPath(world.maze, world.player.x, world.player.y, cells[k].x, cells[k].y);
      if (retry && depth < 3) walkCells(world, retry, secondsPerStep, depth + 1);
    }
  }
}

function routeTo(world, goal) {
  return shortestPath(world.maze, world.player.x, world.player.y, goal.x, goal.y) || [];
}

/** Detour to the nearest shard, the way a curious player would. */
function visitNearestShard(world) {
  let best = null;
  for (const shard of world.shards) {
    if (shard.taken) continue;
    const route = routeTo(world, shard);
    if (route.length && (!best || route.length < best.length)) best = route;
  }
  if (best && best.length <= 16) walkCells(world, best);
}

export function stageShot(name, world) {
  world.events.length = 0;
  if (name === 'title') {
    world.startLevel(0);
    world.screen = SCREEN_TITLE;
    // Pre-ink a little map behind the title so the maze glows through.
    world.screen = SCREEN_PLAY;
    walkCells(world, routeTo(world, world.key).slice(0, 9));
    world.screen = SCREEN_TITLE;
    world.bannerLeft = 0;
    return;
  }
  if (name === 'deep') {
    world.startLevel(4);
    world.screen = SCREEN_PLAY;
    visitNearestShard(world);
    walkCells(world, routeTo(world, world.key));
    world.toggleChalk();
    const towardGate = routeTo(world, world.exit);
    walkCells(world, towardGate.slice(0, Math.max(2, Math.floor(towardGate.length * 0.45))));
    world.useFlare();
    for (let f = 0; f < 20; f++) world.update(STEP);
    world.invulnerable = 0;
    world.say('Flare lit — the map drinks the light.', 4);
    return;
  }
  if (name === 'win') {
    world.startLevel(2);
    world.screen = SCREEN_PLAY;
    visitNearestShard(world);
    walkCells(world, routeTo(world, world.key));
    visitNearestShard(world);
    walkCells(world, routeTo(world, world.exit));
    world.bannerLeft = 0;
    return;
  }
  // cover: mid-run on Depth III, key in hand, gate in sight, map well inked.
  world.startLevel(2);
  world.screen = SCREEN_PLAY;
  visitNearestShard(world);
  walkCells(world, routeTo(world, world.key));
  world.toggleChalk();
  const towardGate = routeTo(world, world.exit);
  const stop = Math.max(2, towardGate.length - 3);
  walkCells(world, towardGate.slice(0, stop));
  world.invulnerable = 0;
  world.say('Brass key in hand. Now — the gate.', 4);
}
