// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s steps and the
// renderer paints what is there. Title, play, paused, lost and result screens.
import { BEST_CORE_TIME_KEY, BEST_DEEPEST_KEY, CHECKPOINT_KEY, MAX_FRAME, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_RESULT, MODE_TITLE, resetGame, stepGame } from './game.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
// A build made with `node main.ts --seed <n>` bakes its seed into a meta tag; the URL still wins.
const buildSeed = Number.parseInt(document.querySelector('meta[name="game-seed"]')?.content ?? '', 10);
const seed = Number.isInteger(seedParam)
  ? seedParam
  : Number.isInteger(buildSeed)
    ? buildSeed
    : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
game.reset = () => resetGame(game);
game.step = (dt, controls) => stepGame(game, dt, controls);
const renderer = createRenderer(canvas);

function readBest() { try { return Number.parseInt(window.localStorage.getItem(BEST_DEEPEST_KEY) ?? '0', 10) || 0; } catch { return 0; } }
function readBestCoreTime() { try { return Number.parseInt(window.localStorage.getItem(BEST_CORE_TIME_KEY) ?? '0', 10) || 0; } catch { return 0; } }
function writeBests() { try { window.localStorage.setItem(BEST_DEEPEST_KEY, String(game.bestDeepest)); window.localStorage.setItem(BEST_CORE_TIME_KEY, String(game.bestCoreTime)); } catch {} }

game.bestDeepest = readBest();
game.bestCoreTime = readBestCoreTime();
try { const cp = JSON.parse(window.localStorage.getItem(CHECKPOINT_KEY) || 'null'); if (cp) game.checkpoint = cp; } catch {}

function finishRun() {
  if (game.maxDepth > game.bestDeepest) game.bestDeepest = game.maxDepth;
  if (game.coresBanked >= 3 && (game.bestCoreTime === 0 || game.time < game.bestCoreTime)) game.bestCoreTime = Math.floor(game.time);
  writeBests();
  try { if (game.checkpoint) window.localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(game.checkpoint)); } catch {}
}

function runShot(name) {
  stageShot(name, game);
  const mouse = { x: VIEW.width / 2 + 40, y: VIEW.height / 2 + 30 };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, game.bestDeepest);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function startRun() {
  resetGame(game);
  game.bestDeepest = readBest();
  game.bestCoreTime = readBestCoreTime();
  try { const cp = JSON.parse(window.localStorage.getItem(CHECKPOINT_KEY) || 'null'); if (cp) game.checkpoint = cp; } catch {}
  game.mode = MODE_PLAY;
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_RESTART) {
      startRun();
      input.takeClicks();
    } else if (actions & ACTION_CONFIRM && (game.mode === MODE_TITLE || game.mode === MODE_LOST)) {
      startRun();
      input.takeClicks();
    } else if (actions & ACTION_CONFIRM && game.mode === MODE_RESULT) {
      game.mode = MODE_TITLE;
      input.takeClicks();
    } else if (actions & ACTION_PAUSE && game.mode === MODE_PLAY) game.mode = MODE_PAUSED;
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && game.mode === MODE_PAUSED) game.mode = MODE_PLAY;
    while (accumulator >= STEP) {
      const clicks = input.takeClicks();
      const before = game.mode;
      stepGame(game, STEP, {
        move: input.move(),
        jump: input.jump(),
        slot: input.takeSlot(),
        dig: clicks.dig,
        place: clicks.place,
        mouse: input.mouse,
        placeLamp: input.placeLamp,
        pickup: input.pickup,
      });
      accumulator -= STEP;
      if (before === MODE_PLAY && game.mode !== MODE_PLAY && game.mode !== MODE_PAUSED) finishRun();
    }
    renderer.draw(game, input.mouse, game.bestDeepest);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === MODE_PLAY) game.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
