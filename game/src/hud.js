// The heads-up display around the stage: timer, move counter, key and shard
// tallies, map-inked percentage, compass and the objective line.
import { LEVELS, SHARDS_PER_LEVEL } from './config.js';
import {
  formatTime, SCREEN_TITLE, SCREEN_PAUSED, SCREEN_LEVEL_DONE, SCREEN_VICTORY,
} from './world.js';

const $ = (id) => document.getElementById(id);
const cache = new Map();

function setText(id, text) {
  if (cache.get(id) === text) return;
  cache.set(id, text);
  const el = $(id);
  if (el) el.textContent = text;
}

function setShown(id, shown) {
  const el = $(id);
  if (el && el.classList.contains('shown') !== shown) el.classList.toggle('shown', shown);
}

const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

export function updateHud(world, muted) {
  setText('hud-level', `${world.spec.name}  ·  ${world.levelIndex + 1} / ${LEVELS.length}`);
  setText('hud-time', formatTime(world.elapsed));
  setText('hud-moves', `${world.moves} moves`);
  setText('hud-par', `par ${world.par}`);
  setText('hud-key', world.hasKey ? '🗝 key held' : '🗝 key lost in the dark');
  setText('hud-shards', `✦ ${world.shardsTaken} / ${SHARDS_PER_LEVEL} shards`);
  setText('hud-map', `map inked ${world.exploredPercent}%`);
  setText('hud-flares', `flares ${'●'.repeat(world.flares)}${'○'.repeat(Math.max(0, world.spec.flares - world.flares))}`);

  const target = world.objective;
  const dx = target.x - world.player.x, dy = target.y - world.player.y;
  const bearing = Math.round(((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360 / 45) % 8;
  setText('hud-compass', `${ARROWS[bearing]} ${world.hasKey ? 'to the EXIT gate' : 'toward the key'}`);

  setText('objective', world.hasKey
    ? 'The gate is open. Reach the EXIT before the wisps dim your light.'
    : 'Find the brass key — the EXIT gate is locked without it.');

  const banner = world.bannerLeft > 0 ? world.banner : '';
  setText('banner', banner);
  setShown('banner', banner.length > 0);

  setShown('overlay-title', world.screen === SCREEN_TITLE);
  setShown('overlay-pause', world.screen === SCREEN_PAUSED);
  setShown('overlay-done', world.screen === SCREEN_LEVEL_DONE);
  setShown('overlay-victory', world.screen === SCREEN_VICTORY);

  if (world.screen === SCREEN_LEVEL_DONE || world.screen === SCREEN_VICTORY) {
    const stars = '★'.repeat(world.rating()) + '☆'.repeat(3 - world.rating());
    setText('done-title', world.screen === SCREEN_VICTORY ? 'The Lantern Deep is mapped!' : `${world.spec.name} — cleared!`);
    setText('done-stats',
      `${stars}   Time ${formatTime(world.elapsed)}   ·   ${world.moves} moves (par ${world.par})   ·   ` +
      `✦ ${world.shardsTaken}/${SHARDS_PER_LEVEL}   ·   map inked ${world.exploredPercent}%` +
      (world.penalty ? `   ·   wisp penalties +${world.penalty}s` : ''));
    setText('victory-stats',
      `All five depths charted in ${formatTime(world.totalTime)} · ${world.totalMoves} moves · ` +
      `✦ ${world.totalShards}/${SHARDS_PER_LEVEL * LEVELS.length} star-shards. The map is yours, cartographer.`);
  }
  setText('btn-mute', muted ? '🔇 Sound off (M)' : '🔊 Sound on (M)');
  setText('btn-pause', world.screen === SCREEN_PAUSED ? '▶ Resume (P)' : '⏸ Pause (P)');
}
