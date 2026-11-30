// Lamps: placed light sources that burn oil. Picking one up recovers its remaining fuel.
//
// Lamps chain: a lamp burns only while another burning lamp (or the player's own wick) is within
// LAMP_CHAIN_MAX tiles. That makes a line of lamps a lifeline rather than a set of independent
// candles, and it means a lone lamp left behind in a tunnel goes dark once you walk away. Chain
// reach equals the light radius, so two lamps whose pools touch keep each other alight.
import {
  LAMP,
  LAMP_BURN,
  LAMP_CHAIN_MAX,
  LAMP_FUEL,
  LAMP_LOW_FUEL,
  OIL_LAMP_COST,
} from './config.js';

export function createLamp(x, y) {
  return { x, y, fuel: LAMP_FUEL, fueled: true, lit: true, chained: true, glow: 1 };
}

export function placeLamp(game, tx, ty) {
  const { world, player } = game;
  if (player.oil < OIL_LAMP_COST) return false;
  if (world.get(tx, ty) !== 0) return false;
  // Must be near player.
  const px = player.x + 0.35, py = player.y + 0.8;
  const d = Math.hypot(tx + 0.5 - px, ty + 0.5 - py);
  if (d > 4.5) return false;
  player.oil -= OIL_LAMP_COST;
  world.set(tx, ty, LAMP);
  const lamp = createLamp(tx + 0.5, ty + 0.5);
  game.lamps.push(lamp);
  return true;
}

// A lamp is alight when it has fuel and either a neighbour or the player's wick is close enough
// to pass the flame on. `glow` is a 0..1 visual multiplier: 1 for a steady lamp, a smooth
// gutter below LAMP_LOW_FUEL (never a hard on/off blink).
function refreshLamp(game, lamp) {
  const { player, lamps } = game;
  const px = player.x + 0.35, py = player.y + 0.8;
  const nearWick = Math.hypot(lamp.x - px, lamp.y - py) <= LAMP_CHAIN_MAX;
  const chained = nearWick || lamps.some((other) => (
    other !== lamp
    && other.fuel > 0
    && Math.hypot(other.x - lamp.x, other.y - lamp.y) <= LAMP_CHAIN_MAX
  ));
  lamp.fueled = lamp.fuel > 0;
  lamp.chained = chained;
  lamp.lit = lamp.fueled && chained;
  if (!lamp.lit) {
    lamp.glow = 0;
    return;
  }
  if (lamp.fuel >= LAMP_LOW_FUEL) {
    lamp.glow = 1;
    return;
  }
  // Two incommensurate sines read as a guttering wick without a visible beat.
  const phase = lamp.x * 7.3 + lamp.y * 3.1;
  lamp.glow = 0.8 + 0.12 * Math.sin(game.time * 11 + phase) + 0.08 * Math.sin(game.time * 23.7 + phase * 1.7);
}

export function updateLamps(game, dt) {
  const { world, lamps } = game;
  for (const lamp of lamps) refreshLamp(game, lamp);
  for (let i = lamps.length - 1; i >= 0; i -= 1) {
    const lamp = lamps[i];
    if (!lamp.lit) continue;
    lamp.fuel -= LAMP_BURN * dt;
    if (lamp.fuel <= 0) {
      lamp.fuel = 0;
      lamp.fueled = false;
      lamp.lit = false;
      lamp.glow = 0;
      world.set(Math.floor(lamp.x), Math.floor(lamp.y), 0);
      lamps.splice(i, 1);
    }
  }
}

export function pickupLamp(game) {
  const { player, lamps, world } = game;
  for (let i = lamps.length - 1; i >= 0; i -= 1) {
    const lamp = lamps[i];
    const d = Math.hypot(lamp.x - (player.x + 0.35), lamp.y - (player.y + 0.8));
    if (d < 1.6) {
      player.oil += lamp.fuel + 2;
      world.set(Math.floor(lamp.x), Math.floor(lamp.y), 0);
      lamps.splice(i, 1);
      game.message = 'Lamp recovered';
      return true;
    }
  }
  return false;
}
