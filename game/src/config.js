// Every tuning number of Wick & Stone in one place. Tiles are the unit of length, seconds the unit
// of time. Values here are gameplay-facing: changing one changes the mine, so the sections below
// are kept in the order the systems read them.

// ---------------------------------------------------------------- loop and view

/** Fixed simulation step: the game advances in whole 1/60 s ticks. */
export const STEP = 1 / 60;
/** Logical canvas size; the CSS scales the whole canvas to the window. */
export const VIEW = { width: 1280, height: 720 };
/** Pixels per tile at 1:1 zoom. */
export const TILE = 24;
/** Longest real-time slice a single frame may feed the accumulator. */
export const MAX_FRAME = 0.25;

// ---------------------------------------------------------------- world

export const WORLD = { width: 96, height: 64, surface: 16 };
export const CORES_TOTAL = 3;

// ---------------------------------------------------------------- block kinds
// The numeric order is the save/world encoding, so new kinds go at the end.

export const AIR = 0;
export const STONE = 1;
export const DIRT = 2;
export const ORE = 3;
export const MOSS = 4;
export const RAIL = 5;
export const LAMP = 6;
export const BEDROCK = 7;
export const BEACON = 8;

/** Block table: name, colour, whether it collides, whether it can be mined, plus per-kind flags. */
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

// ---------------------------------------------------------------- player

export const PLAYER = { width: 0.7, height: 1.6, speed: 5.5, jump: 11, gravity: 30, reach: 4.5 };
/** The hotbar is a fixed list of placeable kinds; the fourth slot is the lamp. */
export const HOTBAR = [DIRT, STONE, RAIL];

// ---------------------------------------------------------------- light and oil economy

/** Oil paid for one lamp. */
export const OIL_LAMP_COST = 8;
/** Seconds of fuel a fresh lamp holds. */
export const LAMP_FUEL = 30;
/** Light reach of a lamp, in tiles. Also the reach at which two lamps chain. */
export const LAMP_RADIUS = 6;
/** Wick seconds lost per real second. */
export const WICK_BURN = 1.0;
/** Lamp fuel lost per real second while the lamp burns. */
export const LAMP_BURN = 1.0;
/** A lamp below this much fuel gutters instead of burning steadily. */
export const LAMP_LOW_FUEL = LAMP_FUEL * 0.15;
/** Tiles between two lamps (or a lamp and the player's wick) that keep the chain alight. */
export const LAMP_CHAIN_MAX = LAMP_RADIUS;

// ---------------------------------------------------------------- rewards and growth

/** Seconds of lamplight needed to seed glowmoss on an exposed stone face. */
export const MOSS_GROW_TIME = 3.0;
export const MOSS_OIL = 6;
export const ORE_OIL = 2;
export const CORE_OIL = 25;

// ---------------------------------------------------------------- persistence

export const BEST_DEEPEST_KEY = 'wick-stone-best-deepest';
export const BEST_CORE_TIME_KEY = 'wick-stone-best-core-time';
export const CHECKPOINT_KEY = 'wick-stone-checkpoint';
