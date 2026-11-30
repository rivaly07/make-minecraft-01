// Deterministic world generation for Wick & Stone: stone and dirt strata, ore pockets,
// bedrock floor, a Beacon at the surface and three Ember Cores at increasing depth.
import { AIR, BEACON, BEDROCK, DIRT, MOSS, ORE, STONE, WORLD } from './config.js';

export function createWorld(random) {
  const { width, height, surface } = WORLD;
  const blocks = new Array(width * height).fill(AIR);
  const idx = (x, y) => y * width + x;
  const inBounds = (x, y) => x >= 0 && y >= 0 && x < width && y < height;

  // Surface band and stone beneath.
  for (let x = 0; x < width; x += 1) {
    const top = surface + Math.floor((random() - 0.5) * 4);
    for (let y = 0; y < height; y += 1) {
      if (y < top - 1) blocks[idx(x, y)] = AIR;
      else if (y === top - 1) blocks[idx(x, y)] = DIRT;
      else if (y >= height - 3) blocks[idx(x, y)] = BEDROCK;
      else blocks[idx(x, y)] = STONE;
    }
  }

  // Ore pockets scattered through stone.
  const pockets = 40 + Math.floor(random() * 20);
  for (let i = 0; i < pockets; i += 1) {
    const cx = 4 + Math.floor(random() * (width - 8));
    const cy = surface + 4 + Math.floor(random() * (height - surface - 8));
    const r = 1 + Math.floor(random() * 2);
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const x = cx + dx, y = cy + dy;
        if (inBounds(x, y) && blocks[idx(x, y)] === STONE && dx * dx + dy * dy <= r * r) {
          blocks[idx(x, y)] = ORE;
        }
      }
    }
  }

  // Beacon at the surface centre.
  const bx = Math.floor(width / 2);
  const by = surface - 1;
  if (inBounds(bx, by)) blocks[idx(bx, by)] = BEACON;
  if (inBounds(bx - 1, by)) blocks[idx(bx - 1, by)] = BEACON;
  if (inBounds(bx + 1, by)) blocks[idx(bx + 1, by)] = BEACON;

  // Three Ember Cores at increasing depth, placed in stone pockets.
  const cores = [];
  for (let c = 0; c < 3; c += 1) {
    const depthRow = surface + 12 + c * 14 + Math.floor(random() * 6);
    let placed = false;
    for (let tries = 0; tries < 200 && !placed; tries += 1) {
      const x = 8 + Math.floor(random() * (width - 16));
      const y = depthRow + Math.floor((random() - 0.5) * 6);
      if (inBounds(x, y) && blocks[idx(x, y)] === STONE) {
        blocks[idx(x, y)] = ORE; // core sits on an ore vein visually; core tracked separately
        cores.push({ x, y, id: c, banked: false });
        placed = true;
      }
    }
    if (!placed) cores.push({ x: Math.floor(width / 2), y: Math.min(height - 4, depthRow), id: c, banked: false });
  }

  return {
    width, height, surface, blocks, cores,
    get(x, y) { if (!inBounds(x, y)) return BEDROCK; return blocks[idx(x, y)]; },
    set(x, y, v) { if (inBounds(x, y)) blocks[idx(x, y)] = v; },
    light: new Array(width * height).fill(0),
    mossTimer: new Map(),
    crumbleTimer: new Map(),
    crumbleEvents: [],
  };
}
