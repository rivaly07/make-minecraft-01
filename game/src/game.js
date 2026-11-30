// The game: world, player, lamps, cores, cart, and the rules that advance a run.
import { AIR, BEACON, BEDROCK, CORES_TOTAL, CORE_OIL, DIRT, LAMP, MOSS, MOSS_GROW_TIME, MOSS_OIL, ORE, ORE_OIL, RAIL, STONE, STEP, TILE, VIEW, WICK_BURN, WORLD } from './config.js';
import { createWorld } from './worldgen.js';
import { createPlayer, stepPlayer } from './player.js';
import { computeLight, applyCrumble } from './light.js';
import { placeLamp, updateLamps, pickupLamp } from './lamps.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_LOST = 'lost';
export const MODE_RESULT = 'result';

export function createGame(random) {
  const world = createWorld(random);
  return {
    random, world,
    player: createPlayer(world),
    lamps: [],
    cores: world.cores.map((c) => ({ ...c })),
    carriedCore: null,
    coresBanked: 0,
    rails: [],
    cart: null,
    ore: 0,
    moss: 0,
    mossTimer: world.mossTimer,
    oil: 40,
    wick: 90,
    maxDepth: 0,
    time: 0,
    mode: MODE_TITLE,
    message: 'Wick & Stone',
    messageTimer: 0,
    selectedSlot: 0,
    hotbar: [DIRT, STONE, RAIL, LAMP],
    stock: { [DIRT]: 24, [STONE]: 24, [RAIL]: 8 },
    particles: [],
    bestDeepest: 0,
    bestCoreTime: 0,
    checkpoint: null,
    camera: { x: 0, y: 0 },
    digTimers: new Map(),
  };
}

export function resetGame(game) {
  const g = createGame(game.random);
  // preserve bests
  g.bestDeepest = game.bestDeepest;
  g.bestCoreTime = game.bestCoreTime;
  g.checkpoint = game.checkpoint;
  // apply checkpoint if any
  if (g.checkpoint) {
    g.oil = g.checkpoint.oil;
    g.wick = g.checkpoint.wick;
    g.coresBanked = g.checkpoint.coresBanked;
    g.ore = g.checkpoint.ore;
    g.moss = g.checkpoint.moss;
    g.maxDepth = g.checkpoint.maxDepth;
    g.player.x = g.checkpoint.x;
    g.player.y = g.checkpoint.y;
    g.time = g.checkpoint.time;
  }
  Object.assign(game, g);
}

export function stepGame(game, dt, controls) {
  if (game.mode !== MODE_PLAY) return;
  game.time += dt;
  const { player, world } = game;
  // light first so solidity/crumble use this frame's light
  computeLight(world, game.lamps, player);
  // player oil/wick access via game
  player.oil = game.oil;
  // movement input
  const input = { move: controls.move || 0, jump: !!controls.jump, mouse: controls.mouse || { x: 0, y: 0 } };
  stepPlayer(player, world, input, dt);
  game.oil = player.oil;
  // wick burn
  game.wick = Math.max(0, game.wick - WICK_BURN * dt);
  if (game.wick <= 0) { game.mode = MODE_LOST; game.message = 'The wick went out.'; return; }

  // dig
  if (controls.dig) {
    const t = screenToTile(game, controls.mouse);
    if (t) tryDig(game, t.x, t.y);
  }
  // place
  if (controls.place) {
    const t = screenToTile(game, controls.mouse);
    if (t) tryPlace(game, t.x, t.y);
  }
  // slot
  if (controls.slot >= 0 && controls.slot < game.hotbar.length) game.selectedSlot = controls.slot;

  // lamp key handling done via controls.placeLamp
  if (controls.placeLamp) {
    const t = screenToTile(game, controls.mouse);
    if (t) placeLamp(game, t.x, t.y);
  }
  if (controls.pickup) {
    pickupLamp(game);
    tryPickupCore(game);
  }

  // update lamps
  updateLamps(game, dt);

  // moss growth (round3 basic)
  updateMoss(game, dt);

  // cores carried?
  // banking at beacon
  checkBanking(game);

  // light + crumble
  computeLight(world, game.lamps, player);
  // attach oil to player for light personal? already
  applyCrumble(world, dt);
  // dust where the dark ate a block
  if (world.crumbleEvents.length > 0) {
    const burst = Math.min(20, world.crumbleEvents.length);
    for (let i = 0; i < burst; i += 1) {
      const e = world.crumbleEvents[i];
      spawnParticles(game, e.x * 24 + 12, e.y * 24 + 12, 3, 'dust');
    }
    world.crumbleEvents.length = 0;
  }

  // depth
  const depthTiles = Math.max(0, Math.floor(player.y + player.height) - world.surface);
  if (depthTiles > game.maxDepth) game.maxDepth = depthTiles;

  // cart update
  updateCart(game, dt);
  updateParticles(game, dt);

  // message timer
  if (game.messageTimer > 0) game.messageTimer -= dt;
  else game.message = '';

  // camera
  updateCamera(game);
}

function screenToTile(game, mouse) {
  const { camera } = game;
  const wx = (mouse.x + camera.x) / 24; // TILE
  const wy = (mouse.y + camera.y) / 24;
  const tx = Math.floor(wx);
  const ty = Math.floor(wy);
  if (tx < 0 || ty < 0 || tx >= game.world.width || ty >= game.world.height) return null;
  const px = game.player.x + 0.35, py = game.player.y + 0.8;
  if (Math.hypot(tx + 0.5 - px, ty + 0.5 - py) > 4.5) return null;
  return { x: tx, y: ty };
}

function tryDig(game, tx, ty) {
  const { world, player } = game;
  const t = world.get(tx, ty);
  if (t === 0 || t === BEDROCK || t === BEACON) return;
  // hardness: instant for most
  if (t === ORE) { game.oil += ORE_OIL; spawnParticles(game, tx * 24 + 12, ty * 24 + 12, 8, 'ore'); }
  if (t === MOSS) { game.oil += MOSS_OIL; game.moss += 1; spawnParticles(game, tx * 24 + 12, ty * 24 + 12, 6, 'moss'); }
  if (t === DIRT || t === STONE || t === RAIL) game.stock[t] = (game.stock[t] || 0) + 1;
  if (t === LAMP) {
    // remove lamp entity
    const lamp = game.lamps.find((l) => Math.floor(l.x) === tx && Math.floor(l.y) === ty);
    if (lamp) { game.oil += lamp.fuel + 2; game.lamps = game.lamps.filter((l) => l !== lamp); }
  }
  world.set(tx, ty, 0);
  game.message = `Mined ${nameOf(t)}`;
  game.messageTimer = 1.2;
  spawnParticles(game, tx * 24 + 12, ty * 24 + 12, 7, 'rock');
}

function nameOf(t) {
  const names = ['Air','Stone','Dirt','Ore','Glowmoss','Rail','Lamp','Bedrock','Beacon'];
  return names[t] || 'block';
}

function tryPlace(game, tx, ty) {
  const { world, player } = game;
  if (world.get(tx, ty) !== 0) return;
  const kind = game.hotbar[game.selectedSlot];
  if (kind === LAMP) { placeLamp(game, tx, ty); return; }
  const have = game.stock[kind] || 0;
  if (have <= 0) {
    game.message = `No ${nameOf(kind)} left - mine more`;
    game.messageTimer = 1.4;
    return;
  }
  game.stock[kind] = have - 1;
  // rails can be placed anywhere air
  world.set(tx, ty, kind);
  spawnParticles(game, tx * 24 + 12, ty * 24 + 12, 4, 'rock');
}

function updateMoss(game, dt) {
  const { world } = game;
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const i = y * world.width + x;
      if (world.blocks[i] !== STONE) { world.mossTimer.delete(`${x},${y}`); continue; }
      if (world.light[i] >= 5) {
        // needs adjacent air (exposed)
        const exposed = [ [1,0],[-1,0],[0,1],[0,-1] ].some(([dx,dy]) => {
          const nx=x+dx, ny=y+dy;
          if (nx<0||ny<0||nx>=world.width||ny>=world.height) return false;
          return world.blocks[ny*world.width+nx] === 0;
        });
        if (exposed) {
          const k = `${x},${y}`;
          const prev = world.mossTimer.get(k) || 0;
          const next = prev + dt;
          world.mossTimer.set(k, next);
          if (next >= MOSS_GROW_TIME) {
            world.blocks[i] = MOSS;
            world.mossTimer.delete(k);
          }
        }
      } else {
        world.mossTimer.delete(`${x},${y}`);
      }
    }
  }
}

function tryPickupCore(game) {
  const { player, cores } = game;
  for (const core of cores) {
    if (core.banked) continue;
    if (core.carried) continue;
    const d = Math.hypot(core.x + 0.5 - (player.x + 0.35), core.y + 0.5 - (player.y + 0.8));
    if (d < 1.6) {
      core.carried = true;
      game.carriedCore = core;
      game.message = 'Ember Core lifted - haul it home';
      game.messageTimer = 2;
      return;
    }
  }
}

function checkBanking(game) {
  if (!game.carriedCore) return;
  const { player, world } = game;
  const core = game.carriedCore;
  // near beacon?
  const bx = Math.floor(world.width / 2);
  const by = world.surface - 1;
  const d = Math.hypot(player.x + 0.35 - (bx + 0.5), player.y + 0.8 - (by + 0.5));
  if (d < 2.5) {
    core.banked = true;
    core.carried = false;
    game.carriedCore = null;
    game.coresBanked += 1;
    game.oil += CORE_OIL;
    game.wick = Math.min(90, game.wick + 30);
    // checkpoint
    game.checkpoint = {
      oil: game.oil, wick: game.wick, coresBanked: game.coresBanked,
      ore: game.ore, moss: game.moss, maxDepth: game.maxDepth,
      x: player.x, y: player.y, time: game.time,
    };
    game.message = `Core banked (${game.coresBanked}/${CORES_TOTAL})`;
    game.messageTimer = 2.5;
    if (game.coresBanked >= CORES_TOTAL) {
      game.mode = MODE_RESULT;
    }
  }
}

function updateCart(game, dt) {
  if (!game.cart) {
    // spawn cart if rails exist
    if (game.rails.length > 2) {
      const start = game.rails[0];
      game.cart = { x: start.x + 0.5, y: start.y + 0.5, progress: 0, dir: 1, speed: 2, carrying: null };
    }
    return;
  }
  const cart = game.cart;
  const path = game.rails;
  if (path.length < 2) return;
  cart.progress += cart.dir * cart.speed * dt;
  if (cart.progress >= path.length - 1) { cart.progress = path.length - 1; cart.dir = -1; }
  if (cart.progress <= 0) { cart.progress = 0; cart.dir = 1; }
  const i = Math.floor(cart.progress);
  const frac = cart.progress - i;
  const a = path[i], b = path[Math.min(i + 1, path.length - 1)];
  cart.x = (a.x + (b.x - a.x) * frac) + 0.5;
  cart.y = (a.y + (b.y - a.y) * frac) + 0.5;
}

function updateCamera(game) {
  const { player, camera, world } = game;
  const targetX = player.x * 24 - VIEW.width / 2 + 12;
  const targetY = player.y * 24 - VIEW.height / 2 + 12;
  camera.x += (targetX - camera.x) * 0.15;
  camera.y += (targetY - camera.y) * 0.15;
  camera.x = Math.max(0, Math.min(world.width * 24 - VIEW.width, camera.x));
  camera.y = Math.max(0, Math.min(world.height * 24 - VIEW.height, camera.y));
}

const PARTICLE_COLORS = {
  rock: ['#b99a76', '#8a6a4a', '#6b5138'],
  dust: ['#8f887c', '#6e685f', '#514c45'],
  ore: ['#ffd75e', '#d4a017', '#8a6a10'],
  moss: ['#5ff0a0', '#3ddc84', '#1d7a4a'],
};

function spawnParticles(game, x, y, n, kind = 'rock') {
  const palette = PARTICLE_COLORS[kind] || PARTICLE_COLORS.rock;
  for (let i = 0; i < n; i += 1) {
    const spread = kind === 'dust' ? 30 : 70;
    game.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * spread,
      vy: (Math.random() - 0.5) * spread - 25,
      life: 0.5 + Math.random() * 0.7,
      max: 1.2,
      size: 1.5 + Math.random() * 2.5,
      color: palette[Math.floor(Math.random() * palette.length)],
      rise: kind === 'dust' || kind === 'moss',
    });
  }
  if (game.particles.length > 420) game.particles.splice(0, game.particles.length - 420);
}

function updateParticles(game, dt) {
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.rise ? -8 : 70) * dt;
    p.vx *= 0.985;
    p.life -= dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
}

export function endRun(game) {
  game.mode = MODE_RESULT;
}
