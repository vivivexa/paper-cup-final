// The paper standees: every player is a cut-out figure with a thick cream
// sticker outline, a folded tab at the feet, and a soft paper shadow.
// Figures are drawn large (about 52px tall) so shirts, numbers and the
// two team colours read instantly, even in a 320px thumbnail.

import { PAPER, TEAMS } from './config.js';
import { drawStandeeShadow } from './paper.js';

const FIGURE_HEIGHT = 54;

/**
 * Draw one standee at (x, y) where y is the ground point under its feet.
 * `pose` carries the animation state: runPhase, facing (-1/1), jump
 * height, dive angle and whether the arms are raised in celebration.
 */
export function drawFigure(ctx, player, pose) {
  const team = TEAMS[player.team];
  const jersey = player.isKeeper ? team.keeperJersey : team.jersey;
  const jerseyDark = player.isKeeper ? PAPER.woodDark : team.jerseyDark;
  const jump = pose.jump || 0;

  drawStandeeShadow(ctx, player.x, player.y, 20, jump);

  ctx.save();
  ctx.translate(player.x, player.y - jump);
  // Running bob and a forward lean into the stride; a keeper's dive
  // stretches the whole cut-out toward the ball.
  const bob = pose.moving && !pose.dive ? Math.abs(Math.sin(pose.runPhase || 0)) * 2.6 : 0;
  ctx.translate(0, -bob);
  if (pose.dive) ctx.rotate(pose.dive);
  else if (pose.lean) ctx.rotate(pose.lean);
  ctx.scale(pose.facing || 1, 1);
  if (pose.dive) ctx.scale(1.14, 0.94);

  // Folded paper tab the standee stands on.
  ctx.fillStyle = PAPER.sheet;
  ctx.strokeStyle = 'rgba(120,95,55,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(13, 0);
  ctx.lineTo(9, 6);
  ctx.lineTo(-9, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-11, 3);
  ctx.lineTo(11, 3);
  ctx.stroke();

  const run = Math.sin(pose.runPhase || 0);
  const legSwing = pose.moving ? run * 11 : 2;
  const armSwing = pose.moving ? -run * 7 : 0;

  // Dive afterimages: two paler paper ghosts trailing the keeper's arc,
  // plus a chalk motion sweep, so the dive reads in a frozen frame.
  if (pose.dive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(253,250,240,0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -26, 30, -0.4, 1.5);
    ctx.stroke();
    ctx.restore();
    for (const [ghostScale, alpha] of [[0.55, 0.22], [0.78, 0.34]]) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.rotate(pose.dive * (ghostScale - 1));
      ctx.translate(-6 * (1 - ghostScale) * 4, 2);
      drawSilhouette(ctx, PAPER.sheet, 4.6, legSwing, armSwing, pose);
      ctx.restore();
    }
  }

  // Cream sticker outline: the whole silhouette drawn fat, behind.
  drawSilhouette(ctx, PAPER.sheet, 4.6, legSwing, armSwing, pose);
  // The coloured figure itself.
  drawBody(ctx, { jersey, jerseyDark, team, player, legSwing, armSwing, pose });

  ctx.restore();

  // Shirt number, drawn unflipped so it always reads correctly.
  ctx.save();
  ctx.translate(player.x, player.y - jump);
  if (pose.dive) ctx.rotate(pose.dive);
  ctx.fillStyle = PAPER.chalk;
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.num), 0, -FIGURE_HEIGHT * 0.58);
  ctx.restore();
}

/**
 * Two-segment running legs: hip, bent knee, foot. The swing leg lifts
 * its foot clear of the paper so the stride reads in a still frame.
 */
function legPoints(hipX, swing, lift) {
  return {
    hip: [hipX, -18],
    knee: [hipX + swing * 0.55, -10 - lift * 0.7],
    foot: [hipX + swing, -1 - lift],
  };
}

function strokeLeg(ctx, leg) {
  ctx.beginPath();
  ctx.moveTo(leg.hip[0], leg.hip[1]);
  ctx.lineTo(leg.knee[0], leg.knee[1]);
  ctx.lineTo(leg.foot[0], leg.foot[1]);
  ctx.stroke();
}

/** The fat cream silhouette that makes the figure a paper sticker. */
function drawSilhouette(ctx, colour, fat, legSwing, armSwing, pose) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Legs.
  ctx.lineWidth = 7 + fat;
  const liftL = pose.moving ? Math.max(0, Math.sin(pose.runPhase || 0)) * 4 : 0;
  const liftR = pose.moving ? Math.max(0, -Math.sin(pose.runPhase || 0)) * 4 : 0;
  strokeLeg(ctx, legPoints(-4, legSwing, liftL));
  strokeLeg(ctx, legPoints(4, -legSwing, liftR));
  // Arms.
  ctx.lineWidth = 6 + fat;
  ctx.beginPath();
  if (pose.celebrate) {
    ctx.moveTo(-8, -36);
    ctx.lineTo(-15, -50);
    ctx.moveTo(8, -36);
    ctx.lineTo(15, -50);
  } else if (pose.dive) {
    ctx.moveTo(-8, -36);
    ctx.lineTo(8, -52);
    ctx.moveTo(8, -36);
    ctx.lineTo(26, -48);
  } else {
    ctx.moveTo(-8, -36);
    ctx.lineTo(-13 + armSwing, -24);
    ctx.moveTo(8, -36);
    ctx.lineTo(13 - armSwing, -24);
  }
  ctx.stroke();
  // Torso and head.
  roundRect(ctx, -11 - fat / 2, -44 - fat / 2, 22 + fat, 28 + fat, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -49, 8.5 + fat / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The coloured standee: head, jersey, shorts, socks and boots. */
function drawBody(ctx, parts) {
  const { jersey, jerseyDark, team, player, legSwing, armSwing, pose } = parts;
  ctx.save();
  ctx.lineCap = 'round';

  // Legs with socks and boots: bent-knee stride, feet lifting clear.
  const liftL = pose.moving ? Math.max(0, Math.sin(pose.runPhase || 0)) * 4 : 0;
  const liftR = pose.moving ? Math.max(0, -Math.sin(pose.runPhase || 0)) * 4 : 0;
  const legL = legPoints(-4, legSwing, liftL);
  const legR = legPoints(4, -legSwing, liftR);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PAPER.skin;
  ctx.lineWidth = 6;
  strokeLeg(ctx, legL);
  strokeLeg(ctx, legR);
  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 6.4;
  for (const leg of [legL, legR]) {
    ctx.beginPath();
    ctx.moveTo(leg.knee[0], leg.knee[1]);
    ctx.lineTo(leg.foot[0], leg.foot[1]);
    ctx.stroke();
  }
  ctx.fillStyle = PAPER.hairDark;
  ctx.fillRect(legL.foot[0] - 4, legL.foot[1] - 2.4, 10, 3.8);
  ctx.fillRect(legR.foot[0] - 4, legR.foot[1] - 2.4, 10, 3.8);

  // Shorts.
  ctx.fillStyle = team.shorts;
  roundRect(ctx, -9.5, -23, 19, 9, 2.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,95,55,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Arms: sleeves in jersey colour, hands in skin tone.
  ctx.strokeStyle = jersey;
  ctx.lineWidth = 6;
  ctx.beginPath();
  if (pose.celebrate) {
    ctx.moveTo(-8, -36);
    ctx.lineTo(-14, -47);
    ctx.moveTo(8, -36);
    ctx.lineTo(14, -47);
  } else if (pose.dive) {
    // Both arms stretched long toward the ball, gloves leading.
    ctx.moveTo(-8, -36);
    ctx.lineTo(6, -50);
    ctx.moveTo(8, -36);
    ctx.lineTo(24, -46);
  } else {
    ctx.moveTo(-8, -36);
    ctx.lineTo(-12 + armSwing, -27);
    ctx.moveTo(8, -36);
    ctx.lineTo(12 - armSwing, -27);
  }
  ctx.stroke();
  ctx.fillStyle = PAPER.skin;
  const handL = pose.celebrate ? [-15, -49] : pose.dive ? [8, -52] : [-13 + armSwing, -24];
  const handR = pose.celebrate ? [15, -49] : pose.dive ? [26, -48] : [13 - armSwing, -24];
  for (const [hx, hy] of [handL, handR]) {
    ctx.beginPath();
    ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Keeper gloves.
  if (player.isKeeper) {
    ctx.fillStyle = PAPER.sheet;
    for (const [hx, hy] of [handL, handR]) {
      ctx.beginPath();
      ctx.arc(hx, hy, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Jersey torso with a darker paper band.
  ctx.fillStyle = jersey;
  roundRect(ctx, -10.5, -44, 21, 24, 5);
  ctx.fill();
  ctx.fillStyle = jerseyDark;
  ctx.fillRect(-10.5, -27, 21, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(-10.5, -44, 21, 4);

  // Head: paper skin, simple hair cap, determined little face.
  ctx.fillStyle = PAPER.skin;
  ctx.beginPath();
  ctx.arc(0, -49, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAPER.hairDark;
  ctx.beginPath();
  ctx.arc(0, -51.5, 8.2, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.fillRect(-8.2, -53.5, 16.4, 3.4);
  ctx.fillStyle = PAPER.hairDark;
  ctx.fillRect(2.4, -49.6, 1.8, 2.2);   // eye, looking the way they run
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/**
 * The marker over the player you control: a chalk ring at the feet and a
 * small paper triangle bobbing above the head.
 */
export function drawControlMarker(ctx, player, time) {
  ctx.save();
  ctx.strokeStyle = PAPER.chalk;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([6, 5]);
  ctx.lineDashOffset = -time * 14;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 3, 22, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const bob = Math.sin(time * 4) * 2.4;
  ctx.fillStyle = PAPER.gold;
  ctx.strokeStyle = PAPER.woodDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(player.x - 7, player.y - 66 + bob);
  ctx.lineTo(player.x + 7, player.y - 66 + bob);
  ctx.lineTo(player.x, player.y - 56 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
