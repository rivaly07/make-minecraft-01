// Draws the mine, the player, lamps, cores, cart and the HUD.
import { AIR, BEACON, BEDROCK, BLOCKS, DIRT, LAMP, LAMP_RADIUS, MOSS, ORE, RAIL, STONE, TILE, VIEW } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_RESULT, MODE_TITLE } from './game.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return { canvas, ctx, draw(game, mouse, best) { drawFrame(ctx, game, mouse, best); } };
}

function drawFrame(ctx, game, mouse, best) {
  const { world, camera } = game;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1f2d4d');
  sky.addColorStop(0.4, '#121a2e');
  sky.addColorStop(1, '#05070d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // world tiles
  const startTx = Math.floor(camera.x / TILE);
  const startTy = Math.floor(camera.y / TILE);
  const endTx = Math.min(world.width, startTx + Math.ceil(VIEW.width / TILE) + 2);
  const endTy = Math.min(world.height, startTy + Math.ceil(VIEW.height / TILE) + 2);
  for (let ty = startTy; ty < endTy; ty += 1) {
    for (let tx = startTx; tx < endTx; tx += 1) {
      const t = world.get(tx, ty);
      const li = world.light[ty * world.width + tx] || 0;
      const sx = tx * TILE - camera.x;
      const sy = ty * TILE - camera.y;
      if (t === AIR) {
        // darkness shading
        if (li < 15) {
          ctx.fillStyle = `rgba(0,0,0,${Math.min(0.85, (15 - li) / 15 * 0.85)})`;
          ctx.fillRect(sx, sy, TILE, TILE);
        }
        continue;
      }
      const block = BLOCKS[t];
      let color = block.color || '#000';
      // light shade
      const shade = Math.max(0.55, Math.min(1, li / 12));
      ctx.fillStyle = shadeColor(color, shade);
      ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      // moss glow
      if (t === MOSS && li >= 4) {
        ctx.fillStyle = 'rgba(61,220,132,0.35)';
        ctx.fillRect(sx, sy, TILE, TILE);
      }
      // ore sparkle
      if (t === ORE) {
        ctx.fillStyle = 'rgba(255,230,120,0.5)';
        ctx.fillRect(sx + TILE/2 - 2, sy + TILE/2 - 2, 4, 4);
      }
    }
  }

  // rails highlight
  for (const r of game.rails) {
    const sx = r.x * TILE - camera.x + TILE/2;
    const sy = r.y * TILE - camera.y + TILE/2;
    ctx.strokeStyle = '#b0b0b0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy);
    ctx.lineTo(sx + 6, sy);
    ctx.stroke();
  }

  // lamps glow
  for (const lamp of game.lamps) {
    const sx = lamp.x * TILE - camera.x;
    const sy = lamp.y * TILE - camera.y;
    const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, LAMP_RADIUS * TILE);
    grad.addColorStop(0, 'rgba(246,195,68,0.45)');
    grad.addColorStop(1, 'rgba(246,195,68,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - LAMP_RADIUS * TILE, sy - LAMP_RADIUS * TILE, LAMP_RADIUS * TILE * 2, LAMP_RADIUS * TILE * 2);
    ctx.fillStyle = '#f6c344';
    ctx.fillRect(sx - 4, sy - 4, 8, 8);
  }

  // cores
  for (const core of game.cores) {
    if (core.banked) continue;
    const cx = (core.carried ? game.player.x + 0.35 : core.x + 0.5) * TILE - camera.x;
    const cy = (core.carried ? game.player.y + 0.3 : core.y + 0.5) * TILE - camera.y;
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd1d1';
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // cart
  if (game.cart) {
    const cx = game.cart.x * TILE - camera.x;
    const cy = game.cart.y * TILE - camera.y;
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(cx - 8, cy - 6, 16, 12);
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(cx - 6, cy - 4, 12, 8);
  }

  // player
  const px = game.player.x * TILE - camera.x;
  const py = game.player.y * TILE - camera.y;
  ctx.fillStyle = '#5aa7ff';
  ctx.fillRect(px, py, game.player.width * TILE, game.player.height * TILE);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(px + 2, py + 2, game.player.width * TILE - 4, 6);
  // wick flame
  ctx.fillStyle = '#ff9d3d';
  ctx.beginPath();
  ctx.arc(px + game.player.width * TILE / 2, py - 4, 4, 0, Math.PI * 2);
  ctx.fill();

  // particles
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(p.x - camera.x, p.y - camera.y, 3, 3);
  }
  ctx.globalAlpha = 1;

  // vignette
  const vig = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.3, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // mouse cursor tile (play only)
  if (game.mode === MODE_PLAY) {
    const mt = screenToTileRender(game, mouse);
    if (mt) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.strokeRect(mt.x * TILE - camera.x + 0.5, mt.y * TILE - camera.y + 0.5, TILE - 1, TILE - 1);
    }
  }

  // HUD
  drawHud(ctx, game, best);

  // screens
  if (game.mode === MODE_TITLE) drawTitle(ctx, game, best);
  if (game.mode === MODE_PAUSED) drawPaused(ctx);
  if (game.mode === MODE_LOST) drawLost(ctx, game);
  if (game.mode === MODE_RESULT) drawResult(ctx, game, best);
}

function screenToTileRender(game, mouse) {
  const { camera } = game;
  const tx = Math.floor((mouse.x + camera.x) / TILE);
  const ty = Math.floor((mouse.y + camera.y) / TILE);
  if (tx < 0 || ty < 0 || tx >= game.world.width || ty >= game.world.height) return null;
  return { x: tx, y: ty };
}

function drawHud(ctx, game, best) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW.width, 34);
  ctx.fillStyle = '#f3f4f6';
  ctx.font = 'bold 14px monospace';
  const depth = game.maxDepth;
  const text = `DEPTH ${depth}   OIL ${game.oil.toFixed(0)}   WICK ${game.wick.toFixed(0)}s   ORE ${game.ore}   MOSS ${game.moss}   CORES ${game.coresBanked}/${3}   BEST ${best || game.bestDeepest}`;
  ctx.fillText(text, 12, 22);
  // wick bar with track + frame
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(VIEW.width - 224, 6, 208, 16);
  ctx.fillStyle = '#374151';
  ctx.fillRect(VIEW.width - 220, 8, 200, 12);
  ctx.fillStyle = game.wick > 20 ? '#ff9d3d' : '#ff4444';
  ctx.fillRect(VIEW.width - 220, 8, 200 * (game.wick / 90), 12);
  ctx.strokeStyle = '#f6c344';
  ctx.lineWidth = 1;
  ctx.strokeRect(VIEW.width - 224.5, 6.5, 207, 15);
  if (game.message) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(VIEW.width/2 - 160, 40, 320, 28);
    ctx.fillStyle = '#f6c344';
    ctx.font = '15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW.width/2, 59);
    ctx.textAlign = 'left';
  }
  // selected slot
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(8, VIEW.height - 48, 4 * 52 + 8, 40);
  for (let i = 0; i < 4; i += 1) {
    const name = ['Dirt','Stone','Rail','Lamp'][i];
    const sx = 12 + i * 52;
    ctx.strokeStyle = i === game.selectedSlot ? '#f6c344' : '#6b7280';
    ctx.lineWidth = i === game.selectedSlot ? 2 : 1;
    ctx.strokeRect(sx, VIEW.height - 44, 48, 32);
    ctx.fillStyle = i === game.selectedSlot ? '#f6c344' : '#d1d5db';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1}`, sx + 8, VIEW.height - 28);
    ctx.fillStyle = i === game.selectedSlot ? '#fef3c7' : '#e5e7eb';
    ctx.font = '10px monospace';
    ctx.fillText(name, sx + 28, VIEW.height - 20);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, game, best) {
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6c344';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('WICK & STONE', VIEW.width/2, 180);
  ctx.fillStyle = '#f9fafb';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('A block is solid only while light reaches it.', VIEW.width/2, 230);
  ctx.font = '16px monospace';
  const lines = [
    'Dig down. Chain lamps. Grow glowmoss. Haul Ember Cores to the Beacon.',
    '',
    'Controls: A/D move, Space jump, Mouse dig/place, 1-4 hotbar, L lamp, E pickup, P pause.',
    'Oil is light and time. Your wick burns down; at zero you go out.',
    '',
    `BEST DEEPEST: ${game.bestDeepest || best || 0}   BEST CORE TIME: ${game.bestCoreTime || 0}s`,
  ];
  let y = 300;
  for (const l of lines) { ctx.fillText(l, VIEW.width/2, y); y += 26; }
  ctx.fillStyle = '#f6c344';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('Press ENTER to play', VIEW.width/2, 520);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px monospace';
  ctx.fillText('PAUSED', VIEW.width/2, VIEW.height/2);
  ctx.textAlign = 'left';
}

function drawLost(ctx, game) {
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a5a';
  ctx.font = 'bold 48px monospace';
  ctx.fillText('THE WICK WENT OUT', VIEW.width/2, VIEW.height/2 - 40);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '18px monospace';
  ctx.fillText(`Depth ${game.maxDepth}   Cores ${game.coresBanked}/3   Ore ${game.ore}   Moss ${game.moss}`, VIEW.width/2, VIEW.height/2 + 10);
  ctx.fillStyle = '#f6c344';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('Press ENTER to restart', VIEW.width/2, VIEW.height/2 + 60);
  ctx.textAlign = 'left';
}

function drawResult(ctx, game, best) {
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3ddc84';
  ctx.font = 'bold 48px monospace';
  ctx.fillText('RUN COMPLETE', VIEW.width/2, 180);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '20px monospace';
  const lines = [
    `Depth: ${game.maxDepth}`,
    `Cores banked: ${game.coresBanked}/${3}`,
    `Ore: ${game.ore}`,
    `Moss: ${game.moss}`,
    `Time: ${game.time.toFixed(1)}s`,
    '',
    `BEST DEEPEST: ${game.bestDeepest || best || 0}   BEST CORE TIME: ${game.bestCoreTime || 0}s`,
  ];
  let y = 260;
  for (const l of lines) { ctx.fillText(l, VIEW.width/2, y); y += 30; }
  ctx.fillStyle = '#f6c344';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('Press ENTER for title', VIEW.width/2, 520);
  ctx.textAlign = 'left';
}

function shadeColor(hex, shade) {
  // simple: parse and scale
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgb(${Math.floor(r*shade)},${Math.floor(g*shade)},${Math.floor(b*shade)})`;
}

