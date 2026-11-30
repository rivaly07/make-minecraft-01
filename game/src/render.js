// Draws the mine, the player, lamps, cores, cart and the HUD.
import { AIR, BEACON, BEDROCK, DIRT, LAMP, LAMP_RADIUS, MOSS, ORE, PLAYER, RAIL, STONE, TILE, VIEW } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_RESULT, MODE_TITLE } from './game.js';

const glows = new Map();

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return { canvas, ctx, draw(game, mouse, best) { drawFrame(ctx, game, mouse, best); } };
}

function drawFrame(ctx, game, mouse, best) {
  const { world, camera } = game;
  if (game.mode === MODE_TITLE) { drawTitleScene(ctx, game, best); return; }

  drawSky(ctx, game);
  drawCaveBackdrop(ctx, game);
  drawTiles(ctx, game);
  drawDepthShade(ctx, game);
  drawRails(ctx, game);
  for (const lamp of game.lamps) drawLantern(ctx, game, lamp, game.time, game.lamps.indexOf(lamp));
  for (const core of game.cores) if (!core.banked) drawCore(ctx, game, core);
  drawCart(ctx, game);
  drawLightPools(ctx, game);
  drawPlayer(ctx, game, camera);
  drawParticles(ctx, game);
  drawMotes(ctx, game);
  drawVignette(ctx);

  // mouse cursor tile (play only): four quiet corner ticks, never a bright box
  if (game.mode === MODE_PLAY) {
    const mt = screenToTileRender(game, mouse);
    if (mt) {
      const mx = mt.x * TILE - camera.x;
      const my = mt.y * TILE - camera.y;
      ctx.strokeStyle = 'rgba(246,195,68,0.45)';
      ctx.lineWidth = 1.5;
      const s = 6;
      ctx.beginPath();
      ctx.moveTo(mx + 0.5, my + s); ctx.lineTo(mx + 0.5, my + 0.5); ctx.lineTo(mx + s, my + 0.5);
      ctx.moveTo(mx + TILE - s, my + 0.5); ctx.lineTo(mx + TILE - 0.5, my + 0.5); ctx.lineTo(mx + TILE - 0.5, my + s);
      ctx.moveTo(mx + TILE - 0.5, my + TILE - s); ctx.lineTo(mx + TILE - 0.5, my + TILE - 0.5); ctx.lineTo(mx + TILE - s, my + TILE - 0.5);
      ctx.moveTo(mx + s, my + TILE - 0.5); ctx.lineTo(mx + 0.5, my + TILE - 0.5); ctx.lineTo(mx + 0.5, my + TILE - s);
      ctx.stroke();
    }
  }

  // HUD
  drawHud(ctx, game, best);

  // screens
  if (game.mode === MODE_PAUSED) drawPaused(ctx, game);
  if (game.mode === MODE_LOST) drawLost(ctx, game);
  if (game.mode === MODE_RESULT) drawResult(ctx, game, best);
}

function horizonY(game) { return game.world.surface * TILE - game.camera.y; }

function drawSky(ctx, game) {
  const { camera } = game;
  const horizon = horizonY(game);
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
  sky.addColorStop(0, '#3d5f7d');
  sky.addColorStop(0.5, '#243c52');
  sky.addColorStop(1, '#122130');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // cold haze just over the horizon, warm where the sun would be
  const haze = ctx.createRadialGradient(VIEW.width * 0.62, horizon + 8, 10, VIEW.width * 0.62, horizon + 8, 520);
  haze.addColorStop(0, 'rgba(222,158,88,0.20)');
  haze.addColorStop(0.45, 'rgba(196,136,80,0.07)');
  haze.addColorStop(1, 'rgba(160,110,60,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // distant dust and far stars, faint parallax
  for (let i = 0; i < 46; i += 1) {
    const h = tileHash(i * 3 + 1, 11);
    const x = mod(h * VIEW.width - camera.x * 0.04, VIEW.width);
    const y = (h * 0.9 + tileHash(i, 5) * 0.1) * Math.max(80, horizon - 40);
    const tw = 0.35 + 0.35 * Math.sin(game.time * 1.4 + i * 1.7);
    ctx.fillStyle = `rgba(206,224,240,${0.10 + h * 0.18 * tw})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  drawRidge(ctx, game, 0.08, horizon - 116, '#1c2f41', 74, 0.028);
  drawRidge(ctx, game, 0.16, horizon - 44, '#101e2b', 46, 0.05);
  drawHeadframe(ctx, game, horizon);
}

function drawRidge(ctx, game, parallax, baseY, color, amp, freq) {
  const off = game.camera.x * parallax;
  ctx.beginPath();
  ctx.moveTo(-8, VIEW.height);
  for (let x = -8; x <= VIEW.width + 8; x += 16) {
    const y = baseY + Math.sin((x + off) * freq) * amp + Math.sin((x + off) * freq * 2.7) * amp * 0.28;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.width + 8, VIEW.height);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawHeadframe(ctx, game, horizon) {
  const x = mod(320 - game.camera.x * 0.12, VIEW.width + 480) - 120;
  const base = horizon + 6;
  const top = base - 128;
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#0b1620';
  ctx.fillStyle = '#0b1620';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 44, base);
  ctx.lineTo(x - 12, top);
  ctx.moveTo(x + 44, base);
  ctx.lineTo(x + 12, top);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  for (let i = 1; i < 5; i += 1) {
    const t = i / 5;
    const lx = x - 44 + (32) * t;
    const rx = x + 44 - (32) * t;
    const y = base - 128 * t;
    ctx.beginPath();
    ctx.moveTo(lx, y);
    ctx.lineTo(rx, y);
    ctx.stroke();
    if (i < 4) {
      ctx.beginPath();
      ctx.moveTo(lx, y);
      ctx.lineTo(rx, y - 128 / 5);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, top - 6, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, top + 11);
  ctx.lineTo(x, base - 18);
  ctx.stroke();
  ctx.fillStyle = '#d9a24a';
  ctx.fillRect(x - 20, top - 6, 4, 4);
  ctx.restore();
}

function drawCaveBackdrop(ctx, game) {
  const { world, camera } = game;
  const startTx = Math.max(0, Math.floor(camera.x / TILE) - 1);
  const endTx = Math.min(world.width - 1, startTx + Math.ceil(VIEW.width / TILE) + 2);
  const topAt = (tx) => {
    let ty = 0;
    while (ty < world.height && world.get(tx, ty) === AIR) ty += 1;
    return ty;
  };

  let topPx = VIEW.height;
  const pts = [];
  for (let tx = startTx; tx <= endTx; tx += 1) {
    const sy = topAt(tx) * TILE - camera.y;
    pts.push([tx * TILE - camera.x, sy]);
    if (sy < topPx) topPx = sy;
  }
  if (pts.length === 0) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-TILE, VIEW.height);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(VIEW.width + TILE, VIEW.height);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, topPx, 0, VIEW.height);
  grad.addColorStop(0, '#2a3541');
  grad.addColorStop(0.22, '#16202b');
  grad.addColorStop(0.6, '#0a1119');
  grad.addColorStop(1, '#04070b');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  // strata bands
  for (let i = 0; i < 9; i += 1) {
    const y = topPx + 26 + i * 64 + mod(camera.y * 0.12, 64);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120,150,170,0.035)' : 'rgba(8,12,18,0.16)';
    ctx.fillRect(0, y, VIEW.width, 14 + (i % 3) * 9);
  }

  // old gallery timbers, pushed back with the camera
  for (let x = mod(-180 - camera.x * 0.35, 300) - 300; x < VIEW.width + 120; x += 300) {
    ctx.fillStyle = 'rgba(74,58,40,0.20)';
    ctx.fillRect(x, topPx + 30, 7, VIEW.height - topPx);
    ctx.fillRect(x + 96, topPx + 30, 7, VIEW.height - topPx);
    ctx.strokeStyle = 'rgba(74,58,40,0.16)';
    ctx.lineWidth = 5;
    for (let y = topPx + 46; y < VIEW.height; y += 150) {
      ctx.beginPath();
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 100, y + 44);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 44);
      ctx.lineTo(x + 100, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTiles(ctx, game) {
  const { world, camera } = game;
  const startTx = Math.max(0, Math.floor(camera.x / TILE));
  const startTy = Math.max(0, Math.floor(camera.y / TILE));
  const endTx = Math.min(world.width - 1, startTx + Math.ceil(VIEW.width / TILE) + 1);
  const endTy = Math.min(world.height - 1, startTy + Math.ceil(VIEW.height / TILE) + 1);
  for (let ty = startTy; ty <= endTy; ty += 1) {
    for (let tx = startTx; tx <= endTx; tx += 1) {
      const t = world.get(tx, ty);
      if (t === AIR) continue;
      const sx = tx * TILE - camera.x;
      const sy = ty * TILE - camera.y;
      if (t === LAMP) continue; // the lantern sprite stands in for the tile
      if (t === BEACON) { drawBeacon(ctx, game, tx, ty, sx, sy); continue; }
      if (t === RAIL) { drawRailTile(ctx, tx, ty, sx, sy); continue; }
      if (t === ORE) drawOreTile(ctx, game, tx, ty, sx, sy);
      else if (t === MOSS) drawMossTile(ctx, game, tx, ty, sx, sy);
      else drawStoneTile(ctx, game, tx, ty, sx, sy, t);
      const warm = warmAt(game, tx + 0.5, ty + 0.5);
      if (warm > 0.02) {
        ctx.fillStyle = `rgba(255,170,86,${(warm * warm * 0.36).toFixed(3)})`;
        ctx.fillRect(sx, sy, TILE, TILE);
      }
    }
  }
}

// How strongly a lamp, the wick or the player warms this world position (0..1).
function warmAt(game, wx, wy) {
  let best = 0;
  for (const lamp of game.lamps) {
    if (!lamp.lit) continue;
    const d = Math.hypot(lamp.x - wx, lamp.y - wy);
    best = Math.max(best, Math.max(0, 1 - d / LAMP_RADIUS));
  }
  const p = game.player;
  const pd = Math.hypot(p.x + 0.35 - wx, p.y + 0.8 - wy);
  best = Math.max(best, Math.max(0, 1 - pd / 2.6) * 0.85);
  return best;
}

const STONE_VARIANTS = [[96, 103, 114], [104, 111, 122], [89, 96, 107], [111, 118, 129], [99, 106, 117]];
const DIRT_VARIANTS = [[124, 83, 53], [140, 94, 59], [113, 74, 46], [132, 88, 55]];
const BEDROCK_VARIANTS = [[30, 34, 40], [24, 28, 34], [36, 40, 47]];
const STONE_DARK = [72, 79, 90];
const GOLD = [212, 160, 38];
const GOLD_LIGHT = [255, 226, 120];

function paletteFor(t) {
  if (t === DIRT) return DIRT_VARIANTS;
  if (t === BEDROCK) return BEDROCK_VARIANTS;
  return STONE_VARIANTS;
}

// Everything under the surface loses light with depth: the sky glow stops at the crust and the
// stone sinks toward blue-black. Lamps paint their own warm pools back on top of this shade.
function drawDepthShade(ctx, game) {
  const horizon = horizonY(game);
  const top = horizon - 70;
  const grad = ctx.createLinearGradient(0, top, 0, horizon + 390);
  grad.addColorStop(0, 'rgba(7,13,20,0)');
  grad.addColorStop(0.22, 'rgba(7,13,20,0.20)');
  grad.addColorStop(0.58, 'rgba(4,9,15,0.50)');
  grad.addColorStop(1, 'rgba(2,5,10,0.76)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, VIEW.width, VIEW.height - top);
  // cool haze sitting in the dark, so the deep stone reads as depth and not as flat grey
  const haze = ctx.createLinearGradient(0, horizon + 120, 0, VIEW.height);
  haze.addColorStop(0, 'rgba(34,54,70,0)');
  haze.addColorStop(1, 'rgba(30,48,64,0.14)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon + 120, VIEW.width, VIEW.height);
}

function drawStoneTile(ctx, game, tx, ty, sx, sy, t) {
  const h = tileHash(tx, ty);
  const pal = paletteFor(t);
  const base = pal[Math.floor(h * pal.length) % pal.length];
  const depth = Math.max(0, ty - game.world.surface);
  const k = (0.9 + h * 0.16) * (1 - Math.min(0.34, depth * 0.026));
  ctx.fillStyle = rgb(base, k);
  ctx.fillRect(sx, sy, TILE, TILE);

  if (t === DIRT) {
    // clods and a root streak, placed by hash so no two tiles repeat
    for (let i = 0; i < 5; i += 1) {
      const ch = tileHash(tx * 3 + i * 11, ty * 7 + i * 5);
      const px = Math.floor(sx + 2 + ch * (TILE - 6));
      const py = Math.floor(sy + 3 + tileHash(tx - i * 4, ty + i * 13) * (TILE - 7));
      ctx.fillStyle = i % 2 === 0 ? `rgba(58,35,20,${0.16 + ch * 0.12})` : `rgba(176,126,86,${0.10 + ch * 0.12})`;
      ctx.fillRect(px, py, 2 + Math.floor(ch * 3), 1 + Math.floor(ch * 2));
    }
    const rx = Math.floor(sx + 4 + tileHash(tx + 17, ty + 3) * (TILE - 9));
    ctx.fillStyle = `rgba(48,28,15,${0.16 + h * 0.12})`;
    ctx.fillRect(rx, sy + 6, 1, 4 + Math.floor(tileHash(tx, ty + 9) * 9));
  } else if (t === BEDROCK) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.moveTo(sx, sy + 8 + h * 8);
    ctx.lineTo(sx + 7, sy + 5);
    ctx.lineTo(sx + 13, sy + 12);
    ctx.lineTo(sx + TILE, sy + 7);
    ctx.lineTo(sx + TILE, sy + TILE);
    ctx.lineTo(sx, sy + TILE);
    ctx.closePath();
    ctx.fill();
  } else {
    // grain and the occasional crack
    ctx.fillStyle = `rgba(20,24,30,${0.08 + h * 0.12})`;
    for (let i = 0; i < 3; i += 1) {
      const px = Math.floor(sx + 3 + tileHash(tx + i * 7, ty + i * 3) * (TILE - 6));
      const py = Math.floor(sy + 3 + tileHash(tx + i * 2, ty + i * 11) * (TILE - 6));
      ctx.fillRect(px, py, 1 + Math.floor(h * 3), 1);
    }
    ctx.fillStyle = 'rgba(230,240,250,0.045)';
    ctx.fillRect(sx + 4, sy + 5 + Math.floor(h * 9), 5, 1);
    if (h > 0.82) {
      ctx.strokeStyle = 'rgba(26,30,36,0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 4 + h * 4, sy + 2);
      ctx.lineTo(sx + 9 + h * 5, sy + 11);
      ctx.lineTo(sx + 7 + h * 4, sy + 19);
      ctx.stroke();
    }
  }
  drawBevel(ctx, game, tx, ty, sx, sy);
  drawCrumble(ctx, game, tx, ty, sx, sy);
}

function drawOreTile(ctx, game, tx, ty, sx, sy) {
  drawStoneTile(ctx, game, tx, ty, sx, sy, STONE);
  const h = tileHash(tx + 40, ty + 13);
  const spots = [[6 + h * 3, 7], [15, 11 + h * 2], [8, 17], [17, 18]];
  for (let i = 0; i < spots.length; i += 1) {
    const [ox, oy] = spots[i];
    ctx.fillStyle = `rgb(${GOLD[0] - 20},${GOLD[1] - 18},${GOLD[2] - 8})`;
    ctx.fillRect(sx + ox, sy + oy, 4, 4);
    ctx.fillStyle = `rgb(${GOLD[0]},${GOLD[1]},${GOLD[2]})`;
    ctx.fillRect(sx + ox + 1, sy + oy + 1, 2, 2);
    if (i === 0) {
      ctx.fillStyle = `rgb(${GOLD_LIGHT[0]},${GOLD_LIGHT[1]},${GOLD_LIGHT[2]})`;
      ctx.fillRect(sx + ox + 1, sy + oy + 1, 1, 1);
      const glow = ctx.createRadialGradient(sx + ox + 2, sy + oy + 2, 0, sx + ox + 2, sy + oy + 2, 26);
      glow.addColorStop(0, 'rgba(255,200,70,0.18)');
      glow.addColorStop(1, 'rgba(255,200,70,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx + ox - 24, sy + oy - 24, 52, 52);
    }
  }
  // a slow highlight sweep across the vein, staggered per tile
  const sweep = mod(game.time * 0.55 + h * 1.7, 1);
  if (sweep < 0.34) {
    const gx = sx + sweep / 0.34 * TILE;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, TILE, TILE);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,240,170,0.28)';
    ctx.fillRect(gx, sy, 2, TILE);
    ctx.fillStyle = 'rgba(255,252,225,0.9)';
    ctx.fillRect(gx, sy + 5, 1, 4);
    ctx.fillRect(gx, sy + 16, 1, 2);
    ctx.restore();
  }
}

function drawMossTile(ctx, game, tx, ty, sx, sy) {
  drawStoneTile(ctx, game, tx, ty, sx, sy, STONE);
  const h = tileHash(tx + 7, ty + 91);
  ctx.fillStyle = 'rgba(28,96,58,0.55)';
  ctx.fillRect(sx, sy + TILE - 7, TILE, 7);
  for (let i = 0; i < 6; i += 1) {
    const ox = Math.floor(tileHash(tx + i * 13, ty + i * 3) * (TILE - 4));
    const oy = Math.floor(3 + tileHash(tx + i, ty + i * 17) * (TILE - 10));
    ctx.fillStyle = i % 3 === 0 ? '#54ef9c' : i % 3 === 1 ? '#35c47a' : '#238b58';
    ctx.fillRect(sx + ox, sy + oy, 2 + (i % 2), 2);
  }
  ctx.fillStyle = `rgba(120,255,180,${0.1 + h * 0.08})`;
  ctx.fillRect(sx + 2, sy + TILE - 4, TILE - 4, 1);
}

function drawRailTile(ctx, tx, ty, sx, sy) {
  ctx.fillStyle = '#5a3f27';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(sx + 2 + i * 8, sy + TILE - 8, 5, 3);
  ctx.fillStyle = '#8d99a6';
  ctx.fillRect(sx, sy + TILE - 12, TILE, 2);
  ctx.fillStyle = '#c6d0da';
  ctx.fillRect(sx, sy + TILE - 12, TILE, 1);
  ctx.fillStyle = '#4d5865';
  ctx.fillRect(sx, sy + TILE - 10, TILE, 1);
}

function drawBeacon(ctx, game, tx, ty, sx, sy) {
  const t = game.time;
  const cx = sx + TILE / 2;
  const cy = sy + TILE / 2;
  ctx.fillStyle = '#161c25';
  ctx.fillRect(sx, sy + TILE - 4, TILE, 4);
  ctx.fillStyle = '#2a2f3b';
  ctx.fillRect(sx + 1, sy + 2, TILE - 2, TILE - 6);
  ctx.fillStyle = '#3a4150';
  ctx.fillRect(sx + 1, sy + 2, TILE - 2, 1);
  ctx.fillStyle = '#1b2029';
  ctx.fillRect(sx + 3, sy + 4, 2, TILE - 10);
  ctx.fillRect(sx + TILE - 5, sy + 4, 2, TILE - 10);

  const pulse = 0.62 + 0.38 * Math.sin(t * 2.4 + tx * 0.9);
  const gem = ctx.createRadialGradient(cx, cy, 0, cx, cy, 12);
  gem.addColorStop(0, `rgba(255,214,255,${0.85 * pulse + 0.15})`);
  gem.addColorStop(0.4, `rgba(214,120,255,${0.8 * pulse})`);
  gem.addColorStop(1, 'rgba(110,40,190,0)');
  ctx.fillStyle = gem;
  ctx.fillRect(cx - 13, cy - 13, 26, 26);
  ctx.fillStyle = `rgba(180,100,255,${0.55 + pulse * 0.3})`;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx + 6, cy);
  ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx - 6, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255,235,255,${0.7 + pulse * 0.3})`;
  ctx.fillRect(cx - 2, cy - 3, 4, 6);
  ctx.fillRect(cx - 3, cy - 2, 6, 4);

  if (tx === Math.floor(game.world.width / 2)) {
    // central spire climbs out of the tile
    ctx.fillStyle = `rgba(196,110,255,${0.55 + pulse * 0.35})`;
    ctx.beginPath();
    ctx.moveTo(cx - 5, sy + 4);
    ctx.lineTo(cx, sy - 14 - pulse * 3);
    ctx.lineTo(cx + 5, sy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,255,0.85)';
    ctx.fillRect(cx - 1, sy - 8 - pulse * 3, 2, 8);
  }
  for (let i = 0; i < 2; i += 1) {
    const rise = mod(t * 14 + i * 20 + tx * 7, 40);
    const px = cx + Math.sin(t * 1.3 + i * 3 + tx) * 8;
    ctx.fillStyle = `rgba(210,150,255,${Math.max(0, 0.6 - rise / 40 * 0.6)})`;
    ctx.fillRect(px, cy - rise, 2, 2);
  }
}

function drawBevel(ctx, game, tx, ty, sx, sy) {
  const { world } = game;
  if (world.get(tx, ty - 1) === AIR) {
    ctx.fillStyle = 'rgba(225,240,255,0.13)';
    ctx.fillRect(sx, sy, TILE, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(sx, sy + 2, TILE, 1);
  }
  if (world.get(tx, ty + 1) === AIR) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(sx, sy + TILE - 2, TILE, 2);
  }
  if (world.get(tx - 1, ty) === AIR) {
    ctx.fillStyle = 'rgba(220,235,250,0.05)';
    ctx.fillRect(sx, sy, 1, TILE);
  }
  if (world.get(tx + 1, ty) === AIR) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(sx + TILE - 1, sy, 1, TILE);
  }
  // a quiet seam instead of a hard grid
  ctx.fillStyle = 'rgba(0,0,0,0.065)';
  ctx.fillRect(sx + TILE - 1, sy, 1, TILE);
  ctx.fillRect(sx, sy + TILE - 1, TILE, 1);
}

function drawCrumble(ctx, game, tx, ty, sx, sy) {
  const timers = game.world.crumbleTimer;
  if (!timers || !timers.has(`${tx},${ty}`)) return;
  const h = tileHash(tx + 3, ty + 8);
  ctx.strokeStyle = 'rgba(8,10,14,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(sx + 3 + h * 5, sy + 1);
  ctx.lineTo(sx + 8 + h * 4, sy + 8);
  ctx.lineTo(sx + 5 + h * 3, sy + 14);
  ctx.lineTo(sx + 10 + h * 6, sy + TILE - 2);
  ctx.moveTo(sx + 8 + h * 4, sy + 8);
  ctx.lineTo(sx + 15, sy + 6);
  ctx.stroke();
  ctx.fillStyle = 'rgba(180,170,150,0.35)';
  ctx.fillRect(sx + 4 + h * 6, sy + 12, 2, 1);
  ctx.fillRect(sx + 13, sy + 3 + h * 8, 1, 1);
}

function drawRails(ctx, game) {
  for (const r of game.rails) {
    const sx = r.x * TILE - cameraX(game) + TILE / 2;
    const sy = r.y * TILE - game.camera.y + TILE / 2;
    ctx.strokeStyle = '#b0b0b0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy);
    ctx.lineTo(sx + 6, sy);
    ctx.stroke();
  }
}

function cameraX(game) { return game.camera.x; }

function drawLantern(ctx, game, lamp, time, index) {
  const cx = lamp.x * TILE - game.camera.x;
  const cy = lamp.y * TILE - game.camera.y;
  // A lamp outside its chain, or one guttering near empty, is drawn dim rather than unlit.
  const lampGlow = lamp.lit ? (lamp.glow ?? 1) : 0.12;
  const flick = (0.72 + 0.2 * Math.sin(time * 8.5 + index * 2.1) + 0.08 * Math.sin(time * 21 + index)) * lampGlow;
  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx, cy - 8);
  ctx.stroke();
  ctx.fillStyle = '#2b2117';
  ctx.fillRect(cx - 8, cy - 9, 16, 2);
  ctx.fillStyle = '#4a3826';
  ctx.fillRect(cx - 7, cy - 8, 14, 3);
  ctx.fillStyle = '#1b140e';
  ctx.fillRect(cx - 8, cy - 5, 16, 2);
  const glass = ctx.createLinearGradient(0, cy - 3, 0, cy + 7);
  glass.addColorStop(0, `rgba(255,214,110,${0.85 * flick})`);
  glass.addColorStop(0.5, `rgba(255,166,60,${0.75 * flick})`);
  glass.addColorStop(1, 'rgba(140,74,20,0.85)');
  ctx.fillStyle = glass;
  ctx.fillRect(cx - 6, cy - 3, 12, 10);
  ctx.fillStyle = '#2b2117';
  ctx.fillRect(cx - 6, cy - 3, 2, 10);
  ctx.fillRect(cx + 4, cy - 3, 2, 10);
  // flame
  const fh = 5 + Math.sin(time * 13 + index) * 1.3;
  ctx.fillStyle = `rgba(255,244,190,${0.85 * flick})`;
  ctx.beginPath();
  ctx.moveTo(cx - 2, cy + 5);
  ctx.quadraticCurveTo(cx, cy + 5 - fh, cx + 2, cy + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255,170,60,${0.7 * flick})`;
  ctx.fillRect(cx - 1, cy + 3, 2, 2);
  ctx.fillStyle = '#2b2117';
  ctx.fillRect(cx - 7, cy + 7, 14, 3);
  ctx.fillStyle = '#3d2d1d';
  ctx.fillRect(cx - 5, cy + 10, 10, 2);
}

function drawCore(ctx, game, core) {
  const cx = (core.carried ? game.player.x + 0.35 : core.x + 0.5) * TILE - game.camera.x;
  const cy = (core.carried ? game.player.y + 0.3 : core.y + 0.5) * TILE - game.camera.y;
  const t = game.time;
  const pulse = 0.7 + 0.3 * Math.sin(t * 3.2 + core.id);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 255, 96, 50, cx, cy, 96 * pulse, 0.5);
  glow(ctx, 255, 200, 110, cx, cy, 30, 0.6);
  ctx.restore();
  // small dark plinth tile, anchoring the core in the world
  ctx.fillStyle = '#1a120d';
  ctx.fillRect(cx - 7, cy + 4, 14, 4);
  ctx.fillStyle = '#0f0a06';
  ctx.fillRect(cx - 7, cy + 8, 14, 2);
  // blocky faceted ember core: stacked rects, hard-edged shades
  ctx.fillStyle = '#5a1a0a';
  ctx.fillRect(cx - 5, cy - 2, 10, 6);
  ctx.fillStyle = '#b22a1b';
  ctx.fillRect(cx - 4, cy - 4, 8, 4);
  ctx.fillStyle = '#ff9a3c';
  ctx.fillRect(cx - 3, cy - 6, 6, 3);
  ctx.fillStyle = '#ffe0a0';
  ctx.fillRect(cx - 2, cy - 8, 4, 2);
  // 1px flicker
  const flick = Math.sin(t * 17 + core.id * 3) > 0;
  if (flick) {
    ctx.fillStyle = '#fff8d6';
    ctx.fillRect(cx - 6, cy - 7, 1, 1);
    ctx.fillRect(cx + 4, cy - 3, 1, 1);
  }
}

function drawCart(ctx, game) {
  if (!game.cart) return;
  const cx = game.cart.x * TILE - game.camera.x;
  const cy = game.cart.y * TILE - game.camera.y;
  ctx.fillStyle = '#6b4a2b';
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy - 10);
  ctx.lineTo(cx + 11, cy - 10);
  ctx.lineTo(cx + 8, cy + 3);
  ctx.lineTo(cx - 8, cy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(cx - 10, cy - 9, 20, 2);
  ctx.fillStyle = '#3a3f47';
  ctx.beginPath();
  ctx.arc(cx - 6, cy + 5, 3, 0, Math.PI * 2);
  ctx.arc(cx + 6, cy + 5, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawLightPools(ctx, game) {
  const { camera } = game;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lamp of game.lamps) {
    if (!lamp.lit || lamp.fuel <= 0) continue;
    const cx = lamp.x * TILE - camera.x;
    const cy = lamp.y * TILE - camera.y;
    const lampGlow = lamp.glow ?? 1;
    const flick = (0.9 + 0.1 * Math.sin(game.time * 9 + lamp.x)) * lampGlow;
    glow(ctx, 255, 176, 84, cx, cy, LAMP_RADIUS * TILE * 1.35 * flick, 0.52);
    glow(ctx, 255, 214, 140, cx, cy, 64, 0.42 * lampGlow);
    // light pooling on the floor below the lantern
    ctx.save();
    ctx.translate(cx, cy + 30);
    ctx.scale(1, 0.34);
    glow(ctx, 255, 168, 78, 0, 0, LAMP_RADIUS * TILE * 1.25, 0.34 * lampGlow);
    ctx.restore();
  }
  const p = game.player;
  const px = (p.x + PLAYER.width / 2) * TILE - camera.x;
  const py = (p.y + 0.6) * TILE - camera.y;
  glow(ctx, 255, 172, 88, px, py - 14, 132, 0.32);
  glow(ctx, 255, 220, 150, px, py - 30, 46, 0.3);
  ctx.save();
  ctx.translate(px, (p.y + PLAYER.height) * TILE - camera.y + 4);
  ctx.scale(1, 0.3);
  glow(ctx, 255, 164, 76, 0, 0, 170, 0.26);
  ctx.restore();

  // beacon beam and aura
  const bx = Math.floor(game.world.width / 2) * TILE - camera.x + TILE / 2;
  const by = (game.world.surface - 1) * TILE - camera.y;
  const pulse = 0.7 + 0.3 * Math.sin(game.time * 2.2);
  glow(ctx, 186, 108, 255, bx, by, 120 * pulse, 0.28);
  const beam = ctx.createLinearGradient(0, by - 260, 0, by);
  beam.addColorStop(0, 'rgba(170,110,255,0)');
  beam.addColorStop(0.65, `rgba(180,120,255,${0.10 * pulse})`);
  beam.addColorStop(1, `rgba(210,160,255,${0.22 * pulse})`);
  ctx.fillStyle = beam;
  ctx.fillRect(bx - 18, by - 260, 36, 260);

  for (const core of game.cores) {
    if (core.banked) continue;
    const cx = (core.carried ? p.x + 0.35 : core.x + 0.5) * TILE - camera.x;
    const cy = (core.carried ? p.y + 0.3 : core.y + 0.5) * TILE - camera.y;
    glow(ctx, 255, 110, 60, cx, cy, 70, 0.3);
  }

  // glowmoss answers the same light that lets it grow
  const startTx = Math.max(0, Math.floor(camera.x / TILE));
  const startTy = Math.max(0, Math.floor(camera.y / TILE));
  const endTx = Math.min(game.world.width - 1, startTx + Math.ceil(VIEW.width / TILE) + 1);
  const endTy = Math.min(game.world.height - 1, startTy + Math.ceil(VIEW.height / TILE) + 1);
  for (let ty = startTy; ty <= endTy; ty += 1) {
    for (let tx = startTx; tx <= endTx; tx += 1) {
      if (game.world.get(tx, ty) !== MOSS) continue;
      const warm = warmAt(game, tx + 0.5, ty + 0.5);
      if (warm < 0.12) continue;
      glow(ctx, 80, 255, 160, tx * TILE - camera.x + 12, ty * TILE - camera.y + 12, 42, 0.16 * warm);
    }
  }
  ctx.restore();
}

// A cached radial glow sprite keeps hundreds of light overlaps cheap.
function glow(ctx, r, g, b, x, y, size, alpha) {
  const key = `${r},${g},${b}`;
  let sprite = glows.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = 128;
    sprite.height = 128;
    const sg = sprite.getContext('2d');
    const grad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(0.28, `rgba(${r},${g},${b},0.55)`);
    grad.addColorStop(0.65, `rgba(${r},${g},${b},0.14)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 128, 128);
    glows.set(key, sprite);
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
    ctx.fillStyle = p.color || '#c9a227';
    const s = p.size || 2;
    ctx.fillRect(p.x - game.camera.x, p.y - game.camera.y, s, s);
  }
  ctx.globalAlpha = 1;
}

function drawMotes(ctx, game) {
  const t = game.time;
  const horizon = horizonY(game);
  for (let i = 0; i < 64; i += 1) {
    const h = tileHash(i * 17 + 5, 3);
    const speed = 3 + h * 7;
    const x = mod(h * VIEW.width + Math.sin(t * 0.3 + i) * 18 - game.camera.x * 0.12, VIEW.width);
    const baseY = h * VIEW.height;
          const y = mod(baseY + t * speed, VIEW.height);
    const belowGround = y > horizon;
    const warm = nearestWarmth(game, x, y);
    const tw = 0.10 + 0.25 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 2.2));
    ctx.fillStyle = `rgba(255,214,150,${(belowGround ? warm * 0.5 : 0.12) + tw * 0.6})`;
    const s = 1 + (h > 0.7 ? 1 : 0);
    ctx.fillRect(x, y, s, s);
  }
  // coarse dust shed by the starving underside of the crust
  for (let i = 0; i < 30; i += 1) {
    const h = tileHash(i * 31 + 9, 21);
    const x = mod(h * VIEW.width + Math.sin(t * 0.5 + i) * 9, VIEW.width);
    const fall = mod(t * (7 + h * 13) + h * 300, 300);
    const y = horizon + 20 + fall;
    if (y > VIEW.height) continue;
    ctx.fillStyle = `rgba(150,140,125,${Math.max(0, 0.22 - fall / 300 * 0.18)})`;
    ctx.fillRect(x, y, 1 + (h > 0.6 ? 1 : 0), 2);
  }
}

function nearestWarmth(game, sx, sy) {
  let best = 0;
  const wx = sx + game.camera.x;
  const wy = sy + game.camera.y;
  for (const lamp of game.lamps) {
    if (!lamp.lit) continue;
    const d = Math.hypot(lamp.x * TILE - wx, lamp.y * TILE - wy);
    best = Math.max(best, Math.max(0, 1 - d / (LAMP_RADIUS * TILE)));
  }
  const px = (game.player.x + PLAYER.width / 2) * TILE;
  const py = (game.player.y + 0.5) * TILE;
  best = Math.max(best, Math.max(0, 1 - Math.hypot(px - wx, py - wy) / 130) * 0.8);
  return best;
}

function drawVignette(ctx) {
  const vig = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.28, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const top = ctx.createLinearGradient(0, 0, 0, 120);
  top.addColorStop(0, 'rgba(2,4,9,0.55)');
  top.addColorStop(1, 'rgba(2,4,9,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, VIEW.width, 120);
}

// The digger, drawn a little wider than the collision box so the silhouette reads at 24 px tiles.
// Everything is laid out in screen pixels around the feet (y = 0) with the helmet at y = -48.
function drawPlayer(ctx, game, camera) {
  const p = game.player;
  const feetX = (p.x + PLAYER.width / 2) * TILE - camera.x;
  const feetY = (p.y + PLAYER.height) * TILE - camera.y;
  const walk = Math.min(1, p.walk || 0);
  const swing = Math.sin((p.stride || 0) * Math.PI) * walk;
  const bob = p.onGround ? Math.sin((p.anim || 0) * 2.1) * 0.7 + Math.abs(swing) * 0.8 : 0;
  const air = Math.min(1, (p.airTime || 0) * 2.2);

  // Shadow on the first floor below the boots.
  let floor = feetY;
  const tx = Math.floor(p.x + PLAYER.width / 2);
  for (let ty = Math.floor(p.y + PLAYER.height); ty < Math.min(game.world.height, Math.floor(p.y + PLAYER.height) + 9); ty += 1) {
    if (game.world.get(tx, ty) !== AIR) { floor = ty * TILE - camera.y + 1; break; }
  }
  const drop = Math.min(60, Math.max(0, floor - feetY));
  const shadowScale = Math.max(0.45, 1 - drop / 90);
  ctx.save();
  ctx.globalAlpha = 0.38 * shadowScale;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(feetX, floor, 11 * shadowScale, 3.4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.22 * shadowScale;
  ctx.beginPath();
  ctx.ellipse(feetX, floor, 16 * shadowScale, 5.2 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Lamp halo behind the body keeps the silhouette readable against dark stone.
  const lampX = feetX + p.facing * 8;
  const lampY = feetY - 42;
  const halo = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 46);
  halo.addColorStop(0, 'rgba(255,196,92,0.28)');
  halo.addColorStop(0.45, 'rgba(255,160,60,0.10)');
  halo.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(lampX - 48, lampY - 48, 96, 96);

  ctx.save();
  ctx.translate(feetX, feetY - bob);
  ctx.scale(p.facing || 1, 1);
  ctx.translate(0, air * 1.5);

  const rect = (x, y, rw, rh, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, rw, rh); };
  const jx = -8, jy = -30, jw = 17, jh = 17;

  // Dark silhouette under the details so the miner reads against bright stone too.
  rect(jx - 2, jy - 2, jw + 4, jh + 7, '#0a1018');
  rect(-10, -44, 16, 16, '#0a1018');
  rect(-9, -15, 9, 15, '#0a1018');
  rect(1, -15, 9, 15, '#0a1018');
  rect(-10, -48, 18, 8, '#0a1018');

  // backpack
  rect(-12, -27, 5, 11, '#3b2a1d');
  rect(-12, -27, 5, 2, '#5c422c');

  // legs
  const backSwing = -swing * 3;
  const frontSwing = swing * 3;
  rect(-7 + backSwing, -14, 6, 11, '#243242');
  rect(-7 + backSwing, -4, 7, 4, '#161d26');
  rect(2 + frontSwing, -14, 6, 11, '#2c3d50');
  rect(2 + frontSwing, -4, 7, 4, '#1b2430');
  rect(3 + frontSwing, -3, 5, 2, '#34404e');
  rect(2 + frontSwing, -13, 5, 2, '#3d5470');
  rect(-7 + backSwing, -3, 5, 1, '#2a3442');

  // torso, belt and strap
  rect(jx, jy, jw, jh, '#2f566e');
  rect(jx + 1, jy + 2, jw - 2, jh - 5, '#3f718e');
  rect(jx + 1, jy + 2, 3, jh - 8, '#4f87a5');
  rect(jx, jy + 12, jw, 3, '#202a35');
  rect(jx + 11, jy + 12, 3, 3, '#c9a227');
  rect(jx + 3, jy - 1, 4, 14, '#6b4a2f');
  rect(jx + 3, jy - 1, 4, 2, '#8a6238');

  // arms: back arm and the pick arm, both swing against the legs
  rect(-11, -28 + backSwing * 0.5, 4, 12, '#27495d');
  rect(-11, -17 + backSwing * 0.5, 4, 3, '#c98f60');
  rect(7, -28 - frontSwing * 0.5, 4, 12, '#3f718e');
  rect(8, -17 - frontSwing * 0.5, 4, 3, '#e8b483');

  // pickaxe resting over the shoulder, clear of the face
  ctx.save();
  ctx.translate(10, -19 - frontSwing * 0.5);
  ctx.rotate(0.62 + swing * 0.12);
  ctx.strokeStyle = '#4a2f18';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.lineTo(3, -19);
  ctx.stroke();
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(2, -18);
  ctx.stroke();
  ctx.fillStyle = '#2c333d';
  ctx.beginPath();
  ctx.moveTo(-5, -22);
  ctx.lineTo(10, -24);
  ctx.lineTo(13, -20);
  ctx.lineTo(10, -18);
  ctx.lineTo(-3, -17);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab6c2';
  ctx.beginPath();
  ctx.moveTo(-4, -21);
  ctx.lineTo(9, -23);
  ctx.lineTo(11, -20);
  ctx.lineTo(-2, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e2e8ee';
  ctx.fillRect(-2, -22, 8, 1);
  ctx.restore();

  // head
  rect(-5, -43, 12, 14, '#d9a273');
  rect(-5, -43, 3, 13, '#c98f60');
  rect(2, -33, 5, 4, '#5a3826');   // beard
  rect(-5, -35, 3, 6, '#5a3826');  // sideburn
  rect(3, -38, 2, 2, '#1a1410');   // eye
  ctx.fillStyle = '#f7e6cf';
  ctx.fillRect(4, -38, 1, 1);
  rect(6, -36, 2, 3, '#c98f60');   // nose
  rect(-4, -29, 10, 2, '#3f2620'); // collar shadow

  // helmet: dome, brim, strap and the burning head lamp
  rect(-7, -48, 14, 2, '#8a6320');
  rect(-6, -47, 13, 2, '#b8862f');
  rect(-7, -45, 15, 4, '#d6a33f');
  rect(-8, -41, 17, 2, '#9a6f24');
  rect(-7, -44, 5, 1, '#f0cf74');
  rect(-1, -45, 9, 2, '#c2902f');
  rect(-2, -40, 2, 5, '#5c4218');
  rect(5, -46, 5, 6, '#4a3512');
  rect(6, -45, 4, 4, '#ffe27a');
  rect(6, -44, 4, 2, '#fff8d6');
  const flick = 0.72 + Math.sin((p.anim || 0) * 23) * 0.1;
  ctx.globalAlpha = flick;
  rect(7, -45, 2, 2, '#ffb347');
  ctx.globalAlpha = 1;

  // lamp light: a short warm cone thrown forward, plus a tight bloom at the glass
  const lx2 = 9, ly2 = -43;
  const cone = ctx.createLinearGradient(lx2, ly2, lx2 + 64, ly2 + 4);
  cone.addColorStop(0, 'rgba(255,206,120,0.22)');
  cone.addColorStop(0.55, 'rgba(255,180,80,0.08)');
  cone.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(lx2, ly2 - 3);
  ctx.lineTo(lx2 + 66, ly2 - 20);
  ctx.lineTo(lx2 + 66, ly2 + 24);
  ctx.lineTo(lx2, ly2 + 3);
  ctx.closePath();
  ctx.fill();
  const bloom = ctx.createRadialGradient(lx2 + 1, ly2, 0, lx2 + 1, ly2, 16);
  bloom.addColorStop(0, 'rgba(255,240,190,0.55)');
  bloom.addColorStop(0.35, 'rgba(255,196,92,0.2)');
  bloom.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(lx2 - 16, ly2 - 16, 34, 32);

  // rim light along the top edges
  rect(-6, -43, 2, 1, '#f0cf74');
  rect(-8, -30, 2, 6, '#5d93b0');
  rect(-5, -14, 2, 6, '#3a5170');
  rect(-7, -41, 15, 1, '#e6bd5c');

  ctx.restore();
}

function screenToTileRender(game, mouse) {
  const { camera } = game;
  const tx = Math.floor((mouse.x + camera.x) / TILE);
  const ty = Math.floor((mouse.y + camera.y) / TILE);
  if (tx < 0 || ty < 0 || tx >= game.world.width || ty >= game.world.height) return null;
  return { x: tx, y: ty };
}

// ---------------------------------------------------------------- title art

function drawTitleScene(ctx, game, best) {
  const t = performance.now() / 1000;
  const cx = VIEW.width / 2;

  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1b2e3d');
  sky.addColorStop(0.46, '#0e1a24');
  sky.addColorStop(1, '#05080c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const moon = ctx.createRadialGradient(cx + 330, 130, 8, cx + 330, 130, 340);
  moon.addColorStop(0, 'rgba(156,198,226,0.13)');
  moon.addColorStop(0.5, 'rgba(120,160,195,0.05)');
  moon.addColorStop(1, 'rgba(80,120,150,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(cx + 20, 0, 660, 500);

  for (let i = 0; i < 40; i += 1) {
    const h = tileHash(i * 5 + 2, 31);
    const x = mod(h * VIEW.width, VIEW.width);
    const y = 30 + tileHash(i, 41) * 330;
    const tw = 0.5 + 0.5 * Math.sin(t * 1.2 + i * 1.9);
    ctx.fillStyle = `rgba(205,225,240,${0.12 + tw * 0.2 * h})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  drawTitleRidge(ctx, 486, '#0d1a25', 46, 0.013);
  drawTitleRidge(ctx, 548, '#081018', 34, 0.021);
  drawTitleHeadframe(ctx, 240, 700, 330, t);

  // ground shelves
  drawTitleGround(ctx, 640, '#070d13', 0.014, 0.4);
  drawTitleGround(ctx, 706, '#04070b', 0.03, 0.1);

  drawTitleAdit(ctx, 1120, 720, t);
  drawTitleMoss(ctx, t);

  // dust
  for (let i = 0; i < 80; i += 1) {
    const h = tileHash(i * 13 + 7, 53);
    const x = mod(h * VIEW.width + Math.sin(t * 0.3 + i) * 22, VIEW.width);
    const y = mod(h * 640 + t * (5 + h * 9), 640);
    const a = 0.10 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.5 + i * 2.3));
    ctx.fillStyle = `rgba(255,220,170,${a})`;
    ctx.fillRect(x, y, 1 + (h > 0.6 ? 1 : 0), 1 + (h > 0.85 ? 1 : 0));
  }

  const vig = ctx.createRadialGradient(cx, 340, 220, cx, 340, 760);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = 'center';

  // overline
  ctx.fillStyle = 'rgba(246,195,68,0.7)';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('A  M I N E R \' S  T A L E', cx, 206);
  ctx.strokeStyle = 'rgba(246,195,68,0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx - 210, 222); ctx.lineTo(cx - 42, 222); ctx.moveTo(cx + 42, 222); ctx.lineTo(cx + 210, 222); ctx.stroke();
  ctx.fillStyle = 'rgba(246,195,68,0.6)';
  ctx.beginPath(); ctx.moveTo(cx, 217); ctx.lineTo(cx + 5, 222); ctx.lineTo(cx, 227); ctx.lineTo(cx - 5, 222); ctx.closePath(); ctx.fill();

  // main title: warm brass, dark edge, faint glow
  ctx.save();
  ctx.letterSpacing = '4px';
  ctx.font = 'bold 96px Georgia, "Times New Roman", serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillText('WICK & STONE', cx + 2, 330);
  const brass = ctx.createLinearGradient(0, 250, 0, 338);
  brass.addColorStop(0, '#ffeab4');
  brass.addColorStop(0.42, '#f6c95f');
  brass.addColorStop(0.62, '#e0a53c');
  brass.addColorStop(1, '#a86f22');
  ctx.shadowColor = 'rgba(246,180,70,0.28)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = brass;
  ctx.fillText('WICK & STONE', cx - 2, 326);
  ctx.restore();

  ctx.fillStyle = '#c3d0db';
  ctx.font = '22px Georgia, "Times New Roman", serif';
  ctx.fillText('A block is solid only while light reaches it.', cx, 388);

  // ornament between tagline and prompt
  ctx.strokeStyle = 'rgba(246,195,68,0.30)';
  ctx.beginPath(); ctx.moveTo(cx - 250, 434); ctx.lineTo(cx - 26, 434); ctx.moveTo(cx + 26, 434); ctx.lineTo(cx + 250, 434); ctx.stroke();
  ctx.fillStyle = 'rgba(246,195,68,0.55)';
  ctx.beginPath(); ctx.moveTo(cx, 428); ctx.lineTo(cx + 6, 434); ctx.lineTo(cx, 440); ctx.lineTo(cx - 6, 434); ctx.closePath(); ctx.fill();

  // the one prompt
  const pulse = 0.6 + 0.4 * Math.sin(t * 2.4);
  const px = cx - 158, py = 574, pw = 316, ph = 58;
  roundRect(ctx, px, py, pw, ph, 8);
  ctx.fillStyle = 'rgba(7,11,16,0.62)';
  ctx.fill();
  ctx.strokeStyle = `rgba(246,195,68,${0.35 + pulse * 0.35})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.letterSpacing = '3px';
  ctx.font = 'bold 21px monospace';
  ctx.fillStyle = `rgba(246,195,68,${0.72 + pulse * 0.28})`;
  ctx.shadowColor = 'rgba(246,180,70,0.6)';
  ctx.shadowBlur = 16 * pulse;
  ctx.fillText('PRESS ENTER', cx, py + 38);
  ctx.restore();

  ctx.textAlign = 'left';
}

function drawTitleRidge(ctx, baseY, color, amp, freq) {
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let x = 0; x <= VIEW.width; x += 16) {
    const y = baseY + Math.sin(x * freq) * amp + Math.sin(x * freq * 3.1 + 1.3) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawTitleGround(ctx, baseY, color, freq, alpha) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let x = 0; x <= VIEW.width; x += 14) {
    const y = baseY + Math.sin(x * freq) * 15 + Math.sin(x * freq * 4.7) * 6;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawTitleHeadframe(ctx, x, base, height, t) {
  const top = base - height;
  ctx.save();
  ctx.strokeStyle = '#060c12';
  ctx.fillStyle = '#060c12';
  ctx.lineWidth = 10;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(x - 104, base);
  ctx.lineTo(x - 30, top);
  ctx.moveTo(x + 104, base);
  ctx.lineTo(x + 30, top);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i <= 7; i += 1) {
    const k = i / 7;
    const y = base - height * k;
    const half = 104 - 74 * k;
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.lineTo(x + half, y);
    ctx.stroke();
    if (i < 7) {
      ctx.beginPath();
      ctx.moveTo(x - half, y);
      ctx.lineTo(x + half - 20, y - height / 7);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, top - 8, 34, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(x, top - 8);
    ctx.lineTo(x + Math.cos(a) * 31, top - 8 + Math.sin(a) * 31);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, top + 26);
  ctx.lineTo(x, base - 152);
  ctx.stroke();
  // hanging kibble
  ctx.fillStyle = '#060c12';
  ctx.fillRect(x - 13, base - 158, 26, 22);
  // a small warm lamp at the top of the frame
  const flick = 0.85 + 0.15 * Math.sin(t * 7.3);
  glow(ctx, 255, 178, 82, x + 34, top + 8, 64, 0.32 * flick);
  ctx.fillStyle = `rgba(255,196,96,${0.9 * flick})`;
  ctx.fillRect(x + 31, top + 5, 6, 7);
  ctx.restore();
}

function drawTitleAdit(ctx, cx, base, t) {
  const mouthW = 190, mouthH = 210;
  const top = base - mouthH;
  // dark mouth
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - mouthW / 2, base);
  ctx.lineTo(cx - mouthW / 2, top + 24);
  ctx.quadraticCurveTo(cx, top - 38, cx + mouthW / 2, top + 24);
  ctx.lineTo(cx + mouthW / 2, base);
  ctx.closePath();
  const cave = ctx.createLinearGradient(0, top, 0, base);
  cave.addColorStop(0, '#020407');
  cave.addColorStop(0.7, '#05080c');
  cave.addColorStop(1, '#0a0f14');
  ctx.fillStyle = cave;
  ctx.fill();
  ctx.clip();
  const warmth = ctx.createRadialGradient(cx + 10, base - 30, 10, cx + 10, base - 30, 200);
  warmth.addColorStop(0, 'rgba(255,176,84,0.20)');
  warmth.addColorStop(1, 'rgba(255,176,84,0)');
  ctx.fillStyle = warmth;
  ctx.fillRect(cx - mouthW / 2, top, mouthW, base - top);
  ctx.restore();

  // timber frame
  ctx.fillStyle = '#241a12';
  ctx.fillRect(cx - mouthW / 2 - 18, top - 2, 18, base - top + 2);
  ctx.fillRect(cx + mouthW / 2, top - 2, 18, base - top + 2);
  ctx.fillRect(cx - mouthW / 2 - 26, top - 22, mouthW + 52, 20);
  ctx.fillStyle = '#3a2b1b';
  ctx.fillRect(cx - mouthW / 2 - 18, top - 2, 3, base - top);
  ctx.fillRect(cx + mouthW / 2 + 15, top - 2, 3, base - top);
  ctx.fillRect(cx - mouthW / 2 - 26, top - 22, mouthW + 52, 3);

  // rails running out of the adit
  ctx.strokeStyle = '#4b3a26';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 54, base); ctx.lineTo(cx - 34, base - 150);
  ctx.moveTo(cx + 54, base); ctx.lineTo(cx + 34, base - 150);
  ctx.stroke();
  ctx.strokeStyle = '#586472';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 54, base); ctx.lineTo(cx - 34, base - 150);
  ctx.moveTo(cx + 54, base); ctx.lineTo(cx + 34, base - 150);
  ctx.stroke();
  for (let i = 0; i < 7; i += 1) {
    const k = i / 7;
    const y = base - 10 - k * 130;
    const half = 30 + k * 12;
    ctx.strokeStyle = '#3b2d1e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - half, y); ctx.lineTo(cx + half, y); ctx.stroke();
  }

  // cart silhouette
  ctx.fillStyle = '#0a1218';
  ctx.beginPath();
  ctx.moveTo(cx - 34, base - 124);
  ctx.lineTo(cx + 34, base - 124);
  ctx.lineTo(cx + 27, base - 96);
  ctx.lineTo(cx - 27, base - 96);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - 17, base - 94, 7, 0, Math.PI * 2);
  ctx.arc(cx + 17, base - 94, 7, 0, Math.PI * 2);
  ctx.fill();

  // lantern on the lintel
  const flick = 0.8 + 0.2 * Math.sin(t * 6.1 + 1.7);
  glow(ctx, 255, 182, 84, cx - mouthW / 2 + 46, top - 40, 118, 0.34 * flick);
  ctx.fillStyle = '#1b120b';
  ctx.fillRect(cx - mouthW / 2 + 39, top - 52, 14, 3);
  ctx.fillStyle = `rgba(255,206,110,${0.9 * flick})`;
  ctx.fillRect(cx - mouthW / 2 + 41, top - 49, 10, 12);
  ctx.fillStyle = '#1b120b';
  ctx.fillRect(cx - mouthW / 2 + 41, top - 37, 10, 3);
}

function drawTitleMoss(ctx, t) {
  const hooks = [
    [430, 664], [500, 690], [612, 700], [690, 676], [820, 696], [900, 664],
    [990, 640], [1250, 620], [70, 690], [370, 706], [1180, 706], [1050, 715],
  ];
  for (let i = 0; i < hooks.length; i += 1) {
    const [x, y] = hooks[i];
    const pulse = 0.55 + 0.45 * Math.sin(t * 1.6 + i * 2.2);
    glow(ctx, 80, 240, 150, x, y, 52, 0.16 * pulse + 0.08);
    for (let j = 0; j < 4; j += 1) {
      const h = tileHash(i * 9 + j, 77);
      ctx.fillStyle = j % 2 === 0 ? `rgba(120,255,180,${0.5 + pulse * 0.4})` : 'rgba(46,180,110,0.7)';
      ctx.fillRect(x - 9 + h * 18, y - 4 + h * 8, 2, 2);
    }
  }
}

// ---------------------------------------------------------------- in-game HUD

function drawHud(ctx, game) {
  const barH = 44;
  const bg = ctx.createLinearGradient(0, 0, 0, barH);
  bg.addColorStop(0, 'rgba(4,8,13,0.90)');
  bg.addColorStop(1, 'rgba(4,8,13,0.55)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, barH);
  ctx.fillStyle = 'rgba(246,195,68,0.16)';
  ctx.fillRect(0, barH - 1, VIEW.width, 1);

  ctx.textAlign = 'left';
  stat(ctx, 18, 'DEPTH', `${game.maxDepth}`, '#f2f5f8');
  stat(ctx, 96, 'OIL', `${Math.round(game.oil)}`, '#f6c344');
  stat(ctx, 172, 'ORE', `${game.ore}`, '#f0cf74');
  stat(ctx, 240, 'MOSS', `${game.moss}`, '#62e69c');
  stat(ctx, 320, 'CORES', `${game.coresBanked}/${3}`, '#c98bff');

  // wick meter
  const wx = VIEW.width - 246;
  ctx.fillStyle = 'rgba(160,175,190,0.75)';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('WICK', wx, 15);
  ctx.fillStyle = '#f2f5f8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`${Math.ceil(game.wick)}s`, wx + 36, 17);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, wx, 26, 220, 6, 3);
  ctx.fill();
  ctx.fillStyle = game.wick > 20 ? '#ff9d3d' : '#ff4f4f';
  roundRect(ctx, wx, 26, Math.max(2, 220 * Math.min(1, game.wick / 90)), 6, 3);
  ctx.fill();

  if (game.message) {
    const a = Math.max(0, Math.min(1, game.messageTimer * 2.5));
    ctx.globalAlpha = a;
    ctx.font = '14px monospace';
    const tw = ctx.measureText(game.message).width;
    roundRect(ctx, VIEW.width / 2 - tw / 2 - 14, 50, tw + 28, 28, 6);
    ctx.fillStyle = 'rgba(4,8,13,0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(246,195,68,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f6d07a';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW.width / 2, 69);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  drawHotbar(ctx, game);
}

function stat(ctx, x, label, value, color) {
  ctx.fillStyle = 'rgba(150,165,180,0.7)';
  ctx.font = 'bold 9px monospace';
  ctx.fillText(label, x, 14);
  ctx.fillStyle = color;
  ctx.font = 'bold 17px monospace';
  ctx.fillText(value, x, 34);
}

function drawHotbar(ctx, game) {
  const names = ['Dirt', 'Stone', 'Rail', 'Lamp'];
  const sw = 72, gap = 9;
  const total = 4 * sw + 3 * gap;
  const x0 = (VIEW.width - total) / 2;
  const y0 = VIEW.height - 92;

  roundRect(ctx, x0 - 9, y0 - 9, total + 18, sw + 18, 10);
  ctx.fillStyle = 'rgba(4,8,13,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  for (let i = 0; i < 4; i += 1) {
    const x = x0 + i * (sw + gap);
    const y = y0;
    const selected = i === game.selectedSlot;
    roundRect(ctx, x, y, sw, sw, 7);
    ctx.fillStyle = selected ? 'rgba(246,195,68,0.13)' : 'rgba(255,255,255,0.035)';
    ctx.fill();
    ctx.strokeStyle = selected ? 'rgba(246,195,68,0.95)' : 'rgba(160,175,190,0.22)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    if (selected) {
      ctx.save();
      ctx.shadowColor = 'rgba(246,195,68,0.55)';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = 'rgba(246,195,68,0.6)';
      ctx.stroke();
      ctx.restore();
    }

    // key badge top-left, amount top-right, icon and name on their own lines
    ctx.fillStyle = selected ? 'rgba(246,195,68,0.95)' : 'rgba(170,185,200,0.65)';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}`, x + 7, y + 14);

    const count = game.hotbar[i] === LAMP ? Math.floor(game.oil / 8) : (game.stock[game.hotbar[i]] || 0);
    ctx.textAlign = 'right';
    ctx.fillStyle = selected ? '#f6c344' : 'rgba(190,200,212,0.7)';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`\u00d7${count}`, x + sw - 7, y + 14);

    drawHotbarIcon(ctx, game.hotbar[i], x + sw / 2, y + 29, selected);

    ctx.textAlign = 'center';
    ctx.fillStyle = selected ? '#f8e3ae' : 'rgba(215,225,235,0.82)';
    ctx.font = '10px monospace';
    ctx.fillText(names[i], x + sw / 2, y + sw - 8);
    ctx.textAlign = 'left';
  }
}

function drawHotbarIcon(ctx, kind, cx, cy, lit) {
  if (kind === LAMP) {
    ctx.fillStyle = '#2b2117';
    ctx.fillRect(cx - 6, cy - 8, 12, 2);
    const flame = ctx.createLinearGradient(0, cy - 6, 0, cy + 7);
    flame.addColorStop(0, '#ffe9a8');
    flame.addColorStop(1, '#e0872b');
    ctx.fillStyle = lit ? flame : '#8a6a3a';
    ctx.fillRect(cx - 5, cy - 6, 10, 11);
    ctx.fillStyle = '#2b2117';
    ctx.fillRect(cx - 6, cy + 5, 12, 2);
    ctx.fillStyle = '#fff4c8';
    ctx.fillRect(cx - 1, cy - 4, 2, 5);
    return;
  }
  if (kind === DIRT) {
    ctx.fillStyle = '#8a5a36';
    ctx.fillRect(cx - 8, cy - 6, 16, 13);
    ctx.fillStyle = '#6e472c';
    ctx.fillRect(cx - 8, cy + 4, 16, 3);
    ctx.fillStyle = '#a5704a';
    ctx.fillRect(cx - 6, cy - 5, 7, 2);
  } else if (kind === STONE) {
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(cx - 8, cy - 6, 16, 13);
    ctx.fillStyle = '#8892a0';
    ctx.fillRect(cx - 8, cy - 6, 16, 2);
    ctx.fillStyle = '#525965';
    ctx.fillRect(cx + 2, cy - 1, 3, 2);
  } else {
    ctx.fillStyle = '#5a3f27';
    ctx.fillRect(cx - 8, cy + 2, 16, 4);
    ctx.fillStyle = '#aab6c2';
    ctx.fillRect(cx - 8, cy - 4, 16, 2);
    ctx.fillStyle = '#78828e';
    ctx.fillRect(cx - 8, cy - 2, 16, 1);
  }
}

function drawPaused(ctx, game) {
  ctx.fillStyle = 'rgba(3,6,10,0.76)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = VIEW.width / 2 - 290, y = 132, w = 580, h = 448;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(9,14,20,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,195,68,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6c344';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('PAUSED', VIEW.width / 2, y + 78);
  ctx.fillStyle = '#96a6b5';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('The mine holds its breath.', VIEW.width / 2, y + 108);

  const rows = [
    ['MOVE', 'A / D'], ['JUMP', 'SPACE'],
    ['DIG', 'MOUSE 1'], ['PLACE', 'MOUSE 2'],
    ['SLOTS', '1 - 4'], ['PLACE LAMP', 'L'],
    ['PICK UP', 'E'], ['PAUSE', 'P / ESC'],
  ];
  const cols = [VIEW.width / 2 - 214, VIEW.width / 2 + 34];
  for (let i = 0; i < rows.length; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const rx = cols[col];
    const ry = y + 154 + row * 46;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(170,185,198,0.8)';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(rows[i][0], rx, ry + 16);
    const label = rows[i][1];
    ctx.font = 'bold 12px monospace';
    const lw = ctx.measureText(label).width + 18;
    roundRect(ctx, rx + 112, ry, lw, 26, 5);
    ctx.fillStyle = 'rgba(246,195,68,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(246,195,68,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e9d6a8';
    ctx.textAlign = 'center';
    ctx.fillText(label, rx + 112 + lw / 2, ry + 17);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7d8b99';
  ctx.font = '13px monospace';
  ctx.fillText(`DEPTH ${game.maxDepth}   CORES ${game.coresBanked}/${3}   ORE ${game.ore}   MOSS ${game.moss}`, VIEW.width / 2, y + h - 58);
  ctx.fillStyle = '#f6c344';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('PRESS P TO RESUME', VIEW.width / 2, y + h - 26);
  ctx.textAlign = 'left';
}

function drawLost(ctx, game) {
  ctx.fillStyle = 'rgba(3,5,9,0.80)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = VIEW.width / 2 - 320, y = 240, w = 640, h = 256;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(12,10,12,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,90,90,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b6b';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('THE WICK WENT OUT', VIEW.width / 2, y + 82);
  ctx.fillStyle = '#9aa7b4';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('The dark keeps what it catches.', VIEW.width / 2, y + 112);
  const stats = [
    ['DEPTH', `${game.maxDepth}`], ['CORES', `${game.coresBanked}/3`],
    ['ORE', `${game.ore}`], ['MOSS', `${game.moss}`],
  ];
  for (let i = 0; i < stats.length; i += 1) {
    const sx = VIEW.width / 2 - 240 + i * 160;
    ctx.fillStyle = 'rgba(150,165,180,0.7)';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(stats[i][0], sx, y + 152);
    ctx.fillStyle = '#eef2f6';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(stats[i][1], sx, y + 178);
  }
  ctx.fillStyle = '#f6c344';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('PRESS ENTER TO RELIGHT', VIEW.width / 2, y + 224);
  ctx.textAlign = 'left';
}

function drawResult(ctx, game, best) {
  ctx.fillStyle = 'rgba(3,5,9,0.84)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = VIEW.width / 2 - 330, y = 168, w = 660, h = 388;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(8,14,14,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(61,220,132,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4fe79a';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('RUN COMPLETE', VIEW.width / 2, y + 78);
  ctx.fillStyle = '#9aa7b4';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Three cores, carried out of the dark.', VIEW.width / 2, y + 106);
  const stats = [
    ['DEPTH', `${game.maxDepth}`], ['TIME', `${game.time.toFixed(0)}s`],
    ['ORE', `${game.ore}`], ['MOSS', `${game.moss}`],
  ];
  for (let i = 0; i < stats.length; i += 1) {
    const sx = VIEW.width / 2 - 250 + i * 166;
    ctx.fillStyle = 'rgba(150,165,180,0.7)';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(stats[i][0], sx + 74, y + 156);
    ctx.fillStyle = '#eef2f6';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(stats[i][1], sx + 74, y + 184);
  }
  ctx.fillStyle = 'rgba(160,180,195,0.8)';
  ctx.font = '13px monospace';
  ctx.fillText(`BEST DEPTH ${game.bestDeepest || best || 0}    BEST CORE TIME ${game.bestCoreTime || 0}s`, VIEW.width / 2, y + 236);
  ctx.fillStyle = '#f6c344';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('PRESS ENTER FOR THE TITLE', VIEW.width / 2, y + 320);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function rgb([r, g, b], k = 1) {
  return `rgb(${Math.max(0, Math.min(255, Math.round(r * k)))},${Math.max(0, Math.min(255, Math.round(g * k)))},${Math.max(0, Math.min(255, Math.round(b * k)))})`;
}

function mod(v, m) { return ((v % m) + m) % m; }

function tileHash(x, y) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
