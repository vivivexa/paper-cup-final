// The cardboard stadium and the paper pitch: three layered crowd tiers,
// little paper flags, cut-out clouds, the glued-down green sheet with
// chalk lines, and the two paper-pocket goals.

import { GOAL, PAPER, PITCH, VIEW, makeRandom } from './config.js';
import { chalkCircle, chalkLine, drawPaperSheet, tornRectPath } from './paper.js';

const crowdRand = makeRandom(77123);
const crowdFigures = [];
// Pre-place the crowd once: rows of tiny paper figures per tier, each a
// head and a coloured body, a third of them with arms thrown up.
for (let tier = 0; tier < 3; tier += 1) {
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 92; i += 1) {
      crowdFigures.push({
        tier,
        x: 96 + i * 11.8 + crowdRand() * 5,
        y: row * 9 + crowdRand() * 3,
        colour: PAPER.crowd[Math.floor(crowdRand() * PAPER.crowd.length)],
        bob: crowdRand() * Math.PI * 2,
        armsUp: crowdRand() < 0.36,
      });
    }
  }
}

/** One tiny crowd standee: paper head, coloured body, optional raised arms. */
function drawCrowdFigure(ctx, x, y, colour, armsUp, bounce) {
  const top = y - bounce;
  ctx.fillStyle = colour;
  ctx.fillRect(x - 2.6, top + 2.2, 5.2, 5.4);
  ctx.fillStyle = PAPER.skin;
  ctx.beginPath();
  ctx.arc(x, top, 2.3, 0, Math.PI * 2);
  ctx.fill();
  if (armsUp) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 2.4, top + 3.4);
    ctx.lineTo(x - 4.6, top - 1.6);
    ctx.moveTo(x + 2.4, top + 3.4);
    ctx.lineTo(x + 4.6, top - 1.6);
    ctx.stroke();
  }
}

const flagSpots = [150, 330, 510, 690, 870, 1050, 1180];
const clouds = [
  { x: 210, y: 96, s: 1.0, speed: 4 },
  { x: 560, y: 84, s: 0.7, speed: 6 },
  { x: 940, y: 100, s: 1.2, speed: 3 },
  { x: 1180, y: 86, s: 0.6, speed: 7 },
];

/** One cut-out cloud: overlapping paper circles with a cream sticker edge. */
function drawPaperCloud(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = PAPER.shadow;
  ctx.beginPath();
  ctx.ellipse(4, 8, 46, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAPER.sheet;
  for (const [cx, cy, r] of [[-26, 2, 16], [-6, -6, 21], [16, -3, 17], [30, 3, 12]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(-34, -2, 72, 10);
  ctx.restore();
}

/** A small triangular paper flag fluttering on its pole. */
function drawPaperFlag(ctx, x, y, time, colour, windStrength) {
  const flutter = Math.sin(time * (4 + windStrength * 7) + x) * (3 + windStrength * 5);
  ctx.save();
  ctx.strokeStyle = PAPER.woodDark;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y + 20);
  ctx.lineTo(x, y - 14);
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.quadraticCurveTo(x + 13, y - 12 + flutter * 0.4, x + 24, y - 8 + flutter);
  ctx.quadraticCurveTo(x + 12, y - 4 + flutter * 0.3, x, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * The three cardboard tiers above the pitch. Each tier is a torn sheet in
 * a deeper cardboard tone than the one in front, giving the diorama its
 * layered depth. Crowd dots bob gently; flags flutter harder in a gust.
 */
export function drawStands(ctx, time, windStrength, hype = 0.3) {
  const tiers = [
    { y: 84, h: 30, fill: '#c9a877' },
    { y: 108, h: 32, fill: '#d8bc8c' },
    { y: 134, h: 34, fill: '#e6cf9f' },
  ];
  const rand = makeRandom(4451);
  // The whole bowl bounces with the hype meter: a gentle sway when calm,
  // a rolling paper wave when a shot or goal has lifted the crowd.
  const bounceAmp = 0.7 + hype * 3.6;
  const bounceSpeed = 2 + hype * 3.2;
  tiers.forEach((tier, index) => {
    drawPaperSheet(ctx, 62, tier.y, VIEW.width - 124, tier.h, tier.fill, rand, 4);
    for (const figure of crowdFigures) {
      if (figure.tier !== index) continue;
      const wave = Math.sin(time * bounceSpeed + figure.bob + figure.x * 0.016);
      const bounce = Math.abs(wave) * bounceAmp * (figure.armsUp ? 1.25 : 0.8);
      drawCrowdFigure(ctx, figure.x, tier.y + 8 + figure.y, figure.colour, figure.armsUp, bounce);
    }
  });
  flagSpots.forEach((x, i) => {
    drawPaperFlag(ctx, x, 84, time, i % 2 === 0 ? PAPER.brick : PAPER.ink, windStrength);
  });
  // A slim bottom tier under the pitch completes the paper bowl.
  drawPaperSheet(ctx, 62, PITCH.bottom + 6, VIEW.width - 124, 22, '#e6cf9f', rand, 4);
  for (let i = 0; i < 92; i += 1) {
    const bounce = Math.abs(Math.sin(time * bounceSpeed + i * 0.7)) * bounceAmp * 0.7;
    drawCrowdFigure(ctx, 96 + i * 11.8, PITCH.bottom + 13, PAPER.crowd[i % PAPER.crowd.length], i % 3 === 0, bounce);
  }
}

export function drawSky(ctx, time, wind) {
  for (const cloud of clouds) {
    const drift = ((cloud.x + time * cloud.speed * (0.4 + wind.strength)) % (VIEW.width + 160)) - 80;
    drawPaperCloud(ctx, drift, cloud.y, cloud.s);
  }
}

/** The green pitch sheet: mowing stripes, torn edge, chalk markings. */
export function drawPitch(ctx) {
  const rand = makeRandom(90210);
  // Cream under-sheet peeking out at a slight offset, like glued layers.
  drawPaperSheet(ctx, PITCH.left - 14, PITCH.top - 12, PITCH.width + 28, PITCH.height + 26, PAPER.sheetShade, rand, 5);

  ctx.save();
  tornRectPath(ctx, PITCH.left, PITCH.top, PITCH.width, PITCH.height, 4, rand);
  ctx.clip();
  const stripeW = PITCH.width / 12;
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PAPER.pitchLight : PAPER.pitchDark;
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
  }
  // Faint paper grain over the green.
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = PAPER.sheet;
  for (let i = 0; i < 260; i += 1) {
    ctx.fillRect(PITCH.left + rand() * PITCH.width, PITCH.top + rand() * PITCH.height, 5, 1.4);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Chalk markings, drawn with a wobble so they read as hand-chalked.
  const lineRand = makeRandom(1357);
  chalkLine(ctx, PITCH.left, PITCH.top, PITCH.right, PITCH.top, lineRand);
  chalkLine(ctx, PITCH.right, PITCH.top, PITCH.right, PITCH.bottom, lineRand);
  chalkLine(ctx, PITCH.right, PITCH.bottom, PITCH.left, PITCH.bottom, lineRand);
  chalkLine(ctx, PITCH.left, PITCH.bottom, PITCH.left, PITCH.top, lineRand);
  chalkLine(ctx, PITCH.centerX, PITCH.top, PITCH.centerX, PITCH.bottom, lineRand);
  chalkCircle(ctx, PITCH.centerX, PITCH.centerY, 74, lineRand);
  ctx.fillStyle = PAPER.chalk;
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    const gx = side < 0 ? PITCH.left : PITCH.right;
    const inward = side < 0 ? 1 : -1;
    const bx = gx + inward * GOAL.boxWidth;
    chalkLine(ctx, gx, PITCH.centerY - GOAL.boxHalf, bx, PITCH.centerY - GOAL.boxHalf, lineRand);
    chalkLine(ctx, bx, PITCH.centerY - GOAL.boxHalf, bx, PITCH.centerY + GOAL.boxHalf, lineRand);
    chalkLine(ctx, bx, PITCH.centerY + GOAL.boxHalf, gx, PITCH.centerY + GOAL.boxHalf, lineRand);
    ctx.beginPath();
    ctx.arc(gx + inward * GOAL.spotOffset, PITCH.centerY, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs: quarter circles opening into the pitch.
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.save();
      ctx.strokeStyle = PAPER.chalk;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const startAngle = side < 0
        ? (cy === PITCH.top ? 0 : -Math.PI / 2)
        : (cy === PITCH.top ? Math.PI / 2 : Math.PI);
      ctx.arc(gx, cy, 12, startAngle, startAngle + Math.PI / 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** One goal: white paper posts and a net pocket behind the line. */
export function drawGoal(ctx, side) {
  const gx = side < 0 ? PITCH.left : PITCH.right;
  const outward = side < 0 ? -1 : 1;
  const top = PITCH.centerY - GOAL.mouthHalf;
  const bottom = PITCH.centerY + GOAL.mouthHalf;
  const backX = gx + outward * GOAL.netDepth;

  ctx.save();
  // Net pocket: pale sheet with a bold diamond string pattern and a
  // stitched back frame, so the goal mouth reads at thumbnail size.
  ctx.fillStyle = 'rgba(253,250,240,0.92)';
  ctx.beginPath();
  ctx.moveTo(gx, top);
  ctx.lineTo(backX, top + 10);
  ctx.lineTo(backX, bottom - 10);
  ctx.lineTo(gx, bottom);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,78,55,0.75)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 5; i += 1) {
    const t = i / 5;
    ctx.beginPath();
    ctx.moveTo(gx + outward * GOAL.netDepth * t, top + 10 * t);
    ctx.lineTo(gx + outward * GOAL.netDepth * t, bottom - 10 * t);
    ctx.stroke();
  }
  for (let i = 1; i < 7; i += 1) {
    const y = top + (GOAL.mouthHalf * 2 * i) / 7;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(backX, y + (y < PITCH.centerY ? 6 : -6));
    ctx.stroke();
  }
  // Diagonal cross-strings complete the diamond net.
  ctx.strokeStyle = 'rgba(90,78,55,0.5)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i += 1) {
    const y1 = top + (GOAL.mouthHalf * 2 * i) / 6;
    const y2 = top + (GOAL.mouthHalf * 2 * (i + 1)) / 6;
    ctx.beginPath();
    ctx.moveTo(gx, y1);
    ctx.lineTo(backX, y2 + (y2 < PITCH.centerY ? 4 : -4));
    ctx.moveTo(gx, y2);
    ctx.lineTo(backX, y1 + (y1 < PITCH.centerY ? 4 : -4));
    ctx.stroke();
  }
  ctx.strokeStyle = PAPER.woodDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(backX, top + 10);
  ctx.lineTo(backX, bottom - 10);
  ctx.stroke();
  // Posts and crossbar ends: thick bright paper strips with ink edges,
  // plus a firm goal line across the mouth.
  ctx.fillStyle = PAPER.chalk;
  ctx.fillRect(gx - 4.5, top, 9, GOAL.mouthHalf * 2);
  ctx.strokeStyle = PAPER.inkDark;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(gx - 4.5, top, 9, GOAL.mouthHalf * 2);
  for (const py of [top, bottom]) {
    ctx.beginPath();
    ctx.arc(gx, py, 8, 0, Math.PI * 2);
    ctx.fillStyle = PAPER.chalk;
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = PAPER.chalk;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gx, top);
  ctx.lineTo(gx, bottom);
  ctx.stroke();
  ctx.restore();
}

export function drawGoals(ctx) {
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
}
