// PAPER CUP FINAL — entry point. Wires the paper diorama together:
// fixed-step match simulation, layered rendering (table, sky, cardboard
// stands, pitch sheet, standees, ball, HUD), screenshot staging, and the
// test hooks the playtest driver uses. The game itself is plain static
// files: no network, no libraries, no build step.

import { BALL, VIEW, makeRandom } from './config.js';
import { drawAimGuide, drawBall, giveBall, setWind, windBars } from './ball.js';
import { drawControlMarker, drawFigure } from './figures.js';
import { createInput } from './input.js';
import { clockText, createMatch, startMatch, updateMatch } from './match.js';
import { drawConfetti, drawScraps, paperTexture } from './paper.js';
import { drawGoals, drawPitch, drawSky, drawStands } from './pitch.js';
import { stageShot } from './shots.js';
import { drawBanner, drawBottomHud, drawChalkboard, drawFullTimePanel, drawOneTwoTag, drawPauseOverlay, drawTitlePanel, drawWindCard } from './ui.js';
import { isMuted, setMuted } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261208;
const state = createMatch(makeRandom(seed));
const input = createInput(canvas);

const shotName = params.get('shot');
if (shotName) stageShot(shotName, state);

const STEP = 1 / 60;
let accumulator = 0;
let lastTimestamp = performance.now();
let statusTick = 0;

function poseFor(player) {
  const celebrating = player.celebrateT > 0;
  const jump = celebrating ? Math.abs(Math.sin(state.time * 6 + player.id)) * 11 : 0;
  const dive = player.diveT > 0 ? player.diveDir * 1.18 * Math.min(1, (0.55 - player.diveT) * 5 + 0.4) : 0;
  // Lean into the run: tilt grows with horizontal speed, capped so the
  // standee never looks like it is falling off its paper tab.
  const lean = player.moving ? Math.max(-0.13, Math.min(0.13, player.vx * 0.00045)) : 0;
  return {
    moving: player.moving,
    runPhase: player.runPhase,
    facing: player.facing,
    jump,
    dive,
    lean,
    celebrate: celebrating,
  };
}

function render() {
  ctx.drawImage(paperTexture(), 0, 0);
  drawSky(ctx, state.time, state.wind);
  drawStands(ctx, state.time, state.wind.strength, state.hype);
  drawPitch(ctx);
  drawGoals(ctx);

  // The wind-bent aim curve while a shot is charging (or staged).
  const controlled = state.players.find((p) => p.id === state.controlledId);
  const aim = state.aimOverride || input.mouse;
  if (state.charge !== null && state.ball.ownerId === state.controlledId && state.phase === 'play') {
    drawAimGuide(ctx, state.ball, state.wind, aim.x, aim.y, Math.max(state.charge, 0.25));
  }

  // Standees and ball share one depth sort so overlaps feel physical.
  const drawables = state.players.map((player) => ({ y: player.y, kind: 'player', player }));
  drawables.push({ y: state.ball.y, kind: 'ball' });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) {
    if (item.kind === 'ball') drawBall(ctx, state.ball);
    else drawFigure(ctx, item.player, poseFor(item.player));
  }
  if (controlled && state.phase === 'play') drawControlMarker(ctx, controlled, state.time);
  drawOneTwoTag(ctx, state);

  drawScraps(ctx, state.scraps, state.wind);
  drawConfetti(ctx, state.confetti);

  drawChalkboard(ctx, state);
  drawWindCard(ctx, state, state.time);
  drawBottomHud(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') drawTitlePanel(ctx, state, state.time);
  if (state.phase === 'fulltime') drawFullTimePanel(ctx, state);
  if (state.paused) drawPauseOverlay(ctx);
}

function frame(now) {
  const elapsed = Math.min((now - lastTimestamp) / 1000, 0.25);
  lastTimestamp = now;
  if (!state.frozen) {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      if (input.consume('mute')) setMuted(!isMuted());
      updateMatch(state, STEP, input);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
  }
  render();

  statusTick += 1;
  if (statusTick % 90 === 0 && statusLine) {
    statusLine.textContent = `Crimson ${state.score.home}, Indigo ${state.score.away}, clock ${clockText(state)}, wind ${windBars(state.wind)} of 5.`;
  }
  window.__ready = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// ------------------------------------------------------------ test hooks

function gameStateSnapshot() {
  const controlled = state.players.find((p) => p.id === state.controlledId) || null;
  return {
    phase: state.phase,
    half: state.half,
    clock: state.clock,
    clockText: clockText(state),
    score: { home: state.score.home, away: state.score.away },
    scoreHome: state.score.home,
    scoreAway: state.score.away,
    wind: { dir: state.wind.angle, strength: state.wind.strength, bars: windBars(state.wind), stage: state.wind.stage },
    player: controlled
      ? { id: controlled.id, x: controlled.x, y: controlled.y, stamina: controlled.stamina, team: controlled.team }
      : null,
    stamina: controlled ? controlled.stamina : 1,
    ball: {
      x: state.ball.x,
      y: state.ball.y,
      z: state.ball.z,
      vx: state.ball.vx,
      vy: state.ball.vy,
      radius: BALL.radius,
      trailLength: state.ball.trail.length,
      ownerId: state.ball.ownerId,
      ownerTeam: state.ball.ownerTeam,
      flightKind: state.ball.flightKind,
    },
    players: state.players.map((p) => ({
      id: p.id, team: p.team, role: p.role, num: p.num, isKeeper: p.isKeeper,
      x: p.x, y: p.y, stamina: p.stamina, moving: p.moving, supportRunT: p.supportRunT || 0,
    })),
    controlledId: state.controlledId,
    charge: state.charge,
    combo: state.combo ? state.combo.count : 0,
    comboTeam: state.combo ? state.combo.team : null,
    hype: state.hype,
    oneTwoT: state.oneTwoT,
    stats: state.stats,
    result: state.result,
    paused: state.paused,
  };
}

window.__gameState = gameStateSnapshot;
window.__test = {
  toScreen(x, y) {
    return { x, y };
  },
  startMatch() {
    startMatch(state);
  },
  setWind(degrees, strength) {
    setWind(state.wind, (degrees * Math.PI) / 180, strength);
  },
  setWindRad(radians, strength) {
    setWind(state.wind, radians, strength);
  },
  releaseWind() {
    state.wind.forced = false;
    state.wind.stage = 'calm';
    state.wind.stageT = 0;
  },
  setHype(value) {
    state.hype = Math.max(0, Math.min(1, value));
  },
  fastForward(seconds) {
    state.clock += seconds;
  },
  setClock(seconds) {
    state.clock = seconds;
  },
  setScore(home, away) {
    state.score = { home, away };
  },
  setHalf(half) {
    state.half = half;
  },
  /** Put the Crimson forward in a shooting position with the ball. */
  setUpAttack() {
    if (state.phase !== 'play') startMatch(state);
    state.phase = 'play';
    const forward = state.players.find((p) => p.team === 'home' && p.role === 'FW');
    forward.x = 960;
    forward.y = 400;
    forward.facing = 1;
    giveBall(state.ball, forward);
    state.controlledId = forward.id;
  },
};
