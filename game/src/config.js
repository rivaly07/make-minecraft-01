// Every tuning number of Wick & Stone in one place: world size, block kinds, player body,
// light and oil economy. Tiles are the unit of length; seconds the unit of time.
export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };
export const TILE = 24;
export const WORLD = { width: 96, height: 64, surface: 16 };
export const CORES_TOTAL = 3;

export const AIR = 0;
export const STONE = 1;
export const DIRT = 2;
export const ORE = 3;
export const MOSS = 4;
export const RAIL = 5;
export const LAMP = 6;
export const BEDROCK = 7;
export const BEACON = 8;

export const BLOCKS = [
  { name: 'Air', color: null, solid: false, mineable: false },
  { name: 'Stone', color: '#6b7280', solid: true, mineable: true, hardness: 1.2 },
  { name: 'Dirt', color: '#8a5a36', solid: true, mineable: true, hardness: 0.5 },
  { name: 'Ore', color: '#d4a017', solid: true, mineable: true, hardness: 1.6, ore: true },
  { name: 'Glowmoss', color: '#3ddc84', solid: true, mineable: true, hardness: 0.6, moss: true },
  { name: 'Rail', color: '#9ca3af', solid: false, mineable: true, hardness: 0.4, rail: true },
  { name: 'Lamp', color: '#f6c344', solid: false, mineable: false, lamp: true },
  { name: 'Bedrock', color: '#1f2329', solid: true, mineable: false },
  { name: 'Beacon', color: '#7c3aed', solid: true, mineable: false, beacon: true },
];

export const PLAYER = { width: 0.7, height: 1.6, speed: 5.5, jump: 11, gravity: 30, reach: 4.5 };
export const OIL_LAMP_COST = 8;
export const LAMP_FUEL = 30;
export const LAMP_RADIUS = 6;
export const WICK_BURN = 1.0;          // wick seconds lost per real second
export const LAMP_BURN = 1.0;          // lamp fuel lost per real second
export const MOSS_GROW_TIME = 3.0;     // seconds of lamplight to seed moss
export const MOSS_OIL = 6;
export const ORE_OIL = 2;
export const CORE_OIL = 25;
export const BEST_DEEPEST_KEY = 'wick-stone-best-deepest';
export const BEST_CORE_TIME_KEY = 'wick-stone-best-core-time';
export const CHECKPOINT_KEY = 'wick-stone-checkpoint';
export const HOTBAR = [DIRT, STONE, RAIL];
export const MAX_FRAME = 0.25;
