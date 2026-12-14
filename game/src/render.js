// Painting the evening. Everything is drawn with canvas paths — sky,
// hills, lanterns, pier, angler, fish — so the game ships no image
// assets and renders identically offline. The renderer is a pure
// function of game state plus a clock for water and lantern sway.

import { BAITS, RARITIES, SPECIES, SPOTS, VIEW, WATER_Y, depthBandFor } from './config.js';
import { baitOf, scoreOf, spotOf } from './state.js';

const W = VIEW.width;
const H = VIEW.height;
const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

export function draw(ctx, game, ui = {}) {
  const spot = spotOf(game);
  const t = game.elapsed;
  drawSky(ctx, spot, t);
  drawHills(ctx, spot);
  drawWater(ctx, spot, t);
  drawShadows(ctx, game);
  drawRipples(ctx, game);
  drawPier(ctx, spot, t);
  drawAngler(ctx, game, t);
  drawLineAndBobber(ctx, game, t);
  if (game.phase === 'reeling' && game.hooked) drawHookedFish(ctx, game, t);
  drawAimMarker(ctx, game, t);
  drawHud(ctx, game);
  drawBottomBar(ctx, game);
  if (game.phase === 'charging') drawChargeBar(ctx, game);
  if (game.phase === 'reeling') drawTensionGauge(ctx, game);
  if (game.phase === 'bite') drawBiteAlert(ctx, game, t);
  if (game.phase === 'message') drawToast(ctx, game.message);
  if (game.phase === 'caught' && game.card) drawCatchCard(ctx, game, t);
  if (game.phase === 'title') drawTitle(ctx, game, t);
  if (game.phase === 'end') drawEnd(ctx, game);
  if (ui.journalOpen) drawJournal(ctx, game);
}

function gradient(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  return g;
}

function drawSky(ctx, spot, t) {
  ctx.fillStyle = gradient(ctx, 0, WATER_Y, spot.sky);
  ctx.fillRect(0, 0, W, WATER_Y + 2);
  // Stars fade in toward the top of the sky; positions are a fixed
  // scatter so the frame is stable between screenshot runs.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % W;
    const y = (i * 97.7) % 210;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.globalAlpha = twinkle * (1 - y / 260);
    ctx.fillRect(x, y, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
  }
  ctx.globalAlpha = 1;
  // Moon with a soft halo, low over the far shore.
  const mx = 1052;
  const my = 118;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 120);
  halo.addColorStop(0, 'rgba(255,240,200,0.5)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 130, my - 130, 260, 260);
  ctx.fillStyle = '#fdf3d8';
  ctx.beginPath();
  ctx.arc(mx, my, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,200,160,0.55)';
  for (const [dx, dy, r] of [[-10, -6, 7], [12, 10, 5], [4, -16, 4]]) {
    ctx.beginPath();
    ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // The last of the sunset, a warm band hugging the horizon.
  ctx.fillStyle = gradient(ctx, WATER_Y - 90, WATER_Y, ['rgba(242,166,90,0)', 'rgba(242,166,90,0.35)']);
  ctx.fillRect(0, WATER_Y - 90, W, 90);
}

function drawHills(ctx, spot) {
  ctx.fillStyle = spot.hill;
  ctx.globalAlpha = 0.55;
  ridge(ctx, 332, 26, 0.011, 1.3);
  ctx.globalAlpha = 0.85;
  ridge(ctx, 366, 20, 0.017, 4.1);
  ctx.globalAlpha = 1;
  // Pine silhouettes along the far ridge.
  ctx.fillStyle = spot.hill;
  for (let i = 0; i < 26; i++) {
    const x = 30 + i * 49 + ((i * 37) % 23);
    const base = 372 - Math.sin(x * 0.017 + 4.1) * 20;
    const h = 26 + ((i * 53) % 30);
    pine(ctx, x, base, h);
  }
}

function ridge(ctx, baseY, amp, freq, phase) {
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 16) {
    ctx.lineTo(x, baseY - Math.sin(x * freq + phase) * amp - Math.sin(x * freq * 2.7 + phase) * amp * 0.35);
  }
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();
}

function pine(ctx, x, baseY, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x - h * 0.26, baseY);
  ctx.lineTo(x + h * 0.26, baseY);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, spot, t) {
  ctx.fillStyle = gradient(ctx, WATER_Y, H, spot.water);
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Moon glitter: short bright dashes in a column under the moon.
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 8 + i * 6.4;
    const spread = 26 + i * 2.6;
    const x = 1052 + Math.sin(i * 12.9 + t * 1.4) * spread * 0.6;
    ctx.fillStyle = `rgba(253,243,216,${0.34 - i * 0.006})`;
    ctx.fillRect(x - spread / 2, y, spread, 2);
  }
  // Slow horizontal wave lines across the whole surface.
  ctx.strokeStyle = 'rgba(180,220,255,0.13)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 9; row++) {
    const y = WATER_Y + 16 + row * 34;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const yy = y + Math.sin(x * 0.02 + t * 1.1 + row * 1.9) * 2.4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Depth band hints: faint labels where each cast range lands.
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = 'rgba(200,225,255,0.4)';
  ctx.textAlign = 'center';
  ctx.fillText('REED SHALLOWS', 575, H - 64);
  ctx.fillText('MIDWATER', 850, H - 64);
  ctx.fillText('DEEP CHANNEL', 1095, H - 64);
  ctx.textAlign = 'left';
}

function drawFishShape(ctx, x, y, size, hue, sat, flip, wag, alpha = 1, glow = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -1 : 1, 1);
  ctx.globalAlpha = alpha;
  if (glow) {
    ctx.shadowColor = 'rgba(255,220,130,0.9)';
    ctx.shadowBlur = 26;
  }
  const body = `hsl(${hue} ${sat}% 58%)`;
  const dark = `hsl(${hue} ${sat}% 38%)`;
  // Tail, wagging around its root.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-size * 0.42, 0);
  ctx.lineTo(-size * 0.72, -size * 0.3 + wag * size * 0.12);
  ctx.lineTo(-size * 0.66, wag * size * 0.12);
  ctx.lineTo(-size * 0.72, size * 0.3 + wag * size * 0.12);
  ctx.closePath();
  ctx.fill();
  // Body: a plump teardrop, nose to the right.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(size * 0.55, 0);
  ctx.bezierCurveTo(size * 0.3, -size * 0.34, -size * 0.3, -size * 0.3, -size * 0.48, 0);
  ctx.bezierCurveTo(-size * 0.3, size * 0.3, size * 0.3, size * 0.34, size * 0.55, 0);
  ctx.fill();
  // Belly light and a dorsal stripe.
  ctx.fillStyle = `hsl(${hue} ${sat}% 78%)`;
  ctx.beginPath();
  ctx.ellipse(size * 0.05, size * 0.13, size * 0.34, size * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(-size * 0.02, -size * 0.2, size * 0.3, size * 0.09, -0.12, 0, Math.PI * 2);
  ctx.fill();
  // Gill curve and eye.
  ctx.strokeStyle = dark;
  ctx.lineWidth = Math.max(1.4, size * 0.03);
  ctx.beginPath();
  ctx.arc(size * 0.3, 0, size * 0.17, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#10202e';
  ctx.beginPath();
  ctx.arc(size * 0.4, -size * 0.07, Math.max(1.8, size * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShadows(ctx, game) {
  for (const s of game.shadows) {
    const wag = Math.sin(s.phase) * 0.7;
    drawFishShape(ctx, s.x, s.y, s.size, s.hue, 30, s.vx < 0, wag, 0.16);
  }
}

function drawRipples(ctx, game) {
  ctx.lineWidth = 1.8;
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(210,235,255,${Math.max(0, r.alpha)})`;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPier(ctx, spot, t) {
  // Deck planks running in from the left bank.
  ctx.fillStyle = '#3a2c26';
  ctx.fillRect(0, 398, 392, 16);
  ctx.fillStyle = '#4a382e';
  for (let x = 6; x < 392; x += 34) ctx.fillRect(x, 398, 28, 5);
  // Posts dropping into the water, with lantern reflections below.
  ctx.fillStyle = '#2c211c';
  for (const x of [70, 200, 356]) ctx.fillRect(x, 414, 13, 96);
  // Lantern posts and a sagging string of paper lanterns over the pier.
  ctx.strokeStyle = 'rgba(20,16,24,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 300);
  ctx.quadraticCurveTo(200, 352, 384, 296);
  ctx.stroke();
  ctx.fillStyle = '#241a20';
  ctx.fillRect(18, 296, 9, 104);
  ctx.fillRect(378, 292, 9, 108);
  const lanternColors = ['#f6b352', '#e88ca0', '#f2d38a', '#7fd0c0', '#f6b352', '#e88ca0'];
  for (let i = 0; i < 6; i++) {
    const u = 0.08 + i * 0.168;
    const x = (1 - u) * (1 - u) * 24 + 2 * (1 - u) * u * 200 + u * u * 384;
    const y = (1 - u) * (1 - u) * 300 + 2 * (1 - u) * u * 352 + u * u * 296;
    const sway = Math.sin(t * 1.3 + i * 1.9) * 3;
    lantern(ctx, x + sway, y + 16, lanternColors[i], t + i);
    // Reflection shimmer.
    ctx.fillStyle = 'rgba(246,179,82,0.16)';
    ctx.fillRect(x + sway - 9, WATER_Y + 10, 18, 44 + Math.sin(t * 2 + i) * 8);
  }
  // Reeds at the pier foot.
  ctx.strokeStyle = '#1e4034';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const x = 396 + i * 9 + ((i * 29) % 7);
    const h = 34 + ((i * 41) % 30);
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y + 8);
    ctx.quadraticCurveTo(x + Math.sin(t + i) * 4, WATER_Y - h * 0.6, x + Math.sin(t * 0.8 + i * 2) * 7, WATER_Y - h);
    ctx.stroke();
  }
}

function lantern(ctx, x, y, color, t) {
  const flicker = 0.88 + 0.12 * Math.sin(t * 7.3);
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
  glow.addColorStop(0, 'rgba(255,205,120,0.55)');
  glow.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 46, y - 46, 92, 92);
  ctx.fillStyle = color;
  ctx.globalAlpha = flicker;
  ctx.beginPath();
  ctx.ellipse(x, y, 13, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(90,50,30,0.5)';
  ctx.lineWidth = 1.2;
  for (const dx of [-7, 0, 7]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * 0.4, y, 6, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#5a3a26';
  ctx.fillRect(x - 6, y - 19, 12, 4);
  ctx.fillRect(x - 6, y + 15, 12, 4);
}

function rodTipFor(game) {
  // The rod bends with charge and with line tension.
  let bend = 0;
  if (game.phase === 'charging') bend = game.charge * 34;
  if (game.phase === 'reeling') bend = 14 + game.reel.tension * 0.34;
  if (game.phase === 'bite') bend = 26;
  return { x: 356 - bend * 0.4, y: 252 + bend };
}

function drawAngler(ctx, game, t) {
  const x = 268;
  const base = 398;
  const bob = Math.sin(t * 1.6) * 1.6;
  // Legs and boots.
  ctx.strokeStyle = '#22304a';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  line(ctx, x, base - 52, x - 12, base - 4);
  line(ctx, x, base - 52, x + 16, base - 4);
  // Coat.
  ctx.fillStyle = '#31556e';
  ctx.beginPath();
  ctx.moveTo(x - 17, base - 118 + bob);
  ctx.lineTo(x + 19, base - 118 + bob);
  ctx.lineTo(x + 14, base - 44);
  ctx.lineTo(x - 14, base - 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2a65a';
  ctx.fillRect(x - 17, base - 118 + bob, 36, 7); // scarf band
  // Head and wide hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(x + 3, base - 134 + bob, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#274b63';
  ctx.beginPath();
  ctx.ellipse(x + 3, base - 144 + bob, 27, 7, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 3, base - 150 + bob, 15, 10, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Arms reaching to the rod grip, and the rod itself, bent by the fight.
  const grip = { x: x + 34, y: base - 104 + bob };
  ctx.strokeStyle = '#31556e';
  ctx.lineWidth = 10;
  line(ctx, x + 12, base - 108 + bob, grip.x, grip.y);
  line(ctx, x + 8, base - 96 + bob, grip.x - 8, grip.y + 14);
  const tip = rodTipFor(game);
  ctx.strokeStyle = '#6e4a2f';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 22);
  ctx.quadraticCurveTo((grip.x + tip.x) / 2 + 16, (grip.y + tip.y) / 2 - 18, tip.x, tip.y);
  ctx.stroke();
  // A bucket by the boots, filling with the evening's catch.
  ctx.fillStyle = '#7a4a3a';
  ctx.beginPath();
  ctx.moveTo(x - 52, base - 30);
  ctx.lineTo(x - 16, base - 30);
  ctx.lineTo(x - 21, base);
  ctx.lineTo(x - 47, base);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8c8dc';
  ctx.beginPath();
  ctx.ellipse(x - 34, base - 30, 18, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (game.catches > 0) {
    const wag = Math.sin(t * 6) * 0.8;
    drawFishShape(ctx, x - 34, base - 36, 34, 205, 40, false, wag, 0.95);
  }
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function bobberPoint(game, t) {
  if (game.phase === 'flying' && game.flight) {
    const f = game.flight;
    const u = Math.min(1, f.t / f.dur);
    const x = f.fromX + (f.toX - f.fromX) * u;
    const y = f.fromY + (f.toY - f.fromY) * u - Math.sin(u * Math.PI) * 150;
    return { x, y, flying: true };
  }
  if (game.bobber) {
    let dip = Math.sin(t * 2.2) * 2.5;
    if (game.phase === 'waiting' && game.nibbling) dip += 6;
    if (game.phase === 'bite') dip += 13;
    if (game.phase === 'reeling') dip = 10;
    return { x: game.bobber.x, y: WATER_Y + dip, flying: false };
  }
  return null;
}

function drawLineAndBobber(ctx, game, t) {
  const tip = rodTipFor(game);
  const point = bobberPoint(game, t);
  if (!point) {
    // Idle: the lure dangles from the rod tip.
    const sway = Math.sin(t * 1.8) * 5;
    ctx.strokeStyle = 'rgba(230,240,250,0.65)';
    ctx.lineWidth = 1.4;
    line(ctx, tip.x, tip.y, tip.x + sway, tip.y + 44);
    bobber(ctx, tip.x + sway, tip.y + 50);
    return;
  }
  ctx.strokeStyle = 'rgba(230,240,250,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  if (game.phase === 'reeling' && game.reel) {
    // Taut line straight to the fish.
    ctx.lineTo(game.reel.fishX, game.reel.fishY);
  } else {
    const sag = point.flying ? 26 : 58;
    ctx.quadraticCurveTo((tip.x + point.x) / 2, Math.max(tip.y, point.y) + sag * 0.4, point.x, point.y);
  }
  ctx.stroke();
  if (game.phase !== 'reeling') bobber(ctx, point.x, point.y);
}

function bobber(ctx, x, y) {
  ctx.fillStyle = '#e8eef4';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#d64545';
  ctx.beginPath();
  ctx.arc(x, y, 8, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(x - 1.6, y - 15, 3.2, 8);
}

function drawHookedFish(ctx, game, t) {
  const { species, sizeScale } = game.hooked;
  const reel = game.reel;
  const wag = Math.sin(t * (7 + reel.surge * 7)) * (0.5 + reel.surge * 0.7);
  const glow = species.rarity === 'legendary' || species.rarity === 'epic';
  drawFishShape(ctx, reel.fishX, reel.fishY, species.size * sizeScale, species.hue, species.sat, true, wag, 0.96, glow);
  if (reel.surge > 0.4 && Math.sin(t * 9) > 0.2) {
    ctx.fillStyle = 'rgba(220,240,255,0.75)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(reel.fishX + (i - 2) * 16, WATER_Y + 4 - Math.abs(Math.sin(t * 8 + i)) * 16, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawAimMarker(ctx, game, t) {
  if (game.phase !== 'aim' && game.phase !== 'charging') return;
  const x = 430 + game.aim * 760;
  const pulse = 1 + Math.sin(t * 3.4) * 0.12;
  ctx.strokeStyle = 'rgba(242,193,78,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(x, WATER_Y + 6, 30 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, WATER_Y + 6, 12 * pulse, 4 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,236,190,0.95)';
  ctx.textAlign = 'center';
  ctx.fillText(depthBandFor(game.aim).label, x, WATER_Y - 16);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10,18,32,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,235,0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawHud(ctx, game) {
  panel(ctx, 18, 16, 452, 64);
  const mins = Math.floor(game.timeLeft / 60);
  const secs = Math.floor(game.timeLeft % 60);
  ctx.fillStyle = game.timeLeft < 20 && game.phase !== 'title' ? '#ff9d8a' : '#fdf3d8';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, 36, 58);
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = 'rgba(200,225,255,0.75)';
  ctx.fillText('EVENING LEFT', 38, 34);
  ctx.fillStyle = '#f2c14e';
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(`${game.coins} coins`, 150, 58);
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = 'rgba(200,225,255,0.75)';
  ctx.fillText(`SCORE ${scoreOf(game)} · JOURNAL ${Object.keys(game.journal).length}/${SPECIES.length}`, 152, 34);
  if (game.streak >= 2) {
    ctx.fillStyle = '#7fd08c';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`streak x${game.streak}`, 372, 56);
  }
  // Recent events, quiet in the corner under the HUD.
  ctx.font = `500 13.5px ${FONT}`;
  game.log.slice(0, 4).forEach((entry, i) => {
    ctx.fillStyle = `rgba(220,235,250,${0.92 - i * 0.2})`;
    ctx.fillText(entry, 24, 112 + i * 20);
  });
}

function drawBottomBar(ctx, game) {
  panel(ctx, 18, H - 52, W - 36, 40, 0.55);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = '#eaf2fa';
  const hint = {
    title: 'Press SPACE or click to start the evening',
    aim: 'Move mouse / ← → to aim · HOLD Space to charge the cast · 1-3 bait · Q/E spot · J journal',
    charging: 'Release to cast — full power overshoots the marker!',
    flying: '…',
    waiting: 'Wait for the bobber to dip under…',
    bite: 'STRIKE! Press Space NOW!',
    reeling: 'HOLD to reel, RELEASE when it surges — keep tension in the green',
    caught: 'Press Space to cast again',
    message: '',
    end: 'Press Space for another evening',
  }[game.phase];
  ctx.fillText(hint, 36, H - 26);
  // Spot and bait chips on the right of the bar.
  const spot = spotOf(game);
  const bait = baitOf(game);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f2d38a';
  const glowText = bait.finite ? ` (${game.glowbait} left)` : '';
  ctx.fillText(`${spot.name} · ${bait.name}${glowText}`, W - 36, H - 26);
  ctx.textAlign = 'left';
}

function drawChargeBar(ctx, game) {
  const x = 470;
  const y = 120;
  const w = 340;
  panel(ctx, x - 16, y - 34, w + 32, 66, 0.7);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = '#fdf3d8';
  ctx.fillText('CAST POWER', x, y - 12);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 16, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fd08c');
  grad.addColorStop(0.65, '#f2c14e');
  grad.addColorStop(1, '#e85d4f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w * game.charge, 16, 8);
  ctx.fill();
}

function drawTensionGauge(ctx, game) {
  const reel = game.reel;
  const x = W - 92;
  const y = 150;
  const h = 330;
  panel(ctx, x - 34, y - 46, 92, h + 96, 0.7);
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = '#fdf3d8';
  ctx.textAlign = 'center';
  ctx.fillText('TENSION', x + 12, y - 24);
  // Zones: slack (blue) at the bottom, green in the middle, red on top.
  const zones = [
    [0, 14, '#5ab0e8'],
    [14, 62, '#7fd08c'],
    [62, 92, '#f2c14e'],
    [92, 130, '#e85d4f'],
  ];
  for (const [lo, hi, color] of zones) {
    const yTop = y + h - (hi / 130) * h;
    const yBot = y + h - (lo / 130) * h;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(x, yTop, 24, yBot - yTop);
  }
  ctx.globalAlpha = 1;
  const needleY = y + h - (reel.tension / 130) * h;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - 8, needleY);
  ctx.lineTo(x + 32, needleY - 7);
  ctx.lineTo(x + 32, needleY + 7);
  ctx.closePath();
  ctx.fill();
  // Progress: how close the fish is to the pier.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x, y + h + 18, 24, 10);
  ctx.fillStyle = '#f2d38a';
  ctx.fillRect(x, y + h + 18, 24 * reel.progress, 10);
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = 'rgba(220,235,250,0.85)';
  ctx.fillText(reel.surge > 0.4 ? 'IT RUNS!' : reel.holding ? 'reeling…' : 'resting', x + 12, y + h + 48);
  ctx.textAlign = 'left';
}

function drawBiteAlert(ctx, game, t) {
  const x = game.bobber.x;
  const bounce = Math.abs(Math.sin(t * 10)) * 10;
  ctx.font = `900 54px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.strokeStyle = 'rgba(60,30,0,0.85)';
  ctx.lineWidth = 7;
  ctx.strokeText('!', x, WATER_Y - 56 - bounce);
  ctx.fillText('!', x, WATER_Y - 56 - bounce);
  ctx.textAlign = 'left';
}

function drawToast(ctx, text) {
  ctx.font = `700 24px ${FONT}`;
  const w = ctx.measureText(text).width + 56;
  panel(ctx, (W - w) / 2, 150, w, 56, 0.78);
  ctx.fillStyle = '#ffe9d6';
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, 187);
  ctx.textAlign = 'left';
}

function stars(ctx, count, x, y, size = 15) {
  ctx.font = `${size}px ${FONT}`;
  ctx.fillStyle = '#f2c14e';
  ctx.fillText('★'.repeat(count), x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillText('★'.repeat(5 - count), x + ctx.measureText('★'.repeat(count)).width, y);
}

function drawCatchCard(ctx, game, t) {
  const card = game.card;
  const { species } = card;
  const rarity = RARITIES[species.rarity];
  const w = 520;
  const h = 300;
  const x = (W - w) / 2;
  const y = 150;
  panel(ctx, x, y, w, h, 0.88);
  ctx.strokeStyle = rarity.color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = rarity.color;
  ctx.fillText(`${rarity.label.toUpperCase()}${card.isNew ? ' · NEW IN THE JOURNAL' : ''}`, W / 2, y + 40);
  const wag = Math.sin(t * 5) * 0.6;
  drawFishShape(ctx, W / 2, y + 118, Math.min(190, species.size * card.sizeScale * 1.25), species.hue, species.sat, false, wag, 1, rarity.stars >= 4);
  ctx.font = `800 34px ${FONT}`;
  ctx.fillStyle = '#fdf3d8';
  ctx.fillText(species.name, W / 2, y + 196);
  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = '#cfe2f2';
  const streakText = card.streakBonus > 0 ? ` (streak +${card.streakBonus})` : '';
  ctx.fillText(`${card.kg.toFixed(2)} kg · +${card.earned} coins${streakText}`, W / 2, y + 226);
  ctx.font = `italic 500 15px ${FONT}`;
  ctx.fillStyle = 'rgba(210,228,245,0.8)';
  ctx.fillText(species.note, W / 2, y + 254);
  stars(ctx, rarity.stars, W / 2 - 42, y + 282, 17);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game, t) {
  ctx.fillStyle = 'rgba(8,14,28,0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = `900 76px ${FONT}`;
  ctx.fillStyle = '#fdf3d8';
  ctx.shadowColor = 'rgba(242,166,90,0.65)';
  ctx.shadowBlur = 34;
  ctx.fillText('Lanterntide Angler', W / 2, 190);
  ctx.shadowBlur = 0;
  ctx.font = `600 21px ${FONT}`;
  ctx.fillStyle = '#e8f0f8';
  ctx.fillText('One pier, three minutes of dusk, twelve fish worth catching.', W / 2, 232);
  ctx.font = `500 17px ${FONT}`;
  ctx.fillStyle = 'rgba(216,232,246,0.92)';
  const lines = [
    'Aim with the mouse, HOLD to charge the cast, release to throw.',
    'Strike the instant the bobber dips. Then work the tension:',
    'reel while it rests, ease off when it runs — red snaps, slack loses.',
    'Fill the journal: every new species is worth 25 bonus points.',
  ];
  lines.forEach((text, i) => ctx.fillText(text, W / 2, 292 + i * 28));
  const pulse = 0.72 + 0.28 * Math.sin(t * 3);
  ctx.font = `800 24px ${FONT}`;
  ctx.fillStyle = `rgba(242,193,78,${pulse})`;
  ctx.fillText('Press SPACE or click to begin', W / 2, 452);
  ctx.font = `500 14px ${FONT}`;
  ctx.fillStyle = 'rgba(200,220,240,0.75)';
  ctx.fillText('1-3 bait · Q/E fishing spot · J journal · M mute · touch works too', W / 2, 492);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(8,14,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  const w = 560;
  const h = 372;
  const x = (W - w) / 2;
  const y = 128;
  panel(ctx, x, y, w, h, 0.9);
  ctx.textAlign = 'center';
  ctx.font = `900 42px ${FONT}`;
  ctx.fillStyle = '#fdf3d8';
  ctx.fillText('The lanterns go out', W / 2, y + 62);
  ctx.font = `800 30px ${FONT}`;
  ctx.fillStyle = '#f2c14e';
  ctx.fillText(`Score ${scoreOf(game)}`, W / 2, y + 112);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = '#dbe9f5';
  const distinct = Object.keys(game.journal).length;
  const rows = [
    `${game.coins} coins from ${game.catches} fish (${game.casts} casts, ${game.escapes} got away)`,
    `Journal: ${distinct} of ${SPECIES.length} species (+${distinct * 25} bonus)`,
    `Best streak: ${game.bestStreak} in a row`,
  ];
  rows.forEach((text, i) => ctx.fillText(text, W / 2, y + 156 + i * 30));
  // The evening's best fish, by weight.
  let best = null;
  for (const [id, entry] of Object.entries(game.journal)) {
    if (!best || entry.bestKg > best.entry.bestKg) best = { id, entry };
  }
  if (best) {
    const species = SPECIES.find((s) => s.id === best.id);
    drawFishShape(ctx, W / 2, y + 282, Math.min(170, species.size * 1.2), species.hue, species.sat, false, 0.3, 1, species.rarity === 'legendary');
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = '#f2d38a';
    ctx.fillText(`Heaviest: ${species.name}, ${best.entry.bestKg.toFixed(2)} kg`, W / 2, y + 332);
  }
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = '#7fd08c';
  ctx.fillText('Press SPACE for another evening · J for the journal', W / 2, y + h - 18);
  ctx.textAlign = 'left';
}

function drawJournal(ctx, game) {
  ctx.fillStyle = 'rgba(8,14,28,0.66)';
  ctx.fillRect(0, 0, W, H);
  const w = 880;
  const h = 520;
  const x = (W - w) / 2;
  const y = 84;
  panel(ctx, x, y, w, h, 0.94);
  ctx.font = `900 32px ${FONT}`;
  ctx.fillStyle = '#fdf3d8';
  ctx.fillText('Angler’s Journal', x + 36, y + 52);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = 'rgba(205,226,245,0.85)';
  ctx.fillText(`${Object.keys(game.journal).length} of ${SPECIES.length} species landed · each new one adds 25 to the score · J to close`, x + 36, y + 80);
  SPECIES.forEach((species, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = x + 36 + col * 288;
    const cy = y + 112 + row * 100;
    const entry = game.journal[species.id];
    const rarity = RARITIES[species.rarity];
    ctx.strokeStyle = entry ? rarity.color : 'rgba(150,180,210,0.25)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx, cy, 264, 88, 10);
    ctx.stroke();
    if (entry) {
      drawFishShape(ctx, cx + 62, cy + 38, Math.min(96, species.size), species.hue, species.sat, false, 0.25, 1, rarity.stars >= 4);
      ctx.font = `700 15.5px ${FONT}`;
      ctx.fillStyle = '#f4ecd8';
      ctx.fillText(species.name, cx + 118, cy + 34);
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = rarity.color;
      ctx.fillText(`${rarity.label} · ${'★'.repeat(rarity.stars)}`, cx + 118, cy + 54);
      ctx.fillStyle = 'rgba(210,228,245,0.85)';
      ctx.fillText(`x${entry.count} · best ${entry.bestKg.toFixed(2)} kg`, cx + 118, cy + 74);
    } else {
      drawFishShape(ctx, cx + 62, cy + 38, Math.min(96, species.size), 220, 12, false, 0.25, 0.22);
      ctx.font = `700 15.5px ${FONT}`;
      ctx.fillStyle = 'rgba(190,210,230,0.6)';
      ctx.fillText('???', cx + 118, cy + 34);
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText(`${rarity.label} · ${species.band}`, cx + 118, cy + 54);
      ctx.fillText('not yet landed', cx + 118, cy + 74);
    }
  });
}
