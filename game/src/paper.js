// Paper craft helpers: procedural fibre texture, torn (deckle) edges,
// soft paper shadows, drifting paper scraps that ride the wind, and the
// confetti bursts that celebrate a goal. Everything is drawn at runtime —
// the game ships no image files at all.

import { PAPER, VIEW, clamp, makeRandom } from './config.js';

let textureCanvas = null;

/**
 * A full-screen sheet of cream paper: base tint, hundreds of tiny fibres,
 * a few darker flecks and a soft vignette. Rendered once and reused.
 */
export function paperTexture() {
  if (textureCanvas) return textureCanvas;
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const rand = makeRandom(20261208);

  ctx.fillStyle = PAPER.table;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Broad tonal patches so the sheet never looks digitally flat.
  for (let i = 0; i < 26; i += 1) {
    const x = rand() * VIEW.width;
    const y = rand() * VIEW.height;
    const r = 90 + rand() * 260;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = rand() > 0.5;
    grad.addColorStop(0, warm ? 'rgba(255,250,232,0.16)' : 'rgba(160,130,80,0.10)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Paper fibres: short pale strokes at random angles.
  ctx.lineWidth = 1;
  for (let i = 0; i < 2600; i += 1) {
    const x = rand() * VIEW.width;
    const y = rand() * VIEW.height;
    const len = 3 + rand() * 7;
    const a = rand() * Math.PI;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,252,240,0.20)' : 'rgba(150,120,70,0.13)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  // A few recycled-paper flecks.
  for (let i = 0; i < 140; i += 1) {
    ctx.fillStyle = `rgba(120,90,50,${0.05 + rand() * 0.08})`;
    ctx.fillRect(rand() * VIEW.width, rand() * VIEW.height, 1.6, 1.6);
  }

  textureCanvas = canvas;
  return canvas;
}

/**
 * Path of a rectangle with hand-torn edges: each side is a run of small
 * jittered segments, so glued-down sheets read as cut paper, not boxes.
 */
export function tornRectPath(ctx, x, y, w, h, jitter, rand) {
  const step = 26;
  ctx.beginPath();
  const top = [];
  for (let px = x; px <= x + w; px += step) top.push([px, y + (rand() - 0.5) * jitter]);
  top.push([x + w, y + (rand() - 0.5) * jitter]);
  ctx.moveTo(top[0][0], top[0][1]);
  for (const [px, py] of top) ctx.lineTo(px, py);
  for (let py = y + step; py <= y + h; py += step) ctx.lineTo(x + w + (rand() - 0.5) * jitter, py);
  for (let px = x + w - step; px >= x; px -= step) ctx.lineTo(px, y + h + (rand() - 0.5) * jitter);
  for (let py = y + h - step; py >= y; py -= step) ctx.lineTo(x + (rand() - 0.5) * jitter, py);
  ctx.closePath();
}

/** A glued paper sheet: soft offset shadow, torn body, faint inner edge. */
export function drawPaperSheet(ctx, x, y, w, h, fill, rand, jitter = 3) {
  ctx.save();
  ctx.translate(5, 7);
  tornRectPath(ctx, x, y, w, h, jitter, rand);
  ctx.fillStyle = PAPER.shadow;
  ctx.fill();
  ctx.restore();
  tornRectPath(ctx, x, y, w, h, jitter, rand);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,95,55,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Soft elliptical shadow a paper standee casts on the pitch. */
export function drawStandeeShadow(ctx, x, y, width, lift = 0) {
  ctx.save();
  ctx.fillStyle = PAPER.shadow;
  ctx.beginPath();
  ctx.ellipse(x + 7 + lift * 0.25, y + 5 + lift * 0.12, width * (1 - lift * 0.004), width * 0.30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- scraps

const SCRAP_COUNT = 46;

/**
 * Ambient paper scraps drifting across the pitch. Their speed and count
 * follow the wind, so a gust is visible on the field itself, not only in
 * the HUD. Scraps wrap around the screen edges.
 */
export function createScraps(rand) {
  const scraps = [];
  for (let i = 0; i < SCRAP_COUNT; i += 1) {
    scraps.push({
      x: rand() * VIEW.width,
      y: 150 + rand() * 500,
      size: 3 + rand() * 5,
      spin: rand() * Math.PI * 2,
      spinSpeed: (rand() - 0.5) * 4,
      phase: rand() * Math.PI * 2,
      colour: PAPER.crowd[Math.floor(rand() * PAPER.crowd.length)],
    });
  }
  return scraps;
}

export function updateScraps(scraps, wind, dt, time) {
  const push = 26 + wind.strength * 190;
  for (const scrap of scraps) {
    scrap.x += (wind.vec.x * push + Math.sin(time * 2 + scrap.phase) * 9) * dt;
    scrap.y += (wind.vec.y * push * 0.7 + Math.cos(time * 1.7 + scrap.phase) * 7) * dt;
    scrap.spin += scrap.spinSpeed * dt * (0.4 + wind.strength);
    if (scrap.x < -20) scrap.x = VIEW.width + 18;
    if (scrap.x > VIEW.width + 20) scrap.x = -18;
    if (scrap.y < 130) scrap.y = 660;
    if (scrap.y > 680) scrap.y = 140;
  }
}

export function drawScraps(ctx, scraps, wind) {
  const visible = Math.floor(6 + wind.strength * (SCRAP_COUNT - 6));
  ctx.save();
  for (let i = 0; i < visible; i += 1) {
    const scrap = scraps[i];
    ctx.save();
    ctx.translate(scrap.x, scrap.y);
    ctx.rotate(scrap.spin);
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = scrap.colour;
    ctx.fillRect(-scrap.size / 2, -scrap.size / 3, scrap.size, scrap.size * 0.66);
    ctx.restore();
  }
  ctx.restore();
}

// -------------------------------------------------------------- confetti

/** A burst of cut-paper confetti, used for goals and full time. */
export function burstConfetti(particles, x, y, count, rand, spread = 1) {
  for (let i = 0; i < count; i += 1) {
    const angle = rand() * Math.PI * 2;
    const speed = (60 + rand() * 260) * spread;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 150,
      size: 4 + rand() * 6,
      spin: rand() * Math.PI * 2,
      spinSpeed: (rand() - 0.5) * 14,
      life: 1.6 + rand() * 1.6,
      age: 0,
      colour: PAPER.crowd[Math.floor(rand() * PAPER.crowd.length)],
    });
  }
}

export function updateConfetti(particles, wind, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += 190 * dt;                       // paper flutters down slowly
    p.vx += wind.vec.x * wind.strength * 130 * dt;
    p.vx *= 1 - 0.9 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.spin += p.spinSpeed * dt;
  }
}

export function drawConfetti(ctx, particles) {
  ctx.save();
  for (const p of particles) {
    const fade = clamp(1 - p.age / p.life, 0, 1);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.globalAlpha = Math.min(1, fade * 1.6);
    ctx.fillStyle = p.colour;
    // A turning paper strip: width foreshortens as it spins.
    const w = p.size * Math.abs(Math.cos(p.spin * 1.7)) + 1;
    ctx.fillRect(-w / 2, -p.size / 3, w, p.size * 0.66);
    ctx.restore();
  }
  ctx.restore();
}

/** Chalk line: a slightly wobbly stroke, drawn twice for a dusty edge. */
export function chalkLine(ctx, x1, y1, x2, y2, rand, width = 3) {
  ctx.save();
  ctx.strokeStyle = PAPER.chalk;
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.globalAlpha = pass === 0 ? 0.5 : 0.9;
    ctx.lineWidth = pass === 0 ? width + 2 : width;
    ctx.beginPath();
    const segments = Math.max(2, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 26));
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const jx = i === 0 || i === segments ? 0 : (rand() - 0.5) * 2.2;
      const jy = i === 0 || i === segments ? 0 : (rand() - 0.5) * 2.2;
      const px = x1 + (x2 - x1) * t + jx;
      const py = y1 + (y2 - y1) * t + jy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Chalk circle with the same hand-drawn wobble. */
export function chalkCircle(ctx, cx, cy, radius, rand, width = 3) {
  ctx.save();
  ctx.strokeStyle = PAPER.chalk;
  ctx.lineWidth = width;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  const steps = 44;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const r = radius + (rand() - 0.5) * 2.4;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}
