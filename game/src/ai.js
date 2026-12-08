// Team brains: formation shape that breathes with the ball, pressing and
// containing when defending, support runs when attacking, the Indigo
// ball-carrier's dribble/pass/shoot decisions, and both keepers —
// positioning, rushing and diving at shots. The human's controlled
// standee is moved by input instead; everyone else thinks here.

import { BALL, GOAL, PITCH, PLAYER, TEAMS, clamp, distance } from './config.js';
import { giveBall, kickBall, predictFlight } from './ball.js';
import { clampToPitch, goalX, keeperOf, moveToward, nearestPlayer, playerById, updateStamina } from './players.js';
import { playKick, playTackle } from './audio.js';
import { addHype, resetCombo } from './systems.js';

/** Where a player stands when nothing urgent is happening. */
function formationTarget(player, state) {
  const ballShift = (state.ball.x - PITCH.centerX) / PITCH.width;   // -0.5..0.5
  const dir = TEAMS[player.team].attackDir;
  const myBall = state.ball.ownerTeam === player.team;
  // The whole team slides toward the ball and steps up when attacking.
  const slide = ballShift * PITCH.width * 0.34 + (myBall ? dir * 46 : -dir * 18);
  let x = PITCH.left + player.homeFx * PITCH.width + slide;
  let y = PITCH.top + player.homeFy * PITCH.height;
  // Wide players hug their channel; the forward drifts toward the ball lane.
  if (player.role === 'FW') y = y * 0.55 + state.ball.y * 0.45;
  if (player.role === 'MF') y = y * 0.75 + state.ball.y * 0.25;
  return { x: clamp(x, PITCH.left + 24, PITCH.right - 24), y: clamp(y, PITCH.top + 26, PITCH.bottom - 26) };
}

/** Keeper: guards the line, tracks the ball, dives at real shots. */
function updateKeeper(player, state, dt) {
  const ball = state.ball;
  const lineX = goalX(player.team, false);
  const inward = player.team === 'home' ? 1 : -1;

  // With the ball in hand, the keeper punts it upfield after a beat —
  // unless the human is holding it, in which case they distribute.
  if (ball.ownerId === player.id && player.id !== state.controlledId) {
    player.holdT = (player.holdT || 0) + dt;
    if (player.holdT > 0.8) {
      player.holdT = 0;
      const mates = state.players.filter((p) => p.team === player.team && !p.isKeeper);
      mates.sort((a, b) => {
        const openA = nearestPlayer(state.players, a.x, a.y, (p) => p.team !== player.team);
        const openB = nearestPlayer(state.players, b.x, b.y, (p) => p.team !== player.team);
        return (openB ? distance(b.x, b.y, openB.x, openB.y) : 300) - (openA ? distance(a.x, a.y, openA.x, openA.y) : 300);
      });
      const mate = mates[0];
      kickBall(ball, player, mate.x - ball.x, mate.y - ball.y, 520, 90, 'pass', mate.id);
      playKick(0.6);
    }
    return;
  }
  player.holdT = 0;
  const ballComing = ball.flightKind === 'shot' && Math.sign(ball.vx) === -inward && ball.ownerId === null;

  if (ballComing && distance(player.x, player.y, ball.x, ball.y) < 270) {
    // Predict the crossing height, wind included, and throw the body at
    // it. The read is human, not perfect: a little error creeps in, so a
    // well-placed corner shot can still beat the dive.
    const { end } = predictFlight(ball, state.wind, ball.vx, ball.vy, ball.vz, 0.9);
    const readError = player.diveT > 0 ? 0 : (state.rand() - 0.5) * 44;
    const targetY = clamp(end.y + readError, PITCH.centerY - GOAL.mouthHalf - 6, PITCH.centerY + GOAL.mouthHalf + 6);
    const sprinting = moveToward(player, lineX + inward * 16, targetY, dt, { keeper: true, sprint: true, speedScale: 1.0 });
    updateStamina(player, sprinting, dt);
    player.diveT = 0.5;
    player.diveDir = targetY >= player.y ? 1 : -1;
    return;
  }

  // Step out a little when the ball is far away; stay home when it is close.
  const ballDist = Math.abs(ball.x - lineX);
  const out = clamp(ballDist * 0.05, 12, 34);
  const targetY = clamp(
    PITCH.centerY + (ball.y - PITCH.centerY) * 0.62,
    PITCH.centerY - GOAL.mouthHalf + 8,
    PITCH.centerY + GOAL.mouthHalf - 8,
  );
  const sprinting = moveToward(player, lineX + inward * out, targetY, dt, { keeper: true });
  updateStamina(player, sprinting, dt);
  if (player.diveT > 0) player.diveT -= dt;
}

/** A pressing defender lunges; close enough and the ball changes feet. */
function tryAiTackle(player, state) {
  const ball = state.ball;
  const owner = playerById(state.players, ball.ownerId);
  if (!owner || owner.team === player.team || player.tackleCooldown > 0) return;
  if (owner.shieldT > 0) return;                    // just received: untouchable for a beat
  const d = distance(player.x, player.y, owner.x, owner.y);
  if (d > PLAYER.tackleRange) return;
  player.tackleCooldown = PLAYER.tackleCooldown + 0.35;
  playTackle();
  // A carrier lining up a shot is braced: most lunges only poke the ball loose.
  const braced = owner.id === state.controlledId && state.charge !== null;
  const cleanChance = braced ? 0.22 : 0.55;
  if (d < 33 && state.rand() < cleanChance) {
    giveBall(ball, player);
    state.stats.tackles[player.team] += 1;
    addHype(state, 0.08);
    resetCombo(state);
    state.events.push({ type: 'tackle', team: player.team });
    owner.kickCooldown = 0.3;
  } else if (d < 40) {
    // Poked loose: the ball squirts away and both sides chase it.
    kickBall(ball, player, owner.x - player.x, owner.y - player.y, 190, 0, 'loose');
    ball.kickerId = player.id;
    resetCombo(state);
    state.events.push({ type: 'poke', team: player.team });
  }
}

/** The Indigo carrier: dribble, slip a pass under pressure, or shoot. */
function updateAwayCarrier(player, state, dt) {
  const ball = state.ball;
  const targetGoalX = goalX('away', true);
  const keeper = keeperOf(state.players, 'home');
  const distToGoal = Math.abs(player.x - targetGoalX);
  const nearestHome = nearestPlayer(state.players, player.x, player.y, (p) => p.team === 'home' && !p.isKeeper);
  const pressure = nearestHome ? distance(player.x, player.y, nearestHome.x, nearestHome.y) : 999;

  player.decisionT = (player.decisionT || 0) - dt;

  // Shoot when in range: pick the corner away from the keeper and bend
  // the aim against most of the wind, like a player who has read the gust.
  if (distToGoal < 310 && player.decisionT <= 0) {
    const cornerY = keeper.y < PITCH.centerY ? PITCH.centerY + 42 : PITCH.centerY - 42;
    const aimY = cornerY - state.wind.vec.y * state.wind.strength * 46;
    kickBall(ball, player, targetGoalX - ball.x, aimY - ball.y, 560 + state.rand() * 120, 70, 'shot');
    state.stats.shots.away += 1;
    addHype(state, 0.18);
    resetCombo(state);
    playKick(0.8);
    player.decisionT = 0.6;
    return;
  }

  // Pass out of trouble to the most open team-mate.
  if (pressure < 78 && player.decisionT <= 0) {
    const mates = state.players.filter((p) => p.team === 'away' && p.id !== player.id && !p.isKeeper);
    mates.sort((a, b) => {
      const openA = nearestPlayer(state.players, a.x, a.y, (p) => p.team === 'home');
      const openB = nearestPlayer(state.players, b.x, b.y, (p) => p.team === 'home');
      const scoreA = (openA ? distance(a.x, a.y, openA.x, openA.y) : 300) - a.x * 0.25;
      const scoreB = (openB ? distance(b.x, b.y, openB.x, openB.y) : 300) - b.x * 0.25;
      return scoreB - scoreA;
    });
    const mate = mates[0];
    if (mate) {
      const leadX = mate.x + mate.vx * 0.25;
      const leadY = mate.y + mate.vy * 0.25;
      kickBall(ball, player, leadX - ball.x, leadY - ball.y, BALL.passSpeed, 0, 'pass', mate.id);
      playKick(0.4);
      player.decisionT = 0.5;
      return;
    }
  }

  // Dribble: head for goal, weaving away from the nearest presser.
  const laneY = clamp(
    PITCH.centerY + Math.sin(state.time * 1.3 + player.id) * 90,
    PITCH.top + 60,
    PITCH.bottom - 60,
  );
  const sprinting = moveToward(player, targetGoalX - 40, laneY, dt, { ai: true, sprint: pressure > 110 });
  updateStamina(player, sprinting, dt);
}

/** Move every non-controlled player for this frame. */
export function updateAI(state, dt) {
  const ball = state.ball;
  const owner = playerById(state.players, ball.ownerId);

  // Who chases a loose ball: the closest outfielder of each team. A firm
  // pass is read by the receiving side; opponents only hunt balls that
  // are loose or slowing down, so passes are not magically intercepted.
  const chasers = new Set();
  if (!owner) {
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    for (const team of ['home', 'away']) {
      const mayChase = team === ball.lastTouchTeam || ball.flightKind === 'loose' || ballSpeed < 240;
      if (!mayChase) continue;
      const chaser = nearestPlayer(state.players, ball.x, ball.y, (p) => p.team === team && !p.isKeeper);
      if (chaser) chasers.add(chaser.id);
    }
  }
  // Who presses the carrier: the closest defender, with a second containing.
  let presser = null;
  let container = null;
  if (owner) {
    const defenders = state.players
      .filter((p) => p.team !== owner.team && !p.isKeeper)
      .sort((a, b) => distance(a.x, a.y, owner.x, owner.y) - distance(b.x, b.y, owner.x, owner.y));
    presser = defenders[0] || null;
    container = defenders[1] || null;
  }

  for (const player of state.players) {
    if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
    if (player.kickCooldown > 0) player.kickCooldown -= dt;
    if (player.shieldT > 0) player.shieldT -= dt;
    if (player.celebrateT > 0) player.celebrateT -= dt;

    if (player.isKeeper) {
      updateKeeper(player, state, dt);
      clampToPitch(player);
      continue;
    }
    if (player.id === state.controlledId) continue;   // the human drives this one

    if (owner && owner.id === player.id) {
      // Only Indigo carriers are AI-driven; Crimson's carrier is the human.
      if (player.team === 'away') updateAwayCarrier(player, state, dt);
      clampToPitch(player);
      continue;
    }

    let target;
    let sprint = false;
    if (player.supportRunT > 0 && owner && owner.team === player.team) {
      // One-two: the passer who just laid the ball off sprints into the
      // open lane ahead of the receiver, ready for the wall-pass return.
      target = { x: player.supportX, y: player.supportY };
      sprint = true;
    } else if (chasers.has(player.id)) {
      target = { x: ball.x, y: ball.y };
      sprint = true;
    } else if (presser && presser.id === player.id && owner) {
      // Close the carrier down, but only sprint the final stretch: a
      // carrier at full stride can still dribble away from the press.
      // The presser also reacts with a human lag — he runs to where the
      // carrier was a moment ago, so a sharp stop or turn opens a lane.
      player.pressMemoryT = (player.pressMemoryT || 0) - dt;
      if (!player.pressMemory || player.pressMemoryT <= 0) {
        player.pressMemory = { x: owner.x, y: owner.y };
        player.pressMemoryT = 0.28;
      }
      target = player.pressMemory;
      sprint = distance(player.x, player.y, owner.x, owner.y) < 78;
      tryAiTackle(player, state);
    } else if (container && container.id === player.id && owner) {
      // Goal-side containment: between the carrier and our goal.
      const gx = goalX(player.team, false);
      target = { x: (owner.x + gx) / 2, y: owner.y * 0.7 + PITCH.centerY * 0.3 };
    } else if (owner && owner.team === player.team) {
      // Support run: formation spot, but the forward attacks the far channel.
      target = formationTarget(player, state);
      if (player.role === 'FW') {
        const gx = goalX(player.team, true);
        target = { x: gx - TEAMS[player.team].attackDir * 150, y: PITCH.centerY + (ball.y < PITCH.centerY ? 95 : -95) };
        sprint = true;
      }
      // A pass target runs to meet the ball.
      if (ball.targetId === player.id) target = { x: ball.x, y: ball.y };
    } else {
      target = formationTarget(player, state);
      if (ball.targetId === player.id) target = { x: ball.x, y: ball.y };
    }

    const sprinting = moveToward(player, target.x, target.y, dt, { ai: true, sprint });
    updateStamina(player, sprinting, dt);
    clampToPitch(player);
  }
}
