// Light is the twist: a block is solid only while light reaches it, and a block under
// light level 3 crumbles to dust. Sunlight stays full strength through the open air
// column and only starts decaying once it enters solid ground. Lamps and the wick
// decay one per tile.
import { WORLD } from './config.js';

export function computeLight(world, lamps, player) {
  const { width, height } = world;
  const light = world.light;
  for (let i = 0; i < light.length; i += 1) light[i] = 0;

  const inBounds = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const isAir = (x, y) => inBounds(x, y) && world.blocks[y * width + x] === 0;

  // Sunlight: full strength down open air, decays into solid ground.
  const sunQueue = [];
  const pushSun = (x, y, v) => {
    if (!inBounds(x, y)) return;
    const i = y * width + x;
    if (v <= light[i]) return;
    light[i] = v;
    sunQueue.push([x, y, v]);
  };
  for (let x = 0; x < width; x += 1) pushSun(x, 0, 15);
  let head = 0;
  while (head < sunQueue.length) {
    const [x, y, v] = sunQueue[head++];
    if (v <= 1) continue;
    const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of neighbors) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      // decay only when entering solid ground; air keeps full strength
      const nv = isAir(nx, ny) ? v : v - 1;
      if (nv < 0) continue;
      pushSun(nx, ny, Math.min(15, nv));
    }
  }

  // Lamps.
  const lampQueue = [];
  const pushLamp = (x, y, v) => {
    if (!inBounds(x, y)) return;
    const i = y * width + x;
    if (v <= light[i]) return;
    light[i] = v;
    lampQueue.push([x, y, v]);
  };
  for (const lamp of lamps) {
    if (lamp.lit && lamp.fuel > 0) pushLamp(Math.floor(lamp.x), Math.floor(lamp.y), 6);
  }
  head = 0;
  while (head < lampQueue.length) {
    const [x, y, v] = lampQueue[head++];
    if (v <= 1) continue;
    const nv = v - 1;
    pushLamp(x + 1, y, nv);
    pushLamp(x - 1, y, nv);
    pushLamp(x, y + 1, nv);
    pushLamp(x, y - 1, nv);
  }

  // Carried wick / personal light.
  const wQueue = [];
  const pushW = (x, y, v) => {
    if (!inBounds(x, y)) return;
    const i = y * width + x;
    if (v <= light[i]) return;
    light[i] = v;
    wQueue.push([x, y, v]);
  };
  pushW(Math.floor(player.x + 0.35), Math.floor(player.y + 0.8), 3);
  head = 0;
  while (head < wQueue.length) {
    const [x, y, v] = wQueue[head++];
    if (v <= 1) continue;
    const nv = v - 1;
    pushW(x + 1, y, nv);
    pushW(x - 1, y, nv);
    pushW(x, y + 1, nv);
    pushW(x, y - 1, nv);
  }
}

export function applyCrumble(world) {
  const { width, height } = world;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const t = world.blocks[i];
      if (t === 0 || t === 7 || t === 8 || t === 6) continue; // air, bedrock, beacon, lamp tile
      if (world.light[i] < 4) {
        world.blocks[i] = 0; // crumble to dust
        world.mossTimer.delete(`${x},${y}`);
      }
    }
  }
}