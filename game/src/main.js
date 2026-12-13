// Boot and game loop: canvas setup, fixed-step updates, sound events,
// click-to-walk, pause/restart/confirm flow and ?shot= screenshot scenes.
import { World, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_LEVEL_DONE, SCREEN_VICTORY } from './world.js';
import { drawStage, drawMinimap, cellAtPoint } from './render.js';
import { updateHud } from './hud.js';
import { attachInput, attachButtons } from './input.js';
import { SoundEngine } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
const world = new World(seed);
const sound = new SoundEngine();

const stage = document.getElementById('stage');
const minimap = document.getElementById('minimap');
const ctx = stage.getContext('2d');
const mapCtx = minimap.getContext('2d');
let geometry = null;

const hooks = {
  unlockAudio: () => sound.unlock(),
  toggleMute: () => { sound.muted = !sound.muted; },
  togglePause: () => {
    if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSED;
    else if (world.screen === SCREEN_PAUSED) world.screen = SCREEN_PLAY;
  },
  restart: () => { if (world.screen !== SCREEN_TITLE) world.restartLevel(); },
  confirm: () => {
    sound.unlock();
    sound.play('click');
    if (world.screen === SCREEN_TITLE) world.beginRun();
    else if (world.screen === SCREEN_LEVEL_DONE) world.nextLevel();
    else if (world.screen === SCREEN_VICTORY) {
      world.seed = Math.floor(Math.random() * 1e9) + 1;
      world.beginRun();
    }
  },
};

attachInput(world, hooks);
attachButtons(world, hooks);

// Click (or tap) an inked corridor to walk there along the map.
stage.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (!geometry || world.screen !== SCREEN_PLAY) return;
  const rect = stage.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * stage.width;
  const py = ((e.clientY - rect.top) / rect.height) * stage.height;
  const cell = cellAtPoint(world, geometry, px, py);
  if (cell) world.walkTo(cell.x, cell.y);
});

const shot = params.get('shot');
if (shot) stageShot(shot, world);

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(nowMs) {
  const now = nowMs / 1000;
  let dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  if (shot) dt = 0; // screenshot scenes hold still for a crisp frame
  accumulator += dt;
  while (accumulator >= STEP) {
    world.update(STEP);
    accumulator -= STEP;
  }
  for (const event of world.events.splice(0)) sound.play(event);
  geometry = drawStage(ctx, world, stage.width, stage.height, shot ? 12.34 : now);
  drawMinimap(mapCtx, world, minimap.width, minimap.height, shot ? 12.34 : now);
  updateHud(world, sound.muted);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for automated play-testing; harmless in normal play.
window.__lanternDeep = { world, hooks };
