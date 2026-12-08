// Deterministic screenshot staging behind ?shot=cover|attack|goal|end.
// Each scene arranges the real entities into a composed paper-diorama
// moment and freezes the frame, so the four dossier screenshots always
// show the same readable story: kickoff, a wind-bent attack, a goal,
// and full time.

import { PITCH } from './config.js';
import { giveBall, setWind } from './ball.js';
import { resetFormation } from './players.js';
import { burstConfetti, updateConfetti, updateScraps } from './paper.js';

function place(state, team, num, x, y, extras = {}) {
  const player = state.players.find((p) => p.team === team && p.num === num);
  player.x = x;
  player.y = y;
  Object.assign(player, extras);
  return player;
}

function settleScraps(state, steps) {
  for (let i = 0; i < steps; i += 1) updateScraps(state.scraps, state.wind, 1 / 30, state.time + i / 30);
}

/** Seed a curved paper ribbon behind the ball for a staged frame. */
function seedTrail(state, fromX, fromY, bend) {
  state.ball.trail.length = 0;
  const steps = 16;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = fromX + (state.ball.x - fromX) * t;
    const y = fromY + (state.ball.y - fromY) * t + Math.sin(t * Math.PI) * bend;
    state.ball.trail.push({ x, y, z: 0, age: (1 - t) * 0.6 });
  }
}

export function stageShot(name, state) {
  state.frozen = true;
  state.time = 2.3;
  state.paused = false;

  if (name === 'attack') {
    resetFormation(state.players, 'home');
    state.phase = 'play';
    state.half = 2;
    state.clock = 24;
    state.score = { home: 1, away: 0 };
    state.stats = {
      passesCompleted: 7,
      tackles: { home: 2, away: 2 },
      shots: { home: 2, away: 1 },
      saves: { home: 1, away: 1 },
    };
    setWind(state.wind, 0.85, 0.62);
    // A live one-two moment: the forward leans into his sprint, the
    // midfielder who laid the ball off is mid support-run, the keeper
    // is already stretching toward the top corner, and the HUD shows
    // COMBO x3 with the hype bar high and the shot meter charged.
    const forward = place(state, 'home', 9, 884, 374, { stamina: 0.66, moving: true, runPhase: 2.4, facing: 1, vx: 252, vy: -28 });
    const midfielder = place(state, 'home', 8, 762, 302, { moving: true, runPhase: 4.2, facing: 1, vx: 218, vy: 40, supportRunT: 1.5, supportX: 950, supportY: 282 });
    place(state, 'home', 4, 548, 252, { facing: 1, moving: true, runPhase: 0.8, vx: 90 });
    place(state, 'home', 5, 566, 492, { facing: 1 });
    place(state, 'home', 1, 98, 400, { facing: 1 });
    place(state, 'away', 1, 1172, 398, { facing: -1, diveT: 0.3, diveDir: -1 });
    place(state, 'away', 4, 1048, 472, { facing: -1, moving: true, runPhase: 2.2, vx: -160 });
    place(state, 'away', 5, 1022, 292, { facing: -1, moving: true, runPhase: 4.0, vx: -180 });
    place(state, 'away', 8, 928, 238, { facing: -1, moving: true, runPhase: 1.6, vx: -120 });
    place(state, 'away', 9, 712, 442, { facing: -1 });
    giveBall(state.ball, forward);
    seedTrail(state, 792, 428, 26);
    state.controlledId = forward.id;
    state.charge = 0.72;
    state.combo = { count: 3, team: 'home', lastKickerId: midfielder.id, lastReceiverId: forward.id };
    state.comboFlashT = 0.5;
    state.oneTwoT = 1.2;
    state.hype = 0.88;
    state.aimOverride = { x: PITCH.right - 6, y: 350 };
    state.banner = null;
    settleScraps(state, 40);
    return;
  }

  if (name === 'goal') {
    resetFormation(state.players, 'home');
    state.phase = 'goal';
    state.phaseT = 0.6;
    state.half = 2;
    state.clock = 41;
    state.score = { home: 2, away: 0 };
    state.stats = {
      passesCompleted: 11,
      tackles: { home: 3, away: 3 },
      shots: { home: 4, away: 2 },
      saves: { home: 1, away: 2 },
    };
    state.lastScorer = 'home';
    setWind(state.wind, -0.4, 0.35);
    place(state, 'home', 9, 1076, 356, { celebrateT: 2.0, facing: 1 });
    place(state, 'home', 8, 972, 436, { celebrateT: 2.0, facing: 1 });
    place(state, 'home', 4, 620, 300, { celebrateT: 1.4, facing: 1 });
    place(state, 'home', 5, 640, 500, { celebrateT: 1.4, facing: 1 });
    place(state, 'home', 1, 98, 402, { celebrateT: 1.2, facing: 1 });
    place(state, 'away', 1, 1178, 436, { diveT: 0.5, diveDir: 1, facing: -1 });
    place(state, 'away', 5, 1006, 302, { facing: -1 });
    place(state, 'away', 4, 1030, 492, { facing: -1 });
    place(state, 'away', 8, 884, 262, { facing: -1 });
    place(state, 'away', 9, 742, 452, { facing: -1 });
    state.ball.ownerId = null;
    state.ball.ownerTeam = null;
    state.ball.flightKind = 'shot';
    state.ball.x = PITCH.right + 16;
    state.ball.y = 386;
    state.ball.z = 7;
    state.ball.vx = 40;
    state.ball.vy = 0;
    seedTrail(state, 1064, 348, 30);
    state.hype = 1;
    state.combo = { count: 0, team: null, lastKickerId: null, lastReceiverId: null };
    state.controlledId = state.players.find((p) => p.team === 'home' && p.num === 9).id;
    state.charge = null;
    state.banner = { title: 'GOAL!', sub: 'CRIMSON SCORE!', t: 0.6, duration: 2.4 };
    burstConfetti(state.confetti, PITCH.right - 10, PITCH.centerY, 150, state.rand, 1.25);
    burstConfetti(state.confetti, PITCH.centerX, PITCH.centerY - 60, 60, state.rand, 0.8);
    for (let i = 0; i < 14; i += 1) updateConfetti(state.confetti, state.wind, 1 / 30);
    settleScraps(state, 30);
    return;
  }

  if (name === 'end') {
    resetFormation(state.players, 'home');
    state.phase = 'fulltime';
    state.phaseT = 1.2;
    state.half = 2;
    state.clock = 60;
    state.score = { home: 2, away: 1 };
    state.result = { winner: 'home', home: 2, away: 1 };
    setWind(state.wind, 0.3, 0.22);
    state.stats = {
      passesCompleted: 14,
      tackles: { home: 4, away: 3 },
      shots: { home: 6, away: 4 },
      saves: { home: 2, away: 3 },
    };
    place(state, 'home', 9, 952, 352, { celebrateT: 1.0, facing: 1 });
    place(state, 'home', 8, 298, 452, { celebrateT: 1.0, facing: 1 });
    place(state, 'home', 4, 272, 286, { facing: 1 });
    place(state, 'home', 5, 330, 522, { facing: 1 });
    place(state, 'home', 1, 104, 400, { facing: 1 });
    place(state, 'away', 9, 986, 482, { facing: -1 });
    place(state, 'away', 8, 1014, 292, { facing: -1 });
    place(state, 'away', 4, 1078, 368, { facing: -1 });
    place(state, 'away', 5, 1052, 512, { facing: -1 });
    place(state, 'away', 1, 1176, 402, { facing: -1 });
    const forward = state.players.find((p) => p.team === 'home' && p.num === 9);
    giveBall(state.ball, forward);
    state.hype = 0.65;
    state.controlledId = forward.id;
    state.charge = null;
    state.banner = null;
    burstConfetti(state.confetti, PITCH.centerX, PITCH.centerY - 40, 90, state.rand, 1.0);
    for (let i = 0; i < 40; i += 1) updateConfetti(state.confetti, state.wind, 1 / 30);
    settleScraps(state, 30);
    return;
  }

  // Cover: the kickoff formation with a strong visible gust.
  resetFormation(state.players, 'home');
  state.phase = 'kickoff';
  state.phaseT = 0.5;
  state.half = 1;
  state.clock = 0;
  state.score = { home: 0, away: 0 };
  setWind(state.wind, 0.5, 0.8);
  state.hype = 0.42;
  const forward = state.players.find((p) => p.team === 'home' && p.role === 'FW');
  forward.moving = true;
  forward.runPhase = 1.1;
  forward.vx = 70;
  const awayForward = state.players.find((p) => p.team === 'away' && p.role === 'FW');
  awayForward.moving = true;
  awayForward.runPhase = 3.4;
  awayForward.vx = -60;
  giveBall(state.ball, forward);
  state.controlledId = forward.id;
  state.charge = null;
  state.banner = { title: 'KICK OFF', sub: 'CRIMSON TO KICK OFF', t: 0.5, duration: 1.0 };
  settleScraps(state, 50);
}
