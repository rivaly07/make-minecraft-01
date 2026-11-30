// Input: movement, jump, dig, place, lamp, pickup, pause, confirm, slot selection.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, view) {
  const state = {
    keys: new Set(),
    mouse: { x: view.width / 2, y: view.height / 2 },
    clicks: { dig: false, place: false },
    actions: 0,
    slotPending: -1,
    move: 0,
    jumpHeld: false,
  };
  const keyMap = (k) => {
    if (k === 'a' || k === 'A' || k === 'ArrowLeft') return -1;
    if (k === 'd' || k === 'D' || k === 'ArrowRight') return 1;
    return 0;
  };
  window.addEventListener('keydown', (e) => {
    state.keys.add(e.key);
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { if (!state.jumpHeld) { state.jumpHeld = true; } }
    if (e.key === 'Enter') state.actions |= ACTION_CONFIRM;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') state.actions |= ACTION_PAUSE;
    if (e.key >= '1' && e.key <= '4') state.slotPending = Number(e.key) - 1;
    e.preventDefault?.();
  });
  window.addEventListener('keyup', (e) => {
    state.keys.delete(e.key);
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') state.jumpHeld = false;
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
      let m = 0;
      for (const k of state.keys) { const v = keyMap(k); if (v !== 0) m = v; }
      // combine
      let left = state.keys.has('a') || state.keys.has('A') || state.keys.has('ArrowLeft');
      let right = state.keys.has('d') || state.keys.has('D') || state.keys.has('ArrowRight');
      m = (right ? 1 : 0) - (left ? 1 : 0);
      state.move = m;
      return m;
    },
    jump() { return state.keys.has(' ') || state.keys.has('ArrowUp') || state.keys.has('w') || state.keys.has('W'); },
    takeActions() { const a = state.actions; state.actions = 0; return a; },
    takeClicks() { const c = { ...state.clicks }; state.clicks.dig = false; state.clicks.place = false; return c; },
    takeSlot() { const s = state.slotPending; state.slotPending = -1; return s; },
    get mouse() { return state.mouse; },
    get placeLamp() { return state.keys.has('l') || state.keys.has('L'); },
    get pickup() { return state.keys.has('e') || state.keys.has('E') || state.keys.has('q') || state.keys.has('Q'); },
  };
}
