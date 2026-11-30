// The screenshot scenes behind ?shot=... Each starts a fresh world from the seed.
import { STEP } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE } from './game.js';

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
    return;
  }
  game.mode = MODE_PLAY;
  play(game, 0.5, {});
  if (name === 'build' || name === 'moss' || name === 'return') {
    // dig a short shaft
    for (let i = 0; i < 6; i += 1) {
      const x = Math.floor(game.player.x + 0.35);
      const y = Math.floor(game.player.y + 1.75);
      // dig two columns
      game.step(STEP, { move: 0, jump: false, slot: -1, dig: true, place: false, mouse: { x: (x) * 24 - game.camera.x + 12, y: y * 24 - game.camera.y + 12 }, placeLamp: false, pickup: false });
      game.step(STEP, { move: 0, jump: false, slot: -1, dig: true, place: false, mouse: { x: (x+1) * 24 - game.camera.x + 12, y: y * 24 - game.camera.y + 12 }, placeLamp: false, pickup: false });
      play(game, 0.25, {});
    }
    // place a lamp
    const lx = Math.floor(game.player.x + 0.35);
    const ly = Math.floor(game.player.y - 0.5);
    game.step(STEP, { move: 0, jump: false, slot: 3, dig: false, place: false, mouse: { x: lx * 24 - game.camera.x + 12, y: ly * 24 - game.camera.y + 12 }, placeLamp: true, pickup: false });
    play(game, 2.0, {});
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
