// The digger's body: position, velocity, gravity, and collision against solid blocks.
import { PLAYER, TILE, VIEW, WORLD } from './config.js';

export function createPlayer(world) {
  const x = Math.floor(world.width / 2) + 0.5 - PLAYER.width / 2;
  const y = world.surface - 1 - PLAYER.height;
  return { x, y, width: PLAYER.width, height: PLAYER.height, vx: 0, vy: 0, onGround: false, facing: 1, stride: 0, anim: 0, airTime: 0 };
}

export function stepPlayer(player, world, input, dt) {
  const solid = (tx, ty) => {
    const t = world.get(tx, ty);
    // Solid only if light reaches it (crumbled blocks are already air).
    if (t === 0) return false;
    // Use world.light for solidity rule.
    const li = world.light[ty * world.width + tx] ?? 0;
    if (li < 4) return false;
    const b = blockSolid(t);
    return b;
  };
  // horizontal
  const move = input.move || 0;
  player.vx = move * PLAYER.speed;
  if (move !== 0) player.facing = move > 0 ? 1 : -1;
  player.x += player.vx * dt;
  // collide x
  resolveAxis(player, world, 'x', solid);
  // gravity
  player.vy += PLAYER.gravity * dt;
  if (input.jump && player.onGround) { player.vy = -PLAYER.jump; player.onGround = false; }
  player.y += player.vy * dt;
  resolveAxis(player, world, 'y', solid);
  // bounds
  if (player.x < 0) player.x = 0;
  if (player.x + PLAYER.width > world.width) player.x = world.width - PLAYER.width;
  if (player.y + PLAYER.height > world.height) { player.y = world.height - PLAYER.height; player.vy = 0; player.onGround = true; }
  if (player.y < 0) { player.y = 0; player.vy = 0; }
  // animation: an idle breath, a stride that advances with ground speed and a fall timer
  const speed = Math.abs(player.vx) / PLAYER.speed;
  player.anim = (player.anim || 0) + dt;
  if (player.onGround) {
    player.stride = (player.stride || 0) + Math.abs(player.vx) * dt * 0.9;
    player.airTime = 0;
  } else {
    player.airTime = (player.airTime || 0) + dt;
  }
  player.walk = speed;
}

function blockSolid(t) {
  // imported inline to avoid circular; mirror config solidity
  return t === 1 || t === 2 || t === 3 || t === 4 || t === 7 || t === 8;
}

function resolveAxis(player, world, axis, solid) {
  const minX = Math.floor(player.x);
  const maxX = Math.floor(player.x + PLAYER.width - 1e-6);
  const minY = Math.floor(player.y);
  const maxY = Math.floor(player.y + PLAYER.height - 1e-6);
  if (axis === 'x') {
    if (player.vx > 0) {
      for (let ty = minY; ty <= maxY; ty += 1) {
        const tx = Math.floor(player.x + PLAYER.width);
        if (tx >= 0 && tx < world.width && ty >= 0 && ty < world.height && solid(tx, ty)) {
          player.x = tx - PLAYER.width; player.vx = 0; break;
        }
      }
    } else if (player.vx < 0) {
      for (let ty = minY; ty <= maxY; ty += 1) {
        const tx = Math.floor(player.x);
        if (tx >= 0 && tx < world.width && ty >= 0 && ty < world.height && solid(tx, ty)) {
          player.x = tx + 1; player.vx = 0; break;
        }
      }
    }
    player.onGround = false;
  } else {
    if (player.vy > 0) {
      for (let tx = minX; tx <= maxX; tx += 1) {
        const ty = Math.floor(player.y + PLAYER.height);
        if (ty >= 0 && ty < world.height && tx >= 0 && tx < world.width && solid(tx, ty)) {
          player.y = ty - PLAYER.height; player.vy = 0; player.onGround = true; break;
        }
      }
    } else if (player.vy < 0) {
      for (let tx = minX; tx <= maxX; tx += 1) {
        const ty = Math.floor(player.y);
        if (ty >= 0 && ty < world.height && tx >= 0 && tx < world.width && solid(tx, ty)) {
          player.y = ty + 1; player.vy = 0; break;
        }
      }
    }
  }
}
export { blockSolid };
