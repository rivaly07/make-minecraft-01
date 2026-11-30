// The screenshot scenes behind ?shot=... Each starts a fresh world from the seed.
import { DIRT, LAMP, MOSS, ORE, RAIL, STONE, STEP } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE } from './game.js';
import { createLamp } from './lamps.js';

function carve(game, x, y) {
  const { world } = game;
  if (x >= 0 && y >= 0 && x < world.width && y < world.height) world.set(x, y, 0);
}

// A deep working: a three-high drift chained with lamps. The roof still catches a little
// filtered sun, the floor and the far ends are dark, so the edge cracks and gives way.
function stageTunnel(game, depth = 13) {
  const { world, player } = game;
  const px = Math.floor(player.x);
  const floor = world.surface + depth;
  const top = floor - 3;
  for (let x = px - 6; x <= px + 14; x += 1) {
    for (let y = top; y <= floor - 1; y += 1) carve(game, x, y);
  }
  // break the roof line with two short rises
  for (const ax of [px - 4, px + 11]) {
    carve(game, ax, top - 1);
    carve(game, ax, top - 2);
  }
  player.x = px + 0.15;
  player.y = floor - 1.6;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
  for (const lx of [px + 1, px + 4, px + 7]) {
    world.set(lx, floor - 1, LAMP);
    game.lamps.push(createLamp(lx + 0.5, floor - 0.5));
  }
  // ore in the roof just inside the lamplight, for the glint
  world.set(px + 3, top - 1, ORE);
  world.set(px + 7, top - 1, ORE);
  world.set(px - 3, top - 1, ORE);
  // one core inside the lit tunnel next to the player
  if (game.cores.length) {
    game.cores[0].x = px + 2;
    game.cores[0].y = floor - 2;
    game.cores[0].banked = false;
    game.cores[0].carried = false;
  }
  // 2 glowmoss blocks (green) inside the lamp light
  world.set(px + 5, floor - 2, MOSS);
  world.set(px + 6, floor - 2, MOSS);
  game.selectedSlot = 1;
}

// A working at depth ten: a lit drift with a rail line, two lamps chaining their
// pools, and one stone block set at the end of the track.
function stageBuild(game) {
  const { world, player } = game;
  const px = Math.floor(player.x);
  const floor = world.surface + 10;
  const top = floor - 3;
  for (let x = px - 4; x <= px + 13; x += 1) {
    for (let y = top; y <= floor - 1; y += 1) carve(game, x, y);
  }
  carve(game, px + 10, top - 1);
  carve(game, px + 10, top - 2);
  // the drift needs its own floor where the natural cave below is open
  for (let x = px - 4; x <= px + 13; x += 1) {
    if (world.get(x, floor) === 0) world.set(x, floor, STONE);
  }
  player.x = px + 3.15;
  player.y = floor - 1.6;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
  player.facing = 1;
  for (const lx of [px + 2, px + 7]) {
    world.set(lx, floor - 1, LAMP);
    game.lamps.push(createLamp(lx + 0.5, floor - 0.5));
  }
  // rail line on the floor, then a stone block at the end of the track
  for (const rx of [px + 3, px + 4, px + 5, px + 6]) world.set(rx, floor - 1, RAIL);
  world.set(px + 9, floor - 1, DIRT);
  world.set(px + 4, top - 1, ORE);
  world.set(px + 9, top - 1, ORE);
}

function play(game, seconds, controls) {
  for (let t = 0; t < seconds; t += STEP) game.step(STEP, { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 0, y: 0 }, ...controls });
}

export function stageShot(name, game) {
  game.reset();
  if (name === 'title') { game.mode = MODE_TITLE; return; }
  if (name === 'pause') {
    game.mode = MODE_PLAY;
    game.maxDepth = 9;
    game.ore = 3;
    game.moss = 1;
    play(game, 0.6, {});
    game.mode = MODE_PAUSED;
    return;
  }
  if (name === 'fail') {
    game.mode = MODE_LOST;
    game.message = 'The wick went out.';
    game.maxDepth = 18;
    game.coresBanked = 1;
    game.ore = 4;
    game.moss = 2;
    game.wick = 0;
    game.player.oil = game.oil;
    return;
  }
  game.mode = MODE_PLAY;
  if (name === 'play') {
    stageTunnel(game);
    play(game, 0.55, {});
    // the working is depth 13 and three lamps were paid for out of the oil
    game.maxDepth = 13;
    game.ore = 3;
    game.moss = 1;
    game.oil = 16;
    game.player.oil = 16;
    game.message = '';
    game.messageTimer = 0;
    return;
  }
  play(game, 0.5, {});
  if (name === 'build') {
    stageBuild(game);
    play(game, 0.6, {});
    // two lamps were bought (16 oil), five rails and one stone left the pack
    game.maxDepth = 10;
    game.ore = 2;
    game.moss = 1;
    game.oil = 24;
    game.player.oil = 24;
    game.stock[RAIL] = 4;
    game.stock[DIRT] = 23;
    game.selectedSlot = 2;
    game.message = 'Laid rail';
    game.messageTimer = 0.9;
    return;
  }
  if (name === 'moss' || name === 'return') {
    // dig a short shaft
    for (let i = 0; i < 6; i += 1) {
      const x = Math.floor(game.player.x + 0.35);
      const y = Math.floor(game.player.y + 1.75);
      // dig two columns
      game.step(STEP, { move: 0, jump: false, slot: -1, dig: true, place: false, mouse: { x: (x) * 24 - game.camera.x + 12, y: y * 24 - game.camera.y + 12 }, placeLamp: false, pickup: false });
      game.step(STEP, { move: 0, jump: false, slot: -1, dig: true, place: false, mouse: { x: (x+1) * 24 - game.camera.x + 12, y: y * 24 - game.camera.y + 12 }, placeLamp: false, pickup: false });
      play(game, 0.25, {});
    }
    // carve a niche beside the shaft and set a lamp into it
    const px = Math.floor(game.player.x);
    const py = Math.floor(game.player.y + 0.9);
    const nx = px + 2;
    game.step(STEP, { move: 0, jump: false, slot: -1, dig: true, place: false, mouse: { x: nx * 24 - game.camera.x + 12, y: py * 24 - game.camera.y + 12 }, placeLamp: false, pickup: false });
    game.step(STEP, { move: 0, jump: false, slot: 3, dig: false, place: false, mouse: { x: nx * 24 - game.camera.x + 12, y: py * 24 - game.camera.y + 12 }, placeLamp: true, pickup: false });
    // set a stone block above the lamp, with the stone slot selected
    game.step(STEP, { move: 0, jump: false, slot: 1, dig: true, place: false, mouse: { x: nx * 24 - game.camera.x + 12, y: (py - 1) * 24 - game.camera.y + 12 }, placeLamp: false, pickup: false });
    game.step(STEP, { move: 0, jump: false, slot: 1, dig: false, place: true, mouse: { x: nx * 24 - game.camera.x + 12, y: (py - 1) * 24 - game.camera.y + 12 }, placeLamp: false, pickup: false });
    play(game, 1.5, {});
    game.selectedSlot = 1;
    game.message = 'Placed stone';
    game.messageTimer = 0.8;
    return;
  }
  if (name === 'moss') {
    // wait for moss growth
    play(game, 4.0, {});
  }
  if (name === 'return') {
    // just play
    play(game, 1.0, {});
  }
}
