// HUD and overlays: the chalkboard scoreboard, the big paper wind card
// (arrow, five strength bars, gust label), stamina and shot meters along
// the bottom, paper-ribbon banners, and the title / full-time panels.

import { PAPER, TEAMS, VIEW, clamp } from './config.js';
import { windBars, windLabel } from './ball.js';
import { clockText, halfText } from './match.js';
import { drawPaperSheet, tornRectPath } from './paper.js';
import { makeRandom } from './config.js';
import { isMuted } from './audio.js';

const CHALK_FONT = '"Segoe Print", "Comic Sans MS", "Trebuchet MS", sans-serif';
const BODY_FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

/** The chalkboard: wooden frame, green board, chalk lettering. */
export function drawChalkboard(ctx, state) {
  const x = 16;
  const y = 10;
  const w = 448;
  const h = 66;
  ctx.save();
  // Wooden frame with a soft shadow.
  ctx.fillStyle = PAPER.shadow;
  ctx.fillRect(x + 4, y + 5, w, h);
  ctx.fillStyle = PAPER.wood;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PAPER.woodDark;
  ctx.fillRect(x, y + h - 6, w, 6);
  ctx.fillStyle = PAPER.chalkboard;
  ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
  // Chalk dust smudges.
  ctx.fillStyle = 'rgba(253,250,240,0.07)';
  ctx.beginPath();
  ctx.ellipse(x + 120, y + 44, 70, 9, -0.1, 0, Math.PI * 2);
  ctx.ellipse(x + 330, y + 22, 52, 7, 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = PAPER.chalk;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 21px ${CHALK_FONT}`;
  ctx.fillText('PAPER CUP FINAL', x + 16, y + 21);

  ctx.font = `bold 24px ${CHALK_FONT}`;
  const scoreLine = `${TEAMS.home.name} ${state.score.home} - ${state.score.away} ${TEAMS.away.name}`;
  ctx.fillText(scoreLine, x + 16, y + 48);

  ctx.textAlign = 'right';
  ctx.font = `bold 26px ${CHALK_FONT}`;
  ctx.fillText(clockText(state), x + w - 16, y + 22);
  ctx.font = `bold 15px ${CHALK_FONT}`;
  ctx.fillStyle = PAPER.gold;
  ctx.fillText(halfText(state), x + w - 16, y + 48);
  ctx.restore();
}

/**
 * The wind card: a big torn paper panel with a bold red arrow pointing
 * where the gust pushes, five strength bars and a plain-English label.
 * This is the hook of the game, so it is deliberately oversized.
 */
export function drawWindCard(ctx, state, time) {
  const x = VIEW.width - 464;
  const y = 10;
  const w = 448;
  const h = 66;
  const rand = makeRandom(60606);
  drawPaperSheet(ctx, x, y, w, h, PAPER.sheet, rand, 3);

  ctx.save();
  ctx.fillStyle = PAPER.inkDark;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 22px ${BODY_FONT}`;
  ctx.fillText('WIND', x + 16, y + 20);
  ctx.font = `bold 15px ${BODY_FONT}`;
  ctx.fillStyle = state.wind.strength > 0.7 ? PAPER.brick : PAPER.woodDark;
  ctx.fillText(windLabel(state.wind), x + 16, y + 46);

  // The gust arrow: a fat paper arrow, wobbling slightly as it blows.
  const cx = x + 150;
  const cy = y + 33;
  const wobble = Math.sin(time * 6) * 0.05 * state.wind.strength;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.wind.angle + wobble);
  const len = 30 + state.wind.strength * 20;
  ctx.fillStyle = PAPER.brick;
  ctx.strokeStyle = PAPER.brickDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-len, -6);
  ctx.lineTo(len - 14, -6);
  ctx.lineTo(len - 14, -14);
  ctx.lineTo(len + 8, 0);
  ctx.lineTo(len - 14, 14);
  ctx.lineTo(len - 14, 6);
  ctx.lineTo(-len, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Five strength bars.
  const bars = windBars(state.wind);
  const barX = x + 262;
  for (let i = 0; i < 5; i += 1) {
    const bx = barX + i * 34;
    const bh = 14 + i * 8;
    const by = y + h - 12 - bh;
    ctx.fillStyle = 'rgba(120,95,55,0.18)';
    ctx.fillRect(bx, by, 26, bh);
    if (i < bars) {
      ctx.fillStyle = i >= 3 ? PAPER.brick : PAPER.gold;
      ctx.fillRect(bx, by, 26, bh);
      ctx.strokeStyle = PAPER.woodDark;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, 26, bh);
    }
  }
  ctx.fillStyle = PAPER.woodDark;
  ctx.font = `bold 12px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('GUST STRENGTH', barX + 82, y + 14);
  ctx.restore();
}

/** One labelled paper meter: bold label above a thick bordered bar. */
function drawMeter(ctx, x, y, w, label, fraction, fillColour) {
  ctx.fillStyle = PAPER.inkDark;
  ctx.font = `bold 14px ${BODY_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(120,95,55,0.25)';
  ctx.fillRect(x, y + 9, w, 17);
  ctx.fillStyle = fillColour;
  ctx.fillRect(x, y + 9, w * clamp(fraction, 0, 1), 17);
  ctx.strokeStyle = PAPER.woodDark;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y + 9, w, 17);
}

/**
 * Bottom strip, tightened: big stamina and shot meters, the COMBO chip
 * and HYPE bar in the middle, and two short control lines on the right.
 */
export function drawBottomHud(ctx, state) {
  const y = VIEW.height - 56;
  ctx.save();
  ctx.textBaseline = 'middle';
  const stripRand = makeRandom(777001);
  drawPaperSheet(ctx, 10, y - 4, VIEW.width - 20, 54, PAPER.sheet, stripRand, 3);

  const controlled = state.players.find((p) => p.id === state.controlledId);
  const stamina = controlled ? controlled.stamina : 1;
  drawMeter(ctx, 22, y + 9, 238, 'STAMINA · SHIFT SPRINT', stamina, stamina < 0.25 ? PAPER.brick : '#7d9b76');

  const charge = state.charge || 0;
  drawMeter(ctx, 278, y + 9, 238, 'SHOT POWER · HOLD SPACE', charge, charge > 0.8 ? PAPER.brick : PAPER.gold);

  // COMBO chip: a brick paper tag that flashes on each completed pass,
  // and shouts ONE-TWO when a wall-pass return lands.
  const combo = state.combo ? state.combo.count : 0;
  const chipX = 534;
  const chipY = y + 3;
  const chipW = 158;
  const chipH = 30;
  const flash = state.comboFlashT > 0 ? 1 + Math.sin(state.comboFlashT * 18) * 0.03 : 1;
  ctx.save();
  ctx.translate(chipX + chipW / 2, chipY + chipH / 2);
  ctx.scale(flash, flash);
  ctx.translate(-chipW / 2, -chipH / 2);
  ctx.fillStyle = state.oneTwoT > 0 ? PAPER.gold : combo >= 2 ? PAPER.brick : 'rgba(120,95,55,0.35)';
  ctx.fillRect(0, 0, chipW, chipH);
  ctx.strokeStyle = PAPER.woodDark;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(0, 0, chipW, chipH);
  ctx.fillStyle = PAPER.chalk;
  ctx.font = `bold 20px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  // The chip always shows the combo count; a one-two flashes it gold
  // while the floating tag over the ball carries the ONE-TWO label.
  const chipText = combo >= 2 ? `COMBO x${combo}` : state.oneTwoT > 0 ? 'ONE-TWO!' : 'COMBO —';
  ctx.fillText(chipText, chipW / 2, chipH / 2 + 1);
  ctx.restore();

  // HYPE bar: five paper blocks that fill as the crowd rises.
  const hype = state.hype || 0;
  drawMeter(ctx, 710, y + 9, 150, 'HYPE', hype, hype > 0.66 ? PAPER.brick : PAPER.gold);

  // Possession and counters under the chip, never overlapping the meters.
  const owner = state.players.find((p) => p.id === state.ball.ownerId);
  ctx.fillStyle = PAPER.inkDark;
  ctx.font = `bold 12.5px ${BODY_FONT}`;
  ctx.textAlign = 'left';
  const ownerText = owner ? `BALL ${TEAMS[owner.team].short} #${owner.num}` : 'BALL LOOSE';
  ctx.fillText(`${ownerText} · PASS ${state.stats.passesCompleted} · SHOTS ${state.stats.shots.home}`, 534, y + 42);

  // Two short control lines, large enough to read at a glance.
  ctx.textAlign = 'right';
  ctx.fillStyle = PAPER.inkDark;
  ctx.font = `bold 15px ${BODY_FONT}`;
  ctx.fillText('WASD move · CLICK pass · SPACE shoot · F tackle', VIEW.width - 22, y + 13);
  ctx.font = `14px ${BODY_FONT}`;
  ctx.fillStyle = PAPER.woodDark;
  ctx.fillText('RIGHT-CLICK through · TAB switch · P pause · R restart', VIEW.width - 22, y + 33);
  if (isMuted()) ctx.fillText('SOUND OFF (M)', VIEW.width - 22, y - 12);
  ctx.restore();
}

/** A floating paper tag over the ball while a one-two flash is live. */
export function drawOneTwoTag(ctx, state) {
  if (!state.oneTwoT || state.oneTwoT <= 0) return;
  const owner = state.players.find((p) => p.id === state.ball.ownerId);
  const x = owner ? owner.x : state.ball.x;
  const y = (owner ? owner.y : state.ball.y) - 84;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.03);
  ctx.fillStyle = PAPER.gold;
  ctx.fillRect(-52, -13, 104, 26);
  ctx.strokeStyle = PAPER.woodDark;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-52, -13, 104, 26);
  ctx.fillStyle = PAPER.inkDark;
  ctx.font = `bold 16px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ONE-TWO!', 0, 1);
  ctx.restore();
}

/** A paper ribbon banner across the middle: GOAL!, KICK OFF, and friends. */
export function drawBanner(ctx, state) {
  const banner = state.banner;
  if (!banner || banner.t > banner.duration) return;
  const pop = clamp(banner.t / 0.18, 0, 1);
  const scale = 0.8 + pop * 0.2;
  // Kickoff banners sit small and high so the centre circle, the ball
  // and both centre figures stay visible underneath; goal banners keep
  // the full celebration size.
  const compact = banner.title === 'KICK OFF' || banner.title === 'SECOND HALF';
  const cx = VIEW.width / 2;
  const cy = compact ? 204 : 266;
  const bw = compact ? 360 : 460;
  const bh = compact ? 60 : 88;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.rotate(-0.015);
  const rand = makeRandom(31337);
  drawPaperSheet(ctx, -bw / 2, -bh / 2, bw, bh, PAPER.sheet, rand, 4);
  // Ribbon tails.
  const tailY = compact ? 20 : 30;
  ctx.fillStyle = PAPER.brick;
  ctx.beginPath();
  ctx.moveTo(-bw / 2, -tailY);
  ctx.lineTo(-bw / 2 - 32, -12);
  ctx.lineTo(-bw / 2 - 20, 0);
  ctx.lineTo(-bw / 2 - 32, 12);
  ctx.lineTo(-bw / 2, tailY);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bw / 2, -tailY);
  ctx.lineTo(bw / 2 + 32, -12);
  ctx.lineTo(bw / 2 + 20, 0);
  ctx.lineTo(bw / 2 + 32, 12);
  ctx.lineTo(bw / 2, tailY);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAPER.brick;
  ctx.font = `bold ${compact ? 30 : 44}px ${CHALK_FONT}`;
  ctx.fillText(banner.title, 0, compact ? -8 : -10);
  ctx.fillStyle = PAPER.inkDark;
  ctx.font = `bold ${compact ? 13 : 17}px ${BODY_FONT}`;
  ctx.fillText(banner.sub, 0, compact ? 15 : 24);
  ctx.restore();
}

/** The title card: a big glued sheet explaining the paper final. */
export function drawTitlePanel(ctx, state, time) {
  const rand = makeRandom(4242);
  ctx.save();
  ctx.fillStyle = 'rgba(60,45,25,0.22)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 330;
  const x = (VIEW.width - w) / 2;
  const y = 180;
  drawPaperSheet(ctx, x, y, w, h, PAPER.sheet, rand, 5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAPER.brick;
  ctx.font = `bold 52px ${CHALK_FONT}`;
  ctx.fillText('PAPER CUP FINAL', VIEW.width / 2, y + 56);
  ctx.fillStyle = PAPER.inkDark;
  ctx.font = `bold 18px ${BODY_FONT}`;
  ctx.fillText('A paper-cutout soccer final — CRIMSON vs INDIGO, 2 x 60 seconds', VIEW.width / 2, y + 98);
  ctx.font = `16px ${BODY_FONT}`;
  const lines = [
    'WASD / arrows — move your standee      SHIFT — sprint (watch stamina)',
    'Mouse — aim      CLICK — pass      RIGHT-CLICK / X — through-ball',
    'Hold SPACE — charge a shot; the dotted curve bends with the WIND',
    'F — tackle      TAB / Q / E — switch player      P — pause',
    '',
    'Gusts sweep the pitch every few seconds and bend every long ball.',
    'Read the wind arrow, aim against it, and lift the paper cup!',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 138 + i * 24);
  });
  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PAPER.brick;
  ctx.font = `bold 24px ${BODY_FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', VIEW.width / 2, y + h - 34);
  ctx.restore();
}

/** Full-time chalkboard with the final score and the restart prompt. */
export function drawFullTimePanel(ctx, state) {
  const w = 500;
  const h = 226;
  const x = (VIEW.width - w) / 2;
  const y = 238;
  ctx.save();
  ctx.fillStyle = 'rgba(60,45,25,0.20)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PAPER.shadow;
  ctx.fillRect(x + 5, y + 6, w, h);
  ctx.fillStyle = PAPER.wood;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PAPER.chalkboard;
  ctx.fillRect(x + 8, y + 8, w - 16, h - 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAPER.chalk;
  ctx.font = `bold 46px ${CHALK_FONT}`;
  ctx.fillText('FULL TIME', VIEW.width / 2, y + 44);
  ctx.font = `bold 40px ${CHALK_FONT}`;
  ctx.fillText(`CRIMSON ${state.score.home} — ${state.score.away} INDIGO`, VIEW.width / 2, y + 94);
  const result = state.result;
  ctx.fillStyle = PAPER.gold;
  ctx.font = `bold 22px ${CHALK_FONT}`;
  const verdict = !result || result.winner === 'draw'
    ? 'A DRAW — THE CUP IS SHARED'
    : result.winner === 'home'
      ? 'CRIMSON LIFT THE PAPER CUP!'
      : 'INDIGO TAKE THE PAPER CUP';
  ctx.fillText(verdict, VIEW.width / 2, y + 134);
  ctx.fillStyle = PAPER.chalk;
  ctx.font = `16px ${BODY_FONT}`;
  ctx.fillText(`Passes ${state.stats.passesCompleted} · Shots ${state.stats.shots.home} · Tackles ${state.stats.tackles.home} · Saves ${state.stats.saves.home}`, VIEW.width / 2, y + 166);
  ctx.font = `bold 19px ${BODY_FONT}`;
  ctx.fillText('PRESS R OR ENTER TO PLAY AGAIN', VIEW.width / 2, y + 196);
  ctx.restore();
}

export function drawPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(60,45,25,0.35)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PAPER.chalk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 44px ${CHALK_FONT}`;
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 16);
  ctx.font = `18px ${BODY_FONT}`;
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 24);
  ctx.restore();
}
