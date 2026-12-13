// Canvas rendering: stone corridors in lantern light, ghost walls in the dark,
// the glowing gate, brass key, star-shards, wisps and the lantern-bearer.
import { PALETTE, NORTH, EAST, SOUTH, WEST } from './config.js';
import { indexOf } from './maze.js';
import { cellHash } from './random.js';

/** Geometry of the maze on the stage canvas; also used to map mouse clicks. */
export function mazeGeometry(world, width, height) {
  const pad = 26;
  const cell = Math.floor(Math.min((width - pad * 2) / world.maze.cols, (height - pad * 2) / world.maze.rows));
  return {
    cell,
    ox: Math.round((width - cell * world.maze.cols) / 2),
    oy: Math.round((height - cell * world.maze.rows) / 2),
  };
}

export function cellAtPoint(world, geo, px, py) {
  const x = Math.floor((px - geo.ox) / geo.cell);
  const y = Math.floor((py - geo.oy) / geo.cell);
  if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) return null;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloors(ctx, world, geo, now) {
  const { maze } = world;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const i = indexOf(maze, x, y);
    const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
    const explored = world.explored.has(i);
    const lit = world.lit.has(i);
    const h = cellHash(x, y, world.levelIndex + 3);
    ctx.fillStyle = !explored ? '#0b1220'
      : lit ? (h > 0.5 ? '#24406b' : '#213a61')
      : (h > 0.5 ? PALETTE.explored : '#1b2f4f');
    ctx.fillRect(px, py, geo.cell, geo.cell);
    if (explored && h > 0.82) { // worn flagstone flecks
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(px + geo.cell * 0.18, py + geo.cell * (0.2 + h * 0.4), geo.cell * 0.22, 2);
    }
  }
  // The inked trail of where you have walked.
  ctx.strokeStyle = 'rgba(255,200,87,0.4)';
  ctx.lineWidth = Math.max(2, geo.cell * 0.09);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  world.trail.forEach((i, k) => {
    const cx = geo.ox + (i % maze.cols + 0.5) * geo.cell;
    const cy = geo.oy + (Math.floor(i / maze.cols) + 0.5) * geo.cell;
    if (k === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
  });
  ctx.stroke();
  // Chalk marks.
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 2;
  for (const i of world.chalk) {
    const cx = geo.ox + (i % maze.cols + 0.5) * geo.cell;
    const cy = geo.oy + (Math.floor(i / maze.cols) + 0.5) * geo.cell;
    const r = geo.cell * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
  void now;
}

function drawWalls(ctx, world, geo) {
  const { maze } = world;
  const wall = Math.max(3, geo.cell * 0.16);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
      const i = indexOf(maze, x, y);
      const explored = world.explored.has(i);
      if ((pass === 0) === explored) continue; // ghost walls first, inked walls over
      const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
      const w = maze.walls[i];
      ctx.fillStyle = explored ? PALETTE.wallDark : PALETTE.ghostWall;
      if (w & NORTH) ctx.fillRect(px - wall / 2, py - wall / 2, geo.cell + wall, wall);
      if (w & SOUTH) ctx.fillRect(px - wall / 2, py + geo.cell - wall / 2, geo.cell + wall, wall);
      if (w & WEST) ctx.fillRect(px - wall / 2, py - wall / 2, wall, geo.cell + wall);
      if (w & EAST) ctx.fillRect(px + geo.cell - wall / 2, py - wall / 2, wall, geo.cell + wall);
      if (explored) { // bright cap on the stone
        ctx.fillStyle = PALETTE.wall;
        const cap = Math.max(1.5, wall * 0.38);
        if (w & NORTH) ctx.fillRect(px - wall / 2, py - wall / 2, geo.cell + wall, cap);
        if (w & SOUTH) ctx.fillRect(px - wall / 2, py + geo.cell - wall / 2, geo.cell + wall, cap);
        if (w & WEST) ctx.fillRect(px - wall / 2, py - wall / 2, cap, geo.cell + wall);
        if (w & EAST) ctx.fillRect(px + geo.cell - wall / 2, py - wall / 2, cap, geo.cell + wall);
      }
    }
  }
}

function glow(ctx, cx, cy, r, color, alpha) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

function drawGate(ctx, world, geo, now) {
  const { exit } = world;
  const cx = geo.ox + (exit.x + 0.5) * geo.cell;
  const cy = geo.oy + (exit.y + 0.5) * geo.cell;
  const explored = world.explored.has(indexOf(world.maze, exit.x, exit.y));
  const pulse = 0.75 + Math.sin(now * 3.2) * 0.25;
  glow(ctx, cx, cy, geo.cell * 2.1 * pulse, world.hasKey ? 'rgba(255,107,94,0.55)' : 'rgba(255,107,94,0.3)', explored ? 1 : 0.55);
  const w = geo.cell * 0.62, h = geo.cell * 0.82;
  ctx.save();
  ctx.translate(cx, cy);
  // Stone arch with a swirling doorway.
  ctx.fillStyle = explored ? '#5b2b33' : 'rgba(91,43,51,0.7)';
  roundRect(ctx, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, w * 0.45);
  ctx.fill();
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, world.hasKey ? '#ffd9a0' : '#8a4a52');
  grad.addColorStop(0.55, PALETTE.exit);
  grad.addColorStop(1, '#7c2430');
  ctx.fillStyle = grad;
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.42);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = 0; k < 3; k++) {
    const yy = -h * 0.28 + k * h * 0.28 + Math.sin(now * 4 + k * 2) * 2;
    ctx.moveTo(-w * 0.32, yy);
    ctx.quadraticCurveTo(0, yy - h * 0.12, w * 0.32, yy);
  }
  ctx.stroke();
  if (!world.hasKey) { // padlock until the brass key turns
    ctx.fillStyle = PALETTE.key;
    roundRect(ctx, -w * 0.2, -h * 0.05, w * 0.4, h * 0.3, 3);
    ctx.fill();
    ctx.strokeStyle = PALETTE.key;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -h * 0.05, w * 0.14, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#5b4310';
    ctx.beginPath(); ctx.arc(0, h * 0.09, 3, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  // EXIT label so the way out reads at a glance, even shrunk.
  ctx.font = `700 ${Math.max(10, geo.cell * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exitSoft;
  ctx.fillText('EXIT', cx, cy - geo.cell * 0.62);
}

function drawKey(ctx, world, geo, now) {
  if (world.key.taken) return;
  const { key } = world;
  if (!world.explored.has(indexOf(world.maze, key.x, key.y))) return;
  const cx = geo.ox + (key.x + 0.5) * geo.cell;
  const cy = geo.oy + (key.y + 0.5) * geo.cell + Math.sin(now * 2.6) * 2;
  glow(ctx, cx, cy, geo.cell * 1.15, 'rgba(255,209,102,0.5)', 1);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.6);
  ctx.strokeStyle = PALETTE.key;
  ctx.lineWidth = Math.max(3, geo.cell * 0.11);
  ctx.beginPath(); ctx.arc(-geo.cell * 0.16, 0, geo.cell * 0.17, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(geo.cell * 0.34, 0);
  ctx.moveTo(geo.cell * 0.24, 0); ctx.lineTo(geo.cell * 0.24, geo.cell * 0.16);
  ctx.moveTo(geo.cell * 0.34, 0); ctx.lineTo(geo.cell * 0.34, geo.cell * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawShards(ctx, world, geo, now) {
  for (const shard of world.shards) {
    if (shard.taken) continue;
    if (!world.explored.has(indexOf(world.maze, shard.x, shard.y))) continue;
    const cx = geo.ox + (shard.x + 0.5) * geo.cell;
    const cy = geo.oy + (shard.y + 0.5) * geo.cell + Math.sin(now * 3 + shard.x) * 2;
    glow(ctx, cx, cy, geo.cell * 0.85, 'rgba(139,233,253,0.45)', 1);
    const r = geo.cell * 0.26;
    ctx.fillStyle = PALETTE.shard;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + now * 0.8;
      const rad = k % 2 === 0 ? r : r * 0.42;
      const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.28, 0, 6.29); ctx.fill();
  }
}

function drawWisps(ctx, world, geo, now) {
  for (const w of world.wisps) {
    const p = world.wispPosition(w);
    const i = indexOf(world.maze, Math.round(p.x), Math.round(p.y));
    if (!world.explored.has(i) && !world.lit.has(i)) continue;
    const cx = geo.ox + (p.x + 0.5) * geo.cell;
    const cy = geo.oy + (p.y + 0.5) * geo.cell + Math.sin(now * 5 + w.phase) * 2.5;
    glow(ctx, cx, cy, geo.cell * 1.25, 'rgba(199,146,255,0.5)', 1);
    const r = geo.cell * 0.3;
    ctx.fillStyle = PALETTE.wisp;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r, Math.PI, 0);
    for (let k = 0; k <= 4; k++) {
      const px = cx + r - (k / 4) * r * 2;
      const py = cy + r * (k % 2 === 0 ? 0.95 : 0.55);
      ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#241038';
    ctx.beginPath();
    ctx.arc(cx - r * 0.36, cy - r * 0.25, r * 0.16, 0, 6.29);
    ctx.arc(cx + r * 0.36, cy - r * 0.25, r * 0.16, 0, 6.29);
    ctx.fill();
  }
}

function drawBearer(ctx, world, geo, now) {
  const cx = geo.ox + (world.player.px + 0.5) * geo.cell;
  const cy = geo.oy + (world.player.py + 0.5) * geo.cell;
  const bob = world.anim ? Math.sin(now * 18) * 1.6 : Math.sin(now * 2.4) * 1.2;
  const flicker = 0.92 + Math.sin(now * 11) * 0.05 + Math.sin(now * 23.7) * 0.03;
  const radius = geo.cell * (world.flareLeft > 0 ? 5.2 : 3.1) * flicker;
  glow(ctx, cx, cy, radius, 'rgba(255,200,87,0.34)', 1);
  glow(ctx, cx, cy, geo.cell * 1.5, 'rgba(255,227,163,0.5)', 1);

  ctx.save();
  ctx.translate(cx, cy + bob);
  const s = geo.cell / 34;
  // Cloak
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(0, -13 * s);
  ctx.quadraticCurveTo(11 * s, -4 * s, 9 * s, 13 * s);
  ctx.quadraticCurveTo(0, 16 * s, -9 * s, 13 * s);
  ctx.quadraticCurveTo(-11 * s, -4 * s, 0, -13 * s);
  ctx.fill();
  ctx.fillStyle = '#c7431f';
  ctx.beginPath();
  ctx.moveTo(0, -13 * s);
  ctx.quadraticCurveTo(11 * s, -4 * s, 9 * s, 13 * s);
  ctx.quadraticCurveTo(3 * s, 15 * s, 0, 14 * s);
  ctx.closePath(); ctx.fill();
  // Hood and face
  ctx.fillStyle = '#8a2f16';
  ctx.beginPath(); ctx.arc(0, -9 * s, 7.5 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(0, -8 * s, 5 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#26314a';
  const look = { north: [0, -1.4], south: [0, 1.4], east: [1.6, 0], west: [-1.6, 0] }[world.player.facing];
  ctx.beginPath();
  ctx.arc((-2 + look[0]) * s, (-8.5 + look[1]) * s, 1.1 * s, 0, 6.29);
  ctx.arc((2 + look[0]) * s, (-8.5 + look[1]) * s, 1.1 * s, 0, 6.29);
  ctx.fill();
  // The lantern, held out front
  const lx = 11 * s, ly = 2 * s;
  ctx.strokeStyle = '#5b4310';
  ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(5 * s, 0); ctx.lineTo(lx, ly - 6 * s); ctx.stroke();
  ctx.fillStyle = '#3a2c10';
  roundRect(ctx, lx - 4.5 * s, ly - 6 * s, 9 * s, 12 * s, 2 * s);
  ctx.fill();
  ctx.fillStyle = PALETTE.lanternSoft;
  roundRect(ctx, lx - 3 * s, ly - 4 * s, 6 * s, 8 * s, 2 * s);
  ctx.fill();
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath(); ctx.arc(lx, ly, 2.2 * s * flicker, 0, 6.29); ctx.fill();
  ctx.restore();

  if (world.invulnerable > 0 && Math.floor(now * 8) % 2 === 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, geo.cell * 0.55, 0, 6.29); ctx.stroke();
  }
}

/** Paint the whole stage for one frame. */
export function drawStage(ctx, world, width, height, now) {
  const geo = mazeGeometry(world, width, height);
  const bg = ctx.createRadialGradient(width / 2, height / 2, 60, width / 2, height / 2, width * 0.72);
  bg.addColorStop(0, '#12203a');
  bg.addColorStop(1, PALETTE.ink);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Stone frame around the labyrinth.
  ctx.fillStyle = '#0d1830';
  roundRect(ctx, geo.ox - 16, geo.oy - 16, geo.cell * world.maze.cols + 32, geo.cell * world.maze.rows + 32, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(62,198,184,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawFloors(ctx, world, geo, now);
  drawGate(ctx, world, geo, now);
  drawKey(ctx, world, geo, now);
  drawShards(ctx, world, geo, now);
  drawWalls(ctx, world, geo);
  drawWisps(ctx, world, geo, now);
  drawBearer(ctx, world, geo, now);

  // Darkness gathers away from the lantern.
  const cx = geo.ox + (world.player.px + 0.5) * geo.cell;
  const cy = geo.oy + (world.player.py + 0.5) * geo.cell;
  const dark = ctx.createRadialGradient(cx, cy, geo.cell * 2.2, cx, cy, geo.cell * 8.5);
  dark.addColorStop(0, 'rgba(4,8,16,0)');
  dark.addColorStop(1, 'rgba(4,8,16,0.55)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, width, height);

  if (world.flash > 0) {
    ctx.fillStyle = `rgba(199,146,255,${world.flash * 0.35})`;
    ctx.fillRect(0, 0, width, height);
  }
  return geo;
}

/** The cartographer's map: only inked corridors, filling as you explore. */
export function drawMinimap(ctx, world, width, height, now) {
  const { maze } = world;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0b1424';
  roundRect(ctx, 0, 0, width, height, 10);
  ctx.fill();
  const pad = 10;
  const cell = Math.min((width - pad * 2) / maze.cols, (height - pad * 2) / maze.rows);
  const ox = (width - cell * maze.cols) / 2, oy = (height - cell * maze.rows) / 2;

  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const i = indexOf(maze, x, y);
    if (!world.explored.has(i)) continue;
    ctx.fillStyle = world.lit.has(i) ? '#2a4a7d' : '#1d3355';
    ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
  }
  ctx.strokeStyle = PALETTE.wall;
  ctx.lineWidth = Math.max(1.2, cell * 0.18);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const i = indexOf(maze, x, y);
    if (!world.explored.has(i)) continue;
    const px = ox + x * cell, py = oy + y * cell, w = maze.walls[i];
    if (w & NORTH) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (w & WEST) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (x === maze.cols - 1 && (w & EAST)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (y === maze.rows - 1 && (w & SOUTH)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  const dot = (cx, cy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, 6.29); ctx.fill();
  };
  // The gate is always charted — the way out is worth finding.
  const pulse = 3 + Math.sin(now * 4) * 1.2;
  dot(world.exit.x, world.exit.y, pulse + 3, 'rgba(255,107,94,0.35)');
  dot(world.exit.x, world.exit.y, 3.4, PALETTE.exit);
  if (!world.key.taken && world.explored.has(indexOf(maze, world.key.x, world.key.y))) {
    dot(world.key.x, world.key.y, 3, PALETTE.key);
  }
  for (const s of world.shards) {
    if (!s.taken && world.explored.has(indexOf(maze, s.x, s.y))) dot(s.x, s.y, 2.4, PALETTE.shard);
  }
  for (const i of world.chalk) dot(i % maze.cols, Math.floor(i / maze.cols), 2, PALETTE.chalk);
  dot(world.player.px, world.player.py, 4.6, 'rgba(255,200,87,0.4)');
  dot(world.player.px, world.player.py, 3.2, PALETTE.lantern);
}
