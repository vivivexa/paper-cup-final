// The paper ball and the wind that bends it. Ball flight integrates
// friction, gravity (for lofted shots) and the gust push; the same
// integrator predicts the curved aim guide, so what the player sees while
// charging a shot is exactly the bend the ball will take.

import { BALL, GOAL, PAPER, PITCH, WIND, clamp, windVector } from './config.js';
import { drawStandeeShadow } from './paper.js';

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    ownerId: null,
    ownerTeam: null,
    flightKind: 'still',    // still | pass | through | shot | loose
    targetId: null,
    lastTouchTeam: null,
    trail: [],
    spin: 0,
  };
}

/** The gust system: calm, rising, peak, fading, then a new direction. */
export function createWind() {
  return {
    angle: 0.4,
    vec: windVector(0.4),
    strength: 0,
    peak: 0.8,
    stage: 'calm',
    stageT: 0,
    forced: false,          // set by the test hook; pauses the cycle
    gustCount: 0,
  };
}

export function updateWind(wind, dt, rand) {
  if (wind.forced) return;
  wind.stageT += dt;
  const durations = {
    calm: WIND.calmSeconds,
    rise: WIND.riseSeconds,
    peak: WIND.peakSeconds,
    fade: WIND.fadeSeconds,
  };
  if (wind.stage === 'calm') wind.strength = Math.max(0, wind.strength - dt * 0.4);
  else if (wind.stage === 'rise') wind.strength = clamp(wind.peak * (wind.stageT / durations.rise), 0, 1);
  else if (wind.stage === 'peak') wind.strength = wind.peak;
  else if (wind.stage === 'fade') wind.strength = clamp(wind.peak * (1 - wind.stageT / durations.fade), 0, 1);

  if (wind.stageT >= durations[wind.stage]) {
    wind.stageT = 0;
    if (wind.stage === 'calm') {
      // A new gust picks a fresh direction, biased across the pitch so
      // shots bend sideways where the player can see and fight it.
      const base = rand() > 0.5 ? 0 : Math.PI;
      wind.angle = base + (rand() - 0.5) * 1.9;
      wind.vec = windVector(wind.angle);
      wind.peak = WIND.peakStrengthMin + rand() * (WIND.peakStrengthMax - WIND.peakStrengthMin);
      wind.stage = 'rise';
      wind.gustCount += 1;
    } else if (wind.stage === 'rise') wind.stage = 'peak';
    else if (wind.stage === 'peak') wind.stage = 'fade';
    else wind.stage = 'calm';
  }
}

/** Force a fixed wind (test hook + screenshot staging). */
export function setWind(wind, angle, strength) {
  wind.angle = angle;
  wind.vec = windVector(angle);
  wind.strength = clamp(strength, 0, 1);
  wind.peak = wind.strength;
  wind.stage = 'peak';
  wind.stageT = 0;
  wind.forced = true;
}

/** Five paper bars for the HUD. */
export function windBars(wind) {
  return Math.round(wind.strength * 5);
}

export function windLabel(wind) {
  if (wind.strength < 0.12) return 'CALM';
  if (wind.strength < 0.45) return 'BREEZE';
  if (wind.strength < 0.75) return 'GUST';
  return 'GALE!';
}

/**
 * One physics step for a free ball. Wind pushes hardest while the ball
 * is airborne or struck hard; a slow rolling ball barely notices it.
 */
export function stepBallPhysics(ball, wind, dt) {
  const airborne = ball.z > 1;
  const speed = Math.hypot(ball.vx, ball.vy);
  let factor = airborne ? 1 : WIND.groundFactor;
  if (ball.flightKind === 'shot' && airborne) factor = WIND.shotFactor;
  if (speed > 420) factor = Math.max(factor, 0.7);
  const push = WIND.airAccel * wind.strength * factor;
  ball.vx += wind.vec.x * push * dt;
  ball.vy += wind.vec.y * push * dt;

  if (!airborne) {
    const decay = Math.exp(-BALL.friction * dt);
    ball.vx *= decay;
    ball.vy *= decay;
  }
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -90 ? -ball.vz * 0.32 : 0;   // one small paper bounce
      ball.vx *= 0.82;
      ball.vy *= 0.82;
    }
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += speed * dt * 0.05;

  // Trail crumbs for the curved paper flight ribbon.
  if (speed > 200) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, age: 0 });
    if (ball.trail.length > 34) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i -= 1) {
    ball.trail[i].age += dt;
    if (ball.trail[i].age > 0.7) ball.trail.splice(i, 1);
  }

  // Posts bounce the ball back into play.
  for (const side of [-1, 1]) {
    const gx = side < 0 ? PITCH.left : PITCH.right;
    for (const py of [PITCH.centerY - GOAL.mouthHalf, PITCH.centerY + GOAL.mouthHalf]) {
      const dx = ball.x - gx;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < BALL.radius + 5 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= (1 + BALL.postBounce) * dot * nx;
          ball.vy -= (1 + BALL.postBounce) * dot * ny;
        }
        ball.x = gx + nx * (BALL.radius + 5);
        ball.y = py + ny * (BALL.radius + 5);
      }
    }
  }
}

/**
 * Predict where a struck ball will travel, using the same integrator.
 * Returns the path points (for the aim guide) and the end point.
 */
export function predictFlight(ball, wind, vx, vy, vz, seconds = 1.1) {
  const ghost = {
    x: ball.x, y: ball.y, z: 0, vx, vy, vz,
    flightKind: vz > 0 ? 'shot' : 'pass',
    trail: [],
  };
  const points = [{ x: ghost.x, y: ghost.y, z: 0 }];
  const dt = 1 / 60;
  const steps = Math.floor(seconds / dt);
  for (let i = 0; i < steps; i += 1) {
    stepBallPhysics(ghost, wind, dt);
    if (i % 3 === 0) points.push({ x: ghost.x, y: ghost.y, z: ghost.z });
    if (ghost.x < PITCH.left - 40 || ghost.x > PITCH.right + 40) break;
    if (Math.hypot(ghost.vx, ghost.vy) < 30) break;
  }
  return { points, end: { x: ghost.x, y: ghost.y } };
}

/** Kick the ball: sets velocity, loft, flight kind and ownership. */
export function kickBall(ball, kicker, dirX, dirY, speed, loft, kind, targetId = null) {
  const len = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
  ball.vz = loft;
  ball.z = Math.max(ball.z, loft > 0 ? 1 : 0);
  ball.ownerId = null;
  ball.ownerTeam = null;
  ball.flightKind = kind;
  ball.targetId = targetId;
  ball.kickerId = kicker.id;
  ball.lastTouchTeam = kicker.team;
  ball.trail.length = 0;
  kicker.kickCooldown = 0.45;
}

/** Give a player the ball at their feet, with a brief shield against tackles. */
export function giveBall(ball, player) {
  ball.ownerId = player.id;
  ball.ownerTeam = player.team;
  ball.flightKind = 'still';
  ball.targetId = null;
  ball.lastTouchTeam = player.team;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.x = player.x + player.facing * 15;
  ball.y = player.y - 2;
  player.shieldT = 0.7;
}

/** Draw the ball: paper sphere with ink patches, shadow and flight trail. */
export function drawBall(ctx, ball) {
  // Paper ribbon trail: a tapering gold-and-cream streamer that curves
  // with the gust behind a fast ball or a sprinting carrier.
  if (ball.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < ball.trail.length; i += 1) {
      const prev = ball.trail[i - 1];
      const crumb = ball.trail[i];
      const life = 1 - crumb.age / 0.7;
      const width = 2.5 + life * 8;
      ctx.strokeStyle = `rgba(217,164,65,${(0.55 * life).toFixed(3)})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y - prev.z * 0.55);
      ctx.lineTo(crumb.x, crumb.y - crumb.z * 0.55);
      ctx.stroke();
      ctx.strokeStyle = `rgba(253,250,240,${(0.75 * life).toFixed(3)})`;
      ctx.lineWidth = width * 0.5;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y - prev.z * 0.55);
      ctx.lineTo(crumb.x, crumb.y - crumb.z * 0.55);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawStandeeShadow(ctx, ball.x, ball.y, 15, ball.z * 0.6);

  ctx.save();
  ctx.translate(ball.x, ball.y - ball.z * 0.55);
  const scale = 1 + ball.z * 0.0016;
  ctx.scale(scale, scale);
  ctx.fillStyle = PAPER.chalk;
  ctx.beginPath();
  ctx.arc(0, 0, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  // Thick ink outline so the ball pops against every paper tone.
  ctx.strokeStyle = PAPER.inkDark;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // Ink patches, rotating with the ball's spin.
  ctx.fillStyle = PAPER.inkDark;
  for (let i = 0; i < 3; i += 1) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    const px = Math.cos(a) * 6.2;
    const py = Math.sin(a) * 5.8;
    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * The wind-bent aim guide: a dotted chalk curve from the ball showing
 * where a shot struck now would actually travel, gust included.
 */
export function drawAimGuide(ctx, ball, wind, aimX, aimY, charge) {
  const dx = aimX - ball.x;
  const dy = aimY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = BALL.shotSpeedMin + (BALL.shotSpeedMax - BALL.shotSpeedMin) * charge;
  const loft = BALL.shotLoft * charge;
  const { points } = predictFlight(ball, wind, (dx / len) * speed, (dy / len) * speed, loft, 1.0);
  ctx.save();
  // A bold connecting curve under the dots so the wind bend reads even
  // in a still frame, then fat chalk-gold dots along it.
  ctx.strokeStyle = 'rgba(217,164,65,0.45)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach((point, i) => {
    if (i === 0) ctx.moveTo(point.x, point.y - point.z * 0.55);
    else ctx.lineTo(point.x, point.y - point.z * 0.55);
  });
  ctx.stroke();
  points.forEach((point, i) => {
    if (i === 0) return;
    const fade = 1 - i / points.length;
    ctx.fillStyle = `rgba(217,164,65,${(0.45 + fade * 0.55).toFixed(3)})`;
    ctx.strokeStyle = PAPER.woodDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.55, Math.max(4.2, 7.6 - i * 0.12), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  // Crosshair at the mouse aim point.
  ctx.strokeStyle = PAPER.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(aimX, aimY, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aimX - 19, aimY);
  ctx.lineTo(aimX - 7, aimY);
  ctx.moveTo(aimX + 7, aimY);
  ctx.lineTo(aimX + 19, aimY);
  ctx.moveTo(aimX, aimY - 19);
  ctx.lineTo(aimX, aimY - 7);
  ctx.moveTo(aimX, aimY + 7);
  ctx.lineTo(aimX, aimY + 19);
  ctx.stroke();
  ctx.restore();
}
