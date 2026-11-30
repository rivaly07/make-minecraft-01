// Lamps: placed light sources that burn oil. Picking one up recovers its remaining fuel.
import { LAMP, LAMP_BURN, LAMP_FUEL, LAMP_RADIUS, OIL_LAMP_COST, TILE } from './config.js';

export function createLamp(x, y) {
  return { x, y, fuel: LAMP_FUEL, lit: true };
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

export function updateLamps(game, dt) {
  const { world, lamps } = game;
  for (let i = lamps.length - 1; i >= 0; i -= 1) {
    const lamp = lamps[i];
    if (lamp.lit) {
      lamp.fuel -= LAMP_BURN * dt;
      if (lamp.fuel <= 0) { lamp.fuel = 0; lamp.lit = false; world.set(Math.floor(lamp.x), Math.floor(lamp.y), 0); lamps.splice(i, 1); }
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
