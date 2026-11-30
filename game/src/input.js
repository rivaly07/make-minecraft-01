// Input: movement, jump, dig, place, lamp, pickup, pause, confirm, restart, slot selection.
//
// Keys are declared once in the maps below, so WASD and the arrow keys are aliases of the same
// movement and jump actions, and every action key (P, R, Enter) is handled in one place.
// Physical keys are matched through e.key, which keeps the layout readable for both cases.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const MOVE_LEFT = new Set(['a', 'A', 'ArrowLeft']);
const MOVE_RIGHT = new Set(['d', 'D', 'ArrowRight']);
const JUMP = new Set([' ', 'ArrowUp', 'w', 'W']);
const ACTION_KEYS = new Map([
  ['Enter', ACTION_CONFIRM],
  ['p', ACTION_PAUSE],
  ['P', ACTION_PAUSE],
  ['Escape', ACTION_PAUSE],
  ['r', ACTION_RESTART],
  ['R', ACTION_RESTART],
]);
const SLOT_KEYS = new Map([['1', 0], ['2', 1], ['3', 2], ['4', 3]]);
const PLACE_LAMP = new Set(['l', 'L']);
const PICKUP = new Set(['e', 'E', 'q', 'Q']);

const isGameKey = (key) => MOVE_LEFT.has(key) || MOVE_RIGHT.has(key) || JUMP.has(key)
  || ACTION_KEYS.has(key) || SLOT_KEYS.has(key) || PLACE_LAMP.has(key) || PICKUP.has(key);

export function createInput(canvas, view) {
  const state = {
    keys: new Set(),
    mouse: { x: view.width / 2, y: view.height / 2 },
    clicks: { dig: false, place: false },
    actions: 0,
    slotPending: -1,
  };

  window.addEventListener('keydown', (e) => {
    state.keys.add(e.key);
    // Held keys must not repeat actions: a repeating P would toggle pause on and off.
    if (e.repeat) return;
    const action = ACTION_KEYS.get(e.key);
    if (action !== undefined) state.actions |= action;
    const slot = SLOT_KEYS.get(e.key);
    if (slot !== undefined) state.slotPending = slot;
    // Only swallow keys the mine actually uses, so browser shortcuts and focus keys still work.
    if (isGameKey(e.key)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    state.keys.delete(e.key);
  });
  // A lost window must not leave a key or button stuck down.
  window.addEventListener('blur', () => {
    state.keys.clear();
    state.clicks.dig = false;
    state.clicks.place = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = view.width / rect.width;
    const sy = view.height / rect.height;
    state.mouse.x = (e.clientX - rect.left) * sx;
    state.mouse.y = (e.clientY - rect.top) * sy;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) state.clicks.dig = true;
    if (e.button === 2) state.clicks.place = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    move() {
      const left = [...state.keys].some((k) => MOVE_LEFT.has(k));
      const right = [...state.keys].some((k) => MOVE_RIGHT.has(k));
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() { return [...state.keys].some((k) => JUMP.has(k)); },
    takeActions() { const a = state.actions; state.actions = 0; return a; },
    takeClicks() { const c = { ...state.clicks }; state.clicks.dig = false; state.clicks.place = false; return c; },
    takeSlot() { const s = state.slotPending; state.slotPending = -1; return s; },
    get mouse() { return state.mouse; },
    get placeLamp() { return [...state.keys].some((k) => PLACE_LAMP.has(k)); },
    get pickup() { return [...state.keys].some((k) => PICKUP.has(k)); },
  };
}
