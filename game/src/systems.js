// Visible match systems layered on the paper soccer: a passing COMBO
// counter that climbs with every consecutive completed pass, the ONE-TWO
// wall-pass (the passer sprints into space after laying the ball off, and
// a return pass to him flashes the label), and the crowd HYPE meter that
// rises on shots, saves and goals and makes the cardboard stands bounce.

import { PITCH, clamp } from './config.js';

/** Fresh combo/hype fields for a new match state. */
export function createSystems() {
  return {
    combo: { count: 0, team: null, lastKickerId: null, lastReceiverId: null },
    comboFlashT: 0,
    oneTwoT: 0,
    hype: 0.25,
  };
}

export function addHype(state, amount) {
  state.hype = clamp(state.hype + amount, 0, 1);
}

/** A passing streak ends whenever possession is broken. */
export function resetCombo(state) {
  state.combo.count = 0;
  state.combo.team = null;
  state.combo.lastKickerId = null;
  state.combo.lastReceiverId = null;
}

/**
 * Register a completed pass: the combo climbs while the same team keeps
 * the ball, the passer makes an automatic support run into space (the
 * first half of a one-two), and a return pass to the previous passer
 * completes the wall-pass and flashes ONE-TWO.
 */
export function registerPass(state, team, kickerId, receiverId) {
  const combo = state.combo;
  const wallReturn = combo.team === team
    && combo.count >= 1
    && combo.lastKickerId === receiverId
    && combo.lastReceiverId === kickerId;
  if (combo.team === team) combo.count = Math.min(combo.count + 1, 9);
  else {
    combo.team = team;
    combo.count = 1;
  }
  combo.lastKickerId = kickerId;
  combo.lastReceiverId = receiverId;
  state.comboFlashT = 0.6;
  if (wallReturn) {
    state.oneTwoT = 1.4;
    addHype(state, 0.12);
  }
  if (combo.count >= 3) addHype(state, 0.04);

  // One-two support run: after laying the ball off, the passer sprints
  // ahead into the open lane so the return pass has somewhere to go.
  const passer = state.players.find((p) => p.id === kickerId);
  const receiver = state.players.find((p) => p.id === receiverId);
  if (passer && receiver && !passer.isKeeper) {
    const dir = team === 'home' ? 1 : -1;
    passer.supportRunT = 1.8;
    passer.supportX = clamp(receiver.x + dir * 98, PITCH.left + 26, PITCH.right - 26);
    passer.supportY = clamp(receiver.y + (passer.y < receiver.y ? -80 : 80), PITCH.top + 28, PITCH.bottom - 28);
  }
}

/** Hype cools slowly; flashes and support runs tick down. */
export function updateSystems(state, dt) {
  state.hype = clamp(state.hype - 0.018 * dt, 0, 1);
  if (state.oneTwoT > 0) state.oneTwoT -= dt;
  if (state.comboFlashT > 0) state.comboFlashT -= dt;
  for (const player of state.players) {
    if (player.supportRunT > 0) player.supportRunT -= dt;
  }
}
