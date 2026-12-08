// Player entities: creation from the formation, movement with stamina,
// and the small helpers every other module needs (nearest player, the
// controlled player, possession lookups).

import { FORMATION, PITCH, PLAYER, clamp, distance } from './config.js';

let nextId = 1;

/** Build the ten standees, five per team, mirrored across the pitch. */
export function createPlayers() {
  const players = [];
  for (const team of ['home', 'away']) {
    for (const spot of FORMATION) {
      const fx = team === 'home' ? spot.fx : 1 - spot.fx;
      const fy = team === 'home' ? spot.fy : 1 - spot.fy;
      players.push({
        id: nextId++,
        team,
        role: spot.role,
        num: spot.num,
        isKeeper: spot.role === 'GK',
        x: PITCH.left + fx * PITCH.width,
        y: PITCH.top + fy * PITCH.height,
        vx: 0,
        vy: 0,
        homeFx: fx,
        homeFy: fy,
        stamina: 1,
        facing: team === 'home' ? 1 : -1,
        runPhase: 0,
        moving: false,
        tackleCooldown: 0,
        shieldT: 0,        // brief tackle immunity after receiving the ball
        diveT: 0,          // keeper dive animation timer
        diveDir: 0,
        celebrateT: 0,
        kickCooldown: 0,   // brief lockout after kicking the ball
        supportRunT: 0,    // one-two: sprint into space after passing
        supportX: 0,
        supportY: 0,
      });
    }
  }
  return players;
}

/** Send every player back to their formation spot for a kickoff. */
export function resetFormation(players, kickoffTeam) {
  for (const player of players) {
    player.x = PITCH.left + player.homeFx * PITCH.width;
    player.y = PITCH.top + player.homeFy * PITCH.height;
    player.vx = 0;
    player.vy = 0;
    player.diveT = 0;
    player.celebrateT = 0;
    player.kickCooldown = 0;
    player.tackleCooldown = 0;
    player.shieldT = 0;
    player.supportRunT = 0;
    // The kickoff team's forward steps up to the centre spot.
    if (player.team === kickoffTeam && player.role === 'FW') {
      player.x = PITCH.centerX - (kickoffTeam === 'home' ? 14 : -14);
      player.y = PITCH.centerY;
    }
    // Opponents stay outside the centre circle until the kick is taken,
    // so the kickoff carrier is never robbed in the first second.
    if (player.team !== kickoffTeam && !player.isKeeper) {
      const dx = player.x - PITCH.centerX;
      const dy = player.y - PITCH.centerY;
      const d = Math.hypot(dx, dy);
      if (d < 98) {
        const push = 98 / Math.max(d, 1);
        player.x = PITCH.centerX + dx * push;
        player.y = PITCH.centerY + dy * push;
      }
    }
  }
}

/**
 * Move a player toward a target point. Returns true when sprinting was
 * actually used, so callers can drain stamina consistently.
 */
export function moveToward(player, tx, ty, dt, options = {}) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  const wantSprint = Boolean(options.sprint) && player.stamina > PLAYER.staminaFloor;
  const base = options.keeper
    ? PLAYER.keeperSpeed
    : options.ai
      ? (wantSprint ? PLAYER.aiSprintSpeed : PLAYER.aiSpeed)
      : (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed);
  const speed = base * (options.speedScale || 1);
  if (dist < 3) {
    player.vx = 0;
    player.vy = 0;
    player.moving = false;
    return false;
  }
  const step = Math.min(dist, speed * dt);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.moving = true;
  if (Math.abs(dx) > 2) player.facing = dx > 0 ? 1 : -1;
  player.runPhase += dt * (wantSprint ? 13 : 9.5);
  return wantSprint;
}

/** Move a player by a raw direction (the human's WASD input). */
export function moveByDirection(player, dirX, dirY, dt, sprint) {
  const len = Math.hypot(dirX, dirY);
  if (len < 0.01) {
    player.vx = 0;
    player.vy = 0;
    player.moving = false;
    return false;
  }
  const wantSprint = sprint && player.stamina > PLAYER.staminaFloor;
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  player.vx = (dirX / len) * speed;
  player.vy = (dirY / len) * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.moving = true;
  if (Math.abs(dirX) > 0.1) player.facing = dirX > 0 ? 1 : -1;
  player.runPhase += dt * (wantSprint ? 13 : 9.5);
  return wantSprint;
}

/** Keep every standee on the paper (keepers may guard the line itself). */
export function clampToPitch(player) {
  player.x = clamp(player.x, PITCH.left + 4, PITCH.right - 4);
  player.y = clamp(player.y, PITCH.top + 6, PITCH.bottom - 2);
}

/** Stamina bookkeeping: sprinting drains, everything else recovers. */
export function updateStamina(player, sprinting, dt) {
  if (sprinting) player.stamina = clamp(player.stamina - PLAYER.staminaDrain * dt, 0, 1);
  else player.stamina = clamp(player.stamina + PLAYER.staminaRegen * dt, 0, 1);
}

export function playerById(players, id) {
  return players.find((p) => p.id === id) || null;
}

export function nearestPlayer(players, x, y, filter = () => true) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (!filter(player)) continue;
    const d = distance(player.x, player.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

export function keeperOf(players, team) {
  return players.find((p) => p.team === team && p.isKeeper);
}

/** The goal a team defends / attacks, as an x coordinate and a centre. */
export function goalX(team, attacking) {
  const defendsLeft = team === 'home';
  if (attacking) return defendsLeft ? PITCH.right : PITCH.left;
  return defendsLeft ? PITCH.left : PITCH.right;
}
