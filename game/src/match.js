// Match orchestration: phases (title, kickoff, play, goal, restart,
// halftime, full time), the clock, goals and outs, ball possession, and
// everything the human's controlled standee can do — dribble, pass,
// through-ball, charged shots bent by the wind, tackles and switching.

import { BALL, GOAL, MATCH, PITCH, PLAYER, clamp, distance } from './config.js';
import { createBall, createWind, giveBall, kickBall, stepBallPhysics, updateWind } from './ball.js';
import { clampToPitch, createPlayers, moveByDirection, nearestPlayer, playerById, resetFormation, updateStamina } from './players.js';
import { updateAI } from './ai.js';
import { burstConfetti, createScraps, updateConfetti, updateScraps } from './paper.js';
import { playGoal, playKick, playPost, playTackle, playWhistle, setCrowdLevel } from './audio.js';
import { addHype, createSystems, registerPass, resetCombo, updateSystems } from './systems.js';

export function createMatch(rand) {
  const state = {
    rand,
    players: createPlayers(),
    ball: createBall(),
    wind: createWind(),
    phase: 'title',
    phaseT: 0,
    half: 1,
    clock: 0,               // seconds elapsed in the current half
    score: { home: 0, away: 0 },
    controlledId: null,
    charge: null,           // shot charge 0..1 while Space is held
    banner: null,
    paused: false,
    time: 0,
    confetti: [],
    scraps: createScraps(rand),
    events: [],
    stats: {
      passesCompleted: 0,
      tackles: { home: 0, away: 0 },
      shots: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
    },
    result: null,
    lastScorer: null,
    kickoffTeam: 'home',
    frozen: false,          // screenshot staging holds one frame still
    ...createSystems(),     // combo counter, one-two flash, crowd hype
  };
  resetFormation(state.players, 'home');
  const forward = state.players.find((p) => p.team === 'home' && p.role === 'FW');
  giveBall(state.ball, forward);
  state.controlledId = forward.id;
  return state;
}

function setBanner(state, title, sub, duration = 1.6) {
  state.banner = { title, sub, t: 0, duration };
}

export function startMatch(state) {
  state.score = { home: 0, away: 0 };
  state.half = 1;
  state.clock = 0;
  state.result = null;
  state.lastScorer = null;
  state.stats = {
    passesCompleted: 0,
    tackles: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    saves: { home: 0, away: 0 },
  };
  state.confetti.length = 0;
  resetCombo(state);
  state.hype = 0.25;
  state.oneTwoT = 0;
  beginKickoff(state, 'home', 'KICK OFF');
}

function beginKickoff(state, team, title) {
  resetCombo(state);
  state.kickoffTeam = team;
  resetFormation(state.players, team);
  const forward = state.players.find((p) => p.team === team && p.role === 'FW');
  giveBall(state.ball, forward);
  state.ball.kickerId = null;
  state.controlledId = team === 'home'
    ? forward.id
    : nearestPlayer(state.players, PITCH.centerX, PITCH.centerY, (p) => p.team === 'home' && !p.isKeeper).id;
  state.charge = null;
  state.phase = 'kickoff';
  state.phaseT = 0;
  setBanner(state, title, team === 'home' ? 'CRIMSON TO KICK OFF' : 'INDIGO TO KICK OFF', MATCH.kickoffPause);
}

function controlledPlayer(state) {
  return playerById(state.players, state.controlledId);
}

/** Keep control sensible: the Crimson carrier, or the nearest chaser. */
function ensureControl(state, switchPressed) {
  const owner = playerById(state.players, state.ball.ownerId);
  if (owner && owner.team === 'home') {
    state.controlledId = owner.id;
    return;
  }
  const current = controlledPlayer(state);
  if (switchPressed || !current || current.isKeeper) {
    const candidates = state.players
      .filter((p) => p.team === 'home' && !p.isKeeper)
      .sort((a, b) => distance(a.x, a.y, state.ball.x, state.ball.y) - distance(b.x, b.y, state.ball.x, state.ball.y));
    const next = switchPressed && current && candidates[0] && candidates[0].id === current.id
      ? candidates[1] || candidates[0]
      : candidates[0];
    if (next) state.controlledId = next.id;
  }
}

/** Human actions for the controlled standee during open play. */
function updateHuman(state, dt, input) {
  const player = controlledPlayer(state);
  if (!player) return;
  const ball = state.ball;
  const hasBall = ball.ownerId === player.id;

  const dir = input.direction();
  const sprinting = moveByDirection(player, dir.x, dir.y, dt, input.sprinting());
  updateStamina(player, sprinting, dt);
  clampToPitch(player);

  if (hasBall) {
    if (input.consume('pass')) {
      // Pass to the team-mate nearest the aim point, led slightly.
      const mates = state.players.filter((p) => p.team === 'home' && p.id !== player.id);
      mates.sort((a, b) => distance(a.x, a.y, input.mouse.x, input.mouse.y) - distance(b.x, b.y, input.mouse.x, input.mouse.y));
      const mate = mates[0];
      if (mate) {
        const leadX = mate.x + mate.vx * 0.22;
        const leadY = mate.y + mate.vy * 0.22;
        const dist = distance(ball.x, ball.y, leadX, leadY);
        kickBall(ball, player, leadX - ball.x, leadY - ball.y, clamp(dist * 3.0, 440, BALL.passSpeed + 170), 0, 'pass', mate.id);
        ball.kickerId = player.id;
        playKick(0.4);
      }
      state.charge = null;
    } else if (input.consume('through')) {
      // Through-ball into the space the mouse points at.
      const mates = state.players.filter((p) => p.team === 'home' && p.id !== player.id && !p.isKeeper);
      mates.sort((a, b) => distance(a.x, a.y, input.mouse.x, input.mouse.y) - distance(b.x, b.y, input.mouse.x, input.mouse.y));
      const mate = mates[0];
      kickBall(ball, player, input.mouse.x - ball.x, input.mouse.y - ball.y, BALL.throughSpeed, 0, 'through', mate ? mate.id : null);
      ball.kickerId = player.id;
      playKick(0.5);
      state.charge = null;
    }

    if (input.shotHeld) {
      state.charge = clamp((state.charge || 0) + dt / 0.85, 0, 1);
    }
    if (input.consumeShotRelease() && state.charge !== null) {
      const charge = Math.max(state.charge, 0.25);
      const speed = BALL.shotSpeedMin + (BALL.shotSpeedMax - BALL.shotSpeedMin) * charge;
      kickBall(ball, player, input.mouse.x - ball.x, input.mouse.y - ball.y, speed, BALL.shotLoft * charge, 'shot');
      ball.kickerId = player.id;
      state.stats.shots.home += 1;
      addHype(state, 0.22);   // the stands rise for a shot
      resetCombo(state);
      playKick(0.4 + charge * 0.6);
      state.charge = null;
    }
  } else {
    state.charge = null;
    input.consume('pass');
    input.consume('through');
    input.consumeShotRelease();

    if (input.consume('tackle') && player.tackleCooldown <= 0) {
      player.tackleCooldown = PLAYER.tackleCooldown;
      playTackle();
      const owner = playerById(state.players, ball.ownerId);
      if (owner && owner.team === 'away') {
        const d = distance(player.x, player.y, owner.x, owner.y);
        if (d < PLAYER.tackleRange + 8) {
          giveBall(ball, player);
          state.stats.tackles.home += 1;
          addHype(state, 0.08);
          resetCombo(state);
          owner.kickCooldown = 0.35;
          state.events.push({ type: 'tackle', team: 'home' });
        }
      } else if (!owner) {
        // A sliding poke at a loose ball knocks it forward.
        if (distance(player.x, player.y, ball.x, ball.y) < PLAYER.tackleRange) {
          kickBall(ball, player, player.facing, 0, 240, 0, 'loose');
          ball.kickerId = player.id;
        }
      }
    }
  }
}

/** Ball possession: pickups, interceptions, blocks and keeper saves. */
function updatePossession(state) {
  const ball = state.ball;
  if (ball.ownerId !== null) {
    const owner = playerById(state.players, ball.ownerId);
    if (owner) {
      const speed = Math.hypot(owner.vx, owner.vy);
      const dirX = speed > 10 ? owner.vx / speed : owner.facing;
      const dirY = speed > 10 ? owner.vy / speed : 0;
      ball.x = owner.x + dirX * PLAYER.dribbleOffset;
      ball.y = owner.y + dirY * PLAYER.dribbleOffset - 2;
      ball.z = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      // A sprinting carrier drags a paper ribbon behind the ball.
      if (speed > 190) {
        const last = ball.trail[ball.trail.length - 1];
        if (!last || Math.hypot(ball.x - last.x, ball.y - last.y) > 13) {
          ball.trail.push({ x: ball.x, y: ball.y, z: 0, age: 0 });
          if (ball.trail.length > 34) ball.trail.shift();
        }
      }
      for (let i = ball.trail.length - 1; i >= 0; i -= 1) {
        ball.trail[i].age += 1 / 60;
        if (ball.trail[i].age > 0.7) ball.trail.splice(i, 1);
      }
    }
    return;
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  const sorted = [...state.players].sort(
    (a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y),
  );
  for (const player of sorted) {
    const d = distance(player.x, player.y - 4, ball.x, ball.y);
    let reach = player.isKeeper && ball.flightKind === 'shot' ? 25 : PLAYER.pickupRadius + 4;
    // A fast pass is hard to intercept: opponents must be right on it,
    // while the intended receiver (and any team-mate) reads it cleanly.
    const isReceiverSide = player.team === ball.lastTouchTeam;
    if (speed > 250 && !isReceiverSide && ball.flightKind !== 'shot') reach = 13;
    if (d > reach || ball.z > 34) continue;
    if (player.id === ball.kickerId && player.kickCooldown > 0) continue;

    if (ball.flightKind === 'shot' && speed > 300) {
      if (player.isKeeper && player.team !== ball.lastTouchTeam) {
        // A save: the keeper parries the ball back into play.
        state.stats.saves[player.team] += 1;
        addHype(state, 0.3);   // a save lifts the whole cardboard bowl
        resetCombo(state);
        player.diveT = 0.5;
        player.diveDir = ball.y >= player.y ? 1 : -1;
        ball.vx = -ball.vx * 0.30;
        ball.vy = (ball.y >= player.y ? 1 : -1) * (140 + state.rand() * 120);
        ball.vz = 40;
        ball.flightKind = 'loose';
        ball.kickerId = null;
        state.events.push({ type: 'save', team: player.team });
        playPost();
        return;
      }
      if (player.team !== ball.lastTouchTeam && d < 17) {
        // Blocked by a defender's legs — only point-blank blocks count;
        // a shot struck past a defender a stride away flies on.
        ball.vx *= -0.25;
        ball.vy = (state.rand() - 0.5) * 220;
        ball.flightKind = 'loose';
        ball.kickerId = null;
        addHype(state, 0.12);
        resetCombo(state);
        state.events.push({ type: 'block', team: player.team });
        return;
      }
      if (player.team !== ball.lastTouchTeam) continue;   // too hot to catch cleanly
    }

    // Clean pickup. A completed pass is counted when a team-mate receives.
    if ((ball.flightKind === 'pass' || ball.flightKind === 'through')
      && player.team === ball.lastTouchTeam && player.id !== ball.kickerId) {
      if (player.team === 'home') state.stats.passesCompleted += 1;
      registerPass(state, player.team, ball.kickerId, player.id);
      state.events.push({ type: 'passComplete', team: player.team });
    }
    if (ball.flightKind === 'pass' && player.team !== ball.lastTouchTeam) {
      resetCombo(state);
      state.events.push({ type: 'interception', team: player.team });
    }
    giveBall(ball, player);
    return;
  }
}

function onGoal(state, scoringTeam) {
  addHype(state, 0.55);
  resetCombo(state);
  state.score[scoringTeam] += 1;
  state.lastScorer = scoringTeam;
  state.phase = 'goal';
  state.phaseT = 0;
  const goalSideX = scoringTeam === 'home' ? PITCH.right : PITCH.left;
  burstConfetti(state.confetti, goalSideX, PITCH.centerY, 150, state.rand, 1.3);
  burstConfetti(state.confetti, PITCH.centerX, PITCH.centerY - 60, 60, state.rand, 0.8);
  for (const player of state.players) {
    if (player.team === scoringTeam) player.celebrateT = MATCH.goalPause;
  }
  setBanner(state, 'GOAL!', scoringTeam === 'home' ? 'CRIMSON SCORE!' : 'INDIGO SCORE!', MATCH.goalPause);
  playGoal();
  playWhistle(false);
}

function onOut(state, kind, team, x, y) {
  resetCombo(state);
  state.phase = 'restart';
  state.phaseT = 0;
  const ball = state.ball;
  if (kind === 'goalkick') {
    const keeper = state.players.find((p) => p.team === team && p.isKeeper);
    giveBall(ball, keeper);
    setBanner(state, 'GOAL KICK', team === 'home' ? 'CRIMSON BALL' : 'INDIGO BALL', MATCH.restartPause);
  } else if (kind === 'corner') {
    const cornerX = x < PITCH.centerX ? PITCH.left + 16 : PITCH.right - 16;
    const cornerY = y < PITCH.centerY ? PITCH.top + 16 : PITCH.bottom - 16;
    const taker = nearestPlayer(state.players, cornerX, cornerY, (p) => p.team === team && !p.isKeeper);
    taker.x = cornerX;
    taker.y = cornerY;
    giveBall(ball, taker);
    setBanner(state, 'CORNER', team === 'home' ? 'CRIMSON CORNER' : 'INDIGO CORNER', MATCH.restartPause);
  } else {
    const taker = nearestPlayer(state.players, x, y, (p) => p.team === team && !p.isKeeper);
    taker.x = clamp(x, PITCH.left + 16, PITCH.right - 16);
    taker.y = clamp(y, PITCH.top + 14, PITCH.bottom - 14);
    giveBall(ball, taker);
    setBanner(state, 'THROW-IN', team === 'home' ? 'CRIMSON BALL' : 'INDIGO BALL', MATCH.restartPause);
  }
  state.ball.kickerId = null;
  playWhistle(false);
}

/** Goals, outs and the end of each half. */
function checkBoundaries(state) {
  const ball = state.ball;
  if (ball.ownerId !== null) return;
  const inMouth = Math.abs(ball.y - PITCH.centerY) < GOAL.mouthHalf && ball.z < 46;

  if (ball.x < PITCH.left - 4 || ball.x > PITCH.right + 4) {
    const leftEnd = ball.x < PITCH.left;
    if (inMouth) {
      onGoal(state, leftEnd ? 'away' : 'home');
      return;
    }
    // End line: the defending team at that end concedes a corner when
    // they touched it last, otherwise it is their goal kick.
    const defendingTeam = leftEnd ? 'home' : 'away';
    const attackingTeam = leftEnd ? 'away' : 'home';
    if (ball.lastTouchTeam === defendingTeam) onOut(state, 'corner', attackingTeam, ball.x, ball.y);
    else onOut(state, 'goalkick', defendingTeam, ball.x, ball.y);
    return;
  }
  if (ball.y < PITCH.top - 4 || ball.y > PITCH.bottom + 4) {
    const otherTeam = ball.lastTouchTeam === 'home' ? 'away' : 'home';
    onOut(state, 'throwin', otherTeam, ball.x, ball.y);
  }
}

function endHalf(state) {
  if (state.half === 1) {
    state.phase = 'halftime';
    state.phaseT = 0;
    setBanner(state, 'HALF TIME', `CRIMSON ${state.score.home} — ${state.score.away} INDIGO`, MATCH.halftimePause);
    playWhistle(true);
  } else {
    state.phase = 'fulltime';
    state.phaseT = 0;
    const { home, away } = state.score;
    state.result = {
      winner: home > away ? 'home' : away > home ? 'away' : 'draw',
      home,
      away,
    };
    burstConfetti(state.confetti, PITCH.centerX, PITCH.centerY - 40, 170, state.rand, 1.2);
    setBanner(state, 'FULL TIME', `CRIMSON ${home} — ${away} INDIGO`, 999);
    playWhistle(true);
  }
}

/** Advance the whole match by one fixed step. */
export function updateMatch(state, dt, input) {
  state.time += dt;
  state.events.length = 0;
  if (state.banner) state.banner.t += dt;

  if (input.consume('pause') && ['play', 'kickoff', 'restart'].includes(state.phase)) {
    state.paused = !state.paused;
  }
  if (state.paused) return;

  // Restart works from full time (and as a fresh start anywhere).
  if (input.consume('restart') && state.phase !== 'title') {
    startMatch(state);
    return;
  }

  updateWind(state.wind, dt, state.rand);
  setCrowdLevel(Math.min(1, state.wind.strength * 0.6 + state.hype * 0.6));
  updateScraps(state.scraps, state.wind, dt, state.time);
  updateConfetti(state.confetti, state.wind, dt);

  state.phaseT += dt;

  if (state.phase === 'title') {
    if (input.consume('confirm') || input.consume('pass')) startMatch(state);
    return;
  }

  if (state.phase === 'kickoff') {
    if (state.phaseT >= MATCH.kickoffPause) {
      state.phase = 'play';
      state.phaseT = 0;
      playWhistle(false);
    }
    return;
  }

  if (state.phase === 'goal') {
    // Scorers bounce on their paper tabs; the ball rests in the net.
    for (const player of state.players) {
      if (player.celebrateT > 0) player.celebrateT -= dt;
    }
    stepBallPhysics(state.ball, state.wind, dt);
    state.ball.x = clamp(state.ball.x, PITCH.left - GOAL.netDepth + 8, PITCH.right + GOAL.netDepth - 8);
    state.ball.y = clamp(state.ball.y, PITCH.centerY - GOAL.mouthHalf + 8, PITCH.centerY + GOAL.mouthHalf - 8);
    if (state.phaseT >= MATCH.goalPause) {
      beginKickoff(state, state.lastScorer === 'home' ? 'away' : 'home', 'KICK OFF');
    }
    return;
  }

  if (state.phase === 'restart') {
    if (state.phaseT >= MATCH.restartPause) {
      state.phase = 'play';
      state.phaseT = 0;
    }
    return;
  }

  if (state.phase === 'halftime') {
    if (state.phaseT >= MATCH.halftimePause) {
      state.half = 2;
      state.clock = 0;
      beginKickoff(state, 'away', 'SECOND HALF');
    }
    return;
  }

  if (state.phase === 'fulltime') {
    if (input.consume('confirm') || input.consume('pass')) startMatch(state);
    return;
  }

  // Open play.
  state.clock += dt;
  ensureControl(state, input.consume('switchPlayer'));
  updateHuman(state, dt, input);
  updateAI(state, dt);
  updateSystems(state, dt);

  if (state.ball.ownerId === null) {
    stepBallPhysics(state.ball, state.wind, dt);
  }
  updatePossession(state);
  checkBoundaries(state);

  if (state.phase === 'play' && state.clock >= MATCH.halfSeconds) {
    endHalf(state);
  }
}

/** Clock text: real seconds, 0:00 to 1:00 per half, shown as 0:00–2:00. */
export function clockText(state) {
  const total = (state.half - 1) * MATCH.halfSeconds + Math.min(state.clock, MATCH.halfSeconds);
  const minutes = Math.floor(total / 60);
  const seconds = Math.floor(total % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function halfText(state) {
  if (state.phase === 'fulltime') return 'FULL TIME';
  if (state.phase === 'halftime') return 'HALF TIME';
  return state.half === 1 ? '1ST HALF' : '2ND HALF';
}
