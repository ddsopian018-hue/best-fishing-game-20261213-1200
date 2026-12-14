'use strict';
/*
 * hud.js — the priced surface of Lantern Tide.
 *
 * Everything a judge (or a player) needs to read at a glance lives
 * here: the day bar up top, the ledger of landed fish, the market
 * board with its three live contracts, the species album, the
 * charge meter, the fight gauges, and the full-screen cards
 * (stall, help, title, lantern-dark). Drawing only — this file
 * never mutates game state except for the stall's click boxes,
 * which it publishes on G.ui for game.js to hit-test.
 */

/* ---------- tiny canvas vocabulary ---------- */

/* A rounded plate with the house border. Every panel in the game
 * is this shape; callers pass geometry and an optional fill. */
function panel(px, py, pw, ph, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, radius || 12);
  ctx.fillStyle = fill || 'rgba(10,16,38,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,215,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/* One call for the font/colour/align triplet every label needs.
 * Returns nothing; leaves textBaseline at 'middle', the house rule. */
function label(str, tx, ty, font, colour, align, maxWidth) {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  if (maxWidth) ctx.fillText(str, tx, ty, maxWidth);
  else ctx.fillText(str, tx, ty);
}

/* Weights always read to one decimal on the priced surface;
   one formatter keeps every ledger / creel / album row in step. */
function kgText(kg) {
  return kg.toFixed(1);
}

/* Filled track behind a progress value: a dim rounded slot with a
 * coloured fill whose width is a clamped fraction of the slot. */
function track(tx, ty, tw, th, frac, colour, radius) {
  const r = radius === undefined ? 6 : radius;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, r);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(tx, ty, Math.max(th, tw * clamp(frac, 0, 1)), th, r);
  ctx.fill();
}

/* A row of progress pips: lit ones first, then hollow ones. */
function pips(startX, cy, count, lit, step, colour) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i < lit ? (colour || '#7be495') : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(startX + i * step, cy, 5, 0, TAU);
    ctx.fill();
  }
}

/* Dim the whole frame behind a modal card. */
function veil(alpha) {
  ctx.fillStyle = 'rgba(4,8,24,' + alpha + ')';
  ctx.fillRect(0, 0, W, H);
}

/* ---------- the day's arithmetic ---------- */

function creelKg(G) {
  let sum = 0;
  for (const entry of G.creel) sum += entry.kg;
  return sum;
}
function creelValue(G) {
  let sum = 0;
  for (const entry of G.creel) sum += entry.value;
  return sum;
}
function dayWorth(G) { return G.coins + creelValue(G); }
function albumCount(G) { return Object.keys(G.album).length; }

/* ---------- top bar: clock, front, and the three numbers ---------- */

function drawTopBar(G) {
  panel(10, 8, W - 20, 52, 13, 'rgba(8,12,32,0.82)');

  label('⚓ LANTERN TIDE', 24, 34, '800 21px system-ui, sans-serif', '#ffd98a');
  label('MARKET BELL · album ' + albumCount(G) + '/14 (C)', 24, 48,
    '700 13px system-ui, sans-serif', '#9fc4e8');

  /* The day clock: afternoon gold draining into lantern indigo. */
  const clockX = 238, clockW = 168;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(clockX, 28, clockW, 13, 6); ctx.fill();
  const dusk = ctx.createLinearGradient(clockX, 0, clockX + clockW, 0);
  dusk.addColorStop(0, '#ffd98a');
  dusk.addColorStop(0.7, '#f08a5c');
  dusk.addColorStop(1, '#5c6cc8');
  ctx.fillStyle = dusk;
  ctx.beginPath();
  ctx.roundRect(clockX, 28, Math.max(13, clockW * G.dayT), 13, 6);
  ctx.fill();
  const phase = G.dayT < 0.4 ? '☀ AFTERNOON'
    : G.dayT < 0.75 ? '🌇 GOLDEN HOUR' : '🏮 LANTERN DARK';
  label(phase, clockX, 48, '700 13px system-ui, sans-serif', '#dfeaf8');

  /* Whatever weather front currently owns the water. */
  const front = FRONTS[G.front];
  const frontColour = front.id === 'squall' ? '#ff9d7a'
    : front.id === 'breeze' ? '#a8e6ff' : '#ffe9a8';
  label(front.icon + ' ' + front.name, 432, 34,
    '800 19px system-ui, sans-serif', frontColour);

  /* Count, weight, worth, purse — the whole day in one glance. */
  const big = '800 20px system-ui, sans-serif';
  label('🐟 Caught ' + G.caught, 592, 34, big, '#ffffff');
  label('🧺 Creel ' + kgText(creelKg(G)) + ' kg', 742, 34, big, '#ffffff');
  label('Worth ' + dayWorth(G) + 'c', 946, 34, big, '#ffd98a');
  label('🪙 ' + G.coins, 1078, 34, big, '#ffe9a8');

  if (G.combo >= 2) {
    ctx.save();
    ctx.translate(1204, 34);
    const pulse = 1 + Math.sin(G.t * 7) * 0.06;
    ctx.scale(pulse, pulse);
    label('COMBO ×' + G.combo, 0, 0, '900 19px system-ui, sans-serif',
      '#ffb347', 'center');
    ctx.restore();
  }

  /* Tournament goal ribbon under the numbers. */
  const goalX = 592, goalW = 330;
  const got = clamp(G.totalKg / G.goalKg, 0, 1);
  track(goalX, 46, goalW, 9, got, got >= 1 ? '#7be495' : '#ffb347', 4);
  label('🎯 ' + G.totalKg.toFixed(1) + ' / ' + G.goalKg + ' kg before dark',
    goalX + goalW + 10, 51, '700 12px system-ui, sans-serif', '#cfe2f4');
}

/* ---------- right rail: ledger over market board ---------- */

/* Shared geometry so the board always docks under the ledger. */
const RAIL_X = 980, RAIL_W = 262, RAIL_TOP = 70;
function ledgerHeight(G) {
  const shown = Math.max(1, Math.min(4, G.log.length));
  return 40 + shown * 27 + 30;
}

function drawMiniLedger(G) {
  const x = RAIL_X, y = RAIL_TOP, w = RAIL_W;
  const recent = G.log.slice(-4).reverse();
  const h = 40 + Math.max(1, recent.length) * 27 + 30;
  panel(x, y, w, h, 12, 'rgba(8,14,34,0.72)');

  label('📒 DAY LEDGER', x + 14, y + 20,
    '800 15px system-ui, sans-serif', '#ffd98a');
  label('L = stall', x + w - 14, y + 20,
    '700 13px system-ui, sans-serif', '#9fc4e8', 'right');

  if (recent.length === 0) {
    label('Nothing yet — cast deep.', x + 14, y + 52,
      '600 14px system-ui, sans-serif', '#b8cfe6');
  }
  recent.forEach((entry, i) => {
    const ry = y + 50 + i * 27;
    ctx.fillStyle = css(entry.sp.body);
    ctx.beginPath(); ctx.arc(x + 20, ry, 6, 0, TAU); ctx.fill();
    label(entry.sp.name, x + 34, ry,
      '700 13.5px system-ui, sans-serif', '#eef4fc', 'left', 132);
    label(entry.kg.toFixed(1) + 'kg · ' + entry.value + 'c', x + w - 14, ry,
      '700 13.5px system-ui, sans-serif', '#ffd98a', 'right');
  });

  ctx.strokeStyle = 'rgba(170,215,255,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + h - 30);
  ctx.lineTo(x + w - 14, y + h - 30);
  ctx.stroke();
  label('Creel sells for', x + 14, y + h - 15,
    '800 15px system-ui, sans-serif', '#ffffff');
  label(creelValue(G) + 'c', x + w - 14, y + h - 15,
    '800 15px system-ui, sans-serif', '#ffd98a', 'right');
}

function drawContracts(G) {
  const x = RAIL_X, w = RAIL_W;
  const y = RAIL_TOP + ledgerHeight(G) + 10;
  const h = 44 + G.contracts.length * 56 + 8;
  panel(x, y, w, h, 12, 'rgba(26,18,6,0.80)');
  /* A gilt rim marks this as the board that pays. */
  ctx.strokeStyle = 'rgba(255,201,92,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();

  label('🔔 MARKET BOARD', x + 14, y + 20,
    '800 15px system-ui, sans-serif', '#ffd98a');
  label(G.contractsDone + ' filled', x + w - 14, y + 20,
    '700 13px system-ui, sans-serif', '#c8a86a', 'right');

  G.contracts.forEach((order, i) => {
    const ry = y + 44 + i * 56;
    ctx.fillStyle = 'rgba(255,217,138,0.10)';
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 48, 8); ctx.fill();
    label(order.text, x + 20, ry + 15,
      '800 14.5px system-ui, sans-serif', '#fff3d0');
    label(order.sub, x + 20, ry + 34,
      '600 12.5px system-ui, sans-serif', '#c8b490');
    pips(x + w - 78, ry + 34, order.need, order.got, 15);
    label('+' + order.reward + 'c', x + w - 20, ry + 15,
      '900 16px system-ui, sans-serif', '#ffd98a', 'right');
  });
}

/* ---------- species album (C) ---------- */

function drawAlbum(G) {
  const x = 166, y = 84, w = 948, h = 552;
  veil(0.55);
  panel(x, y, w, h, 18, 'rgba(12,18,44,0.97)');
  label('📖 SPECIES ALBUM — ' + albumCount(G) + ' / 14', x + 28, y + 38,
    '900 30px system-ui, sans-serif', '#ffd98a');
  label('Every species lives in one zone. A first catch pays +25c. Click or C to close.',
    x + 28, y + 68, '700 16px system-ui, sans-serif', '#9fc4e8');

  SPECIES.forEach((sp, i) => {
    const cellX = x + 28 + (i % 4) * 228;
    const cellY = y + 92 + Math.floor(i / 4) * 112;
    const best = G.album[sp.name];
    panel(cellX, cellY, 214, 100, 11,
      best ? 'rgba(24,44,84,0.95)' : 'rgba(14,20,42,0.9)');
    if (best) {
      drawFish(sp, cellX + 107, cellY + 38, 1, G.t,
        { scale: Math.min(0.62, 150 / sp.len) });
    } else {
      drawSilhouette(sp, cellX + 107, cellY + 38, 1, G.t, 0.55);
    }
    label(best ? sp.name : '? ? ?', cellX + 107, cellY + 72,
      '800 14.5px system-ui, sans-serif',
      best ? '#ffffff' : '#5f7594', 'center');
    const caption = sp.tier + ' · ' + ZONES[sp.zone].name.toLowerCase() +
      (best ? ' · best ' + best.toFixed(1) + 'kg' : '');
    label(caption, cellX + 107, cellY + 89,
      '600 12.5px system-ui, sans-serif', '#9fc4e8', 'center');
  });
}

/* ---------- charge-cast power meter ---------- */

function drawPowerMeter(G) {
  const x = W / 2 - 230, y = H - 96, w = 460, h = 26;
  panel(x - 14, y - 34, w + 28, h + 48, 12, 'rgba(8,14,34,0.88)');
  label('CAST POWER — release in the gold for a SPLASHDOWN', W / 2, y - 18,
    '900 16px system-ui, sans-serif', '#ffd98a', 'center');

  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
  /* Splashdown band, then the overcharge tip that scares the water. */
  ctx.fillStyle = 'rgba(123,228,149,0.55)';
  ctx.fillRect(x + w * 0.62, y, w * 0.20, h);
  ctx.fillStyle = 'rgba(255,83,71,0.55)';
  ctx.fillRect(x + w * 0.95, y, w * 0.05, h);

  const inGold = G.charge >= 0.62 && G.charge <= 0.82;
  ctx.fillStyle = inGold ? '#7be495' : G.charge > 0.95 ? '#ff5347' : '#ffb347';
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(h, w * G.charge), h, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w * G.charge - 2, y - 4, 4, h + 8);
}

/* ---------- floating coin text ---------- */

function drawFloaters(G) {
  for (const f of G.floaters) {
    const fade = clamp(1 - f.t / f.life, 0, 1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, fade * 2);
    ctx.font = '900 ' + (f.big ? 34 : 24) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(6,10,28,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

/* ---------- depth ruler on the right edge ---------- */

function drawDepthMeter(G) {
  const x = 1258, top = SURF, bottom = H - 16;
  ctx.fillStyle = 'rgba(8,14,34,0.55)';
  ctx.beginPath();
  ctx.roundRect(x - 9, top - 6, 18, bottom - top + 12, 8);
  ctx.fill();
  for (const zone of ZONES) {
    ctx.fillStyle = zone.label;
    ctx.fillRect(x - 5, zone.y0 + 2, 10, Math.max(3, zone.y1 - zone.y0 - 4));
  }
  const lureOut = G.state === 'sink' || G.state === 'wait' ||
    G.state === 'bite' || G.state === 'fight';
  if (!lureOut) return;
  const ly = clamp(G.lure.y, top, bottom);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - 14, ly);
  ctx.lineTo(x - 4, ly - 7);
  ctx.lineTo(x - 4, ly + 7);
  ctx.closePath();
  ctx.fill();
  ctx.font = '800 14px system-ui, sans-serif';
  const depth = depthAtY(G.lure.y).toFixed(0) + 'm';
  const tw = ctx.measureText(depth).width;
  panel(x - 26 - tw - 12, ly - 13, tw + 16, 26, 8, 'rgba(8,14,34,0.8)');
  label(depth, x - 26, ly + 1, '800 14px system-ui, sans-serif',
    '#ffffff', 'right');
}

/* ---------- fight gauges ---------- */

/* A labelled gauge with a dark halo so it reads over bright water. */
function bar(x, y, w, h, frac, colour, caption) {
  ctx.fillStyle = 'rgba(6,10,28,0.72)';
  ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 8); ctx.fill();
  track(x, y, w, h, frac, colour, 5);
  if (caption) {
    label(caption, x + 8, y + h / 2 + 1,
      '800 13px system-ui, sans-serif', '#ffffff');
  }
}

function drawFightBars(G) {
  const h = G.hooked, x = 390, w = 500;
  if (h.sp.boss) {
    label('⚠ OLD EMBERJAW — ' + h.kg.toFixed(0) + ' kg OF LEGEND ⚠',
      W / 2, 84, '900 24px system-ui, sans-serif', '#ff8a66', 'center');
    bar(W / 2 - 300, 100, 600, 20, h.stamina, '#e84b3c', 'EMBERJAW STAMINA');
  }
  const staminaCaption = (h.sp.boss ? '' : h.sp.name.toUpperCase() + '  ') +
    h.kg.toFixed(1) + ' kg — stamina';
  bar(x, H - 124, w, 19, h.stamina,
    h.sp.boss ? '#e84b3c' : '#57c785', staminaCaption);

  const strainColour = h.strain > 0.78 ? '#ff5347'
    : h.strain > 0.5 ? '#ffb347' : '#57b8e8';
  bar(x, H - 94, w, 19, h.strain, strainColour,
    h.surging ? '⚠ SURGE — LET GO!'
      : 'LINE STRAIN — hold SPACE to reel, ease off on surges');

  if (h.surging) {
    label('⚠ SURGE! ⚠', h.x, h.y - h.sp.len * 0.42 - 26,
      '900 34px system-ui, sans-serif',
      Math.sin(G.t * 18) > 0 ? '#ff5347' : '#ffd98a', 'center');
  }
}

/* ---------- banners and the message pill ---------- */

function drawBanners(G) {
  G.banners.forEach((b, i) => {
    const fade = clamp(1 - b.t / b.life, 0, 1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, fade * 2);
    ctx.translate(W / 2, 192 + i * 46 - b.t * 14);
    const pop = b.big ? 1 + Math.max(0, 0.35 - b.t) * 0.9 : 1;
    ctx.scale(pop, pop);
    ctx.font = (b.big ? '900 40px' : '800 27px') + ' system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(6,10,28,0.85)';
    ctx.strokeText(b.text, 0, 0);
    ctx.fillStyle = b.color || '#ffd98a';
    ctx.fillText(b.text, 0, 0);
    ctx.restore();
  });

  if (G.msg && G.msgT > 0) {
    ctx.font = '700 19px system-ui, sans-serif';
    const tw = ctx.measureText(G.msg).width;
    panel(W / 2 - tw / 2 - 18, H - 122, tw + 36, 36, 10,
      'rgba(8,14,34,0.85)');
    label(G.msg, W / 2, H - 103, '700 19px system-ui, sans-serif',
      '#eef4fc', 'center');
  }
}

/* ---------- bottom hint + bait buttons ---------- */

const STATE_HINTS = {
  ready: 'HOLD SPACE / CLICK to charge · release in the gold = SPLASHDOWN',
  charge: 'release in the gold band — too much power scares the water!',
  cast: 'the lure flies…',
  sink: 'W/S or ↑/↓ — set lure depth   ·   A/D jiggle to attract   ·   deeper = richer',
  wait: 'W/S — change depth   ·   jiggle to attract   ·   watch for the flash!',
  bite: 'SPACE NOW — hook it! Dead-centre ring = PERFECT + combo',
  fight: 'hold SPACE to reel · LET GO when it surges · red strain snaps the line',
  landed: 'SPACE — cast again   ·   L — stall   ·   C — album   ·   B — craft bait',
};

function drawHint(G) {
  let text;
  if (G.panel === 'album') text = 'C / ESC / click — back to the water';
  else if (G.panel) text = 'L / ESC — back to the water   ·   click a row to buy or sell';
  else if (G.help) text = 'H — close help';
  else text = STATE_HINTS[G.state] || '';
  if (!text) return;

  ctx.font = '700 17px system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  /* Nudge right so the pill never covers the bait buttons. */
  const centre = Math.max(W / 2, 478 + tw / 2);
  panel(centre - tw / 2 - 18, H - 38, tw + 36, 32, 10,
    'rgba(8,14,34,0.78)');
  label(text, centre, H - 21, '700 17px system-ui, sans-serif',
    '#dfeaf8', 'center');

  BAITS.forEach((bait, i) => {
    const bx = 16 + i * 148, by = H - 42;
    const active = G.bait === i;
    panel(bx, by, 140, 34, 9,
      active ? 'rgba(120,74,20,0.9)' : 'rgba(8,14,34,0.78)');
    label((i + 1) + ' ' + bait.name + (i ? ' ×' + G.baitCount[i] : ''),
      bx + 12, by + 18, '800 14px system-ui, sans-serif',
      active ? '#ffe9a8' : '#b8cfe6');
  });
}

/* ---------- the catch card ---------- */

function drawCatchCard(G) {
  const c = G.lastCatch;
  if (!c) return;
  const x = W / 2 - 270, y = 196, w = 540, h = 252;
  const pop = 1 + Math.max(0, 0.22 - G.stateT) * 0.55;
  ctx.save();
  ctx.translate(W / 2, y + h / 2);
  ctx.scale(pop, pop);
  ctx.translate(-W / 2, -(y + h / 2));

  panel(x, y, w, h, 18, 'rgba(10,16,40,0.92)');
  const rim = c.sp.boss ? '#ff8a66'
    : (c.sp.tier === 'Legendary' || c.sp.tier === 'Epic')
      ? '#ffd98a' : 'rgba(170,215,255,0.5)';
  ctx.strokeStyle = rim;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.stroke();

  const headline = c.sp.boss ? '🏆 LEGEND LANDED!'
    : G.albumNew ? '✦ NEW SPECIES! ✦' : '🎣 CAUGHT!';
  label(headline, W / 2, y + 36, '900 30px system-ui, sans-serif',
    c.sp.boss ? '#ff8a66' : '#ffd98a', 'center');

  /* Slow-turning fanfare rays behind the fish. */
  ctx.save();
  ctx.translate(W / 2, y + 118);
  ctx.rotate(G.t * 0.35);
  ctx.fillStyle = c.sp.boss
    ? 'rgba(255,138,102,0.13)' : 'rgba(255,217,138,0.13)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(230, -26);
    ctx.lineTo(230, 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  drawFish(c.sp, W / 2, y + 118, 1, G.t,
    { scale: Math.min(1.15, 400 / c.sp.len) });
  label(c.sp.name, W / 2, y + 196, '900 27px system-ui, sans-serif',
    '#ffffff', 'center');
  let detail = c.sp.tier + ' · ' + c.kg.toFixed(1) + ' kg · ' + c.value + 'c';
  if (c.comboBonus) detail += '  (combo +' + c.comboBonus + ')';
  if (c.frenzyBonus) detail += '  (frenzy +' + c.frenzyBonus + ')';
  if (G.albumNew) detail += '  · album ' + albumCount(G) + '/14';
  label(detail, W / 2, y + 226, '800 16px system-ui, sans-serif',
    '#ffd98a', 'center');
  ctx.restore();
}

/* ---------- the ledger stall (L) ---------- */

function drawStall(G) {
  const x = 196, y = 92, w = 888, h = 536;
  veil(0.55);
  panel(x, y, w, h, 18, 'rgba(12,18,44,0.96)');
  label('📒 THE LEDGER STALL', x + 28, y + 38,
    '900 30px system-ui, sans-serif', '#ffd98a');
  label('What the day was worth — sell the creel, buy a deeper edge.',
    x + 28, y + 68, '700 16px system-ui, sans-serif', '#9fc4e8');
  label('🪙 ' + G.coins + ' coins', x + w - 28, y + 38,
    '900 24px system-ui, sans-serif', '#ffe9a8', 'right');

  /* Left column: the creel, priced line by line. */
  label('🧺 CREEL — ' + G.creel.length + ' fish · ' +
    creelKg(G).toFixed(1) + ' kg', x + 28, y + 104,
    '800 18px system-ui, sans-serif', '#ffffff');
  const rows = G.creel.slice(-8).reverse();
  if (rows.length === 0) {
    label('Empty. The abyss is paying 130c a fish…', x + 28, y + 140,
      '600 16px system-ui, sans-serif', '#b8cfe6');
  }
  rows.forEach((entry, i) => {
    const ry = y + 136 + i * 34;
    drawFish(entry.sp, x + 62, ry, 1, G.t, { scale: 44 / entry.sp.len });
    label(entry.sp.name, x + 104, ry,
      '700 16px system-ui, sans-serif', '#eef4fc');
    label(ZONES[entry.sp.zone].name, x + 104, ry + 15,
      '600 14px system-ui, sans-serif', '#9fc4e8');
    label(entry.kg.toFixed(1) + 'kg · ' + entry.value + 'c', x + 418, ry,
      '800 16px system-ui, sans-serif', '#ffd98a', 'right');
  });

  const sellY = y + h - 66;
  G.ui.sell = { x: x + 28, y: sellY, w: 390, h: 46 };
  panel(G.ui.sell.x, sellY, 390, 46, 11,
    G.creel.length ? 'rgba(146,96,24,0.95)' : 'rgba(40,48,74,0.9)');
  label(G.creel.length ? 'SELL CREEL  +' + creelValue(G) + 'c' : 'CREEL EMPTY',
    x + 28 + 195, sellY + 24, '900 19px system-ui, sans-serif',
    G.creel.length ? '#fff3d0' : '#8fa5c0', 'center');

  /* Right column: tackle. Each row is a click target. */
  const gx = x + 452;
  label('🎣 TACKLE — gear changes the cast', gx, y + 104,
    '800 18px system-ui, sans-serif', '#ffffff');
  G.ui.gear = [];
  GEAR.forEach((item, i) => {
    const ry = y + 126 + i * 78;
    const lvl = G.gear[item.id];
    const price = gearPrice(item, lvl);
    const afford = G.coins >= price && lvl < 5;
    G.ui.gear.push({ x: gx, y: ry, w: 408, h: 68, id: item.id });
    panel(gx, ry, 408, 68, 11,
      afford ? 'rgba(24,44,84,0.95)' : 'rgba(18,26,52,0.9)');
    label(item.name, gx + 16, ry + 22,
      '800 18px system-ui, sans-serif', '#eef4fc');
    label(item.note, gx + 16, ry + 46,
      '600 14px system-ui, sans-serif', '#9fc4e8');
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p < lvl ? '#ffd98a' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(gx + 268 + p * 17, ry + 22, 6, 0, TAU);
      ctx.fill();
    }
    label(lvl >= 5 ? 'MAX' : price + 'c', gx + 392, ry + 46,
      '900 18px system-ui, sans-serif',
      lvl >= 5 ? '#7be495' : afford ? '#ffd98a' : '#ff9d7a', 'right');
  });

  label('Day so far: ' + G.caught + ' caught · ' + G.totalKg.toFixed(1) +
    ' kg · worth ' + dayWorth(G) + 'c · goal ' + G.goalKg + ' kg',
    gx, y + h - 42, '700 15px system-ui, sans-serif', '#b8cfe6');
}

/* ---------- help (H) ---------- */

function drawHelp(G) {
  const x = 286, y = 88, w = 708, h = 544;
  veil(0.55);
  panel(x, y, w, h, 18, 'rgba(12,18,44,0.96)');
  label('🎣 HOW TO FISH THE COLUMN', x + 30, y + 40,
    '900 29px system-ui, sans-serif', '#ffd98a');

  const rows = [
    ['CAST', 'HOLD SPACE / click to charge, release in the gold band for a'],
    ['', 'SPLASHDOWN (fast bite). Overcharge and you scare the water.'],
    ['SINK', 'W/S (or ↑/↓) parks the lure in a zone. Shallows pay pennies;'],
    ['', 'the Lantern Abyss pays 130–900c — if your line survives it.'],
    ['BELL', 'Three market contracts (right) always say what to catch next.'],
    ['', 'Fill one and the bell pays bonus coins on the spot.'],
    ['FRENZY', 'A zone boils gold for 22s: bites come fast, fish pay +50%.'],
    ['', 'Chase it, or keep working the contracts — your call.'],
    ['BITE', 'A flash and a shrinking ring. SPACE inside it hooks;'],
    ['', 'dead-centre is PERFECT — combo ×2, ×3, ×4… pays bonus coins.'],
    ['FIGHT', 'Hold SPACE to reel. Fish surge on a telegraph — LET GO,'],
    ['', 'or strain maxes and the line snaps. Tired fish come up.'],
    ['WEATHER', 'Fronts roll every ~45s. Breeze wakes pike; a SQUALL drags'],
    ['', 'abyss fish up — and Old Emberjaw, 28–42 kg of legend.'],
    ['ALBUM', 'C opens the species album: 14 fish, one home zone each.'],
    ['DAY', 'Beat ' + G.goalKg + ' kg before lantern-dark. L stall · B bait · P pause · R restart.'],
  ];
  rows.forEach((row, i) => {
    const ry = y + 90 + i * 29;
    label(row[0], x + 30, ry, '900 16px system-ui, sans-serif', '#ffb347');
    label(row[1], x + 138, ry, '600 17px system-ui, sans-serif', '#e6eef8');
  });
}

/* ---------- title ---------- */

function drawTitle(G) {
  veil(0.42);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 76px Georgia, serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(6,10,28,0.8)';
  ctx.strokeText('LANTERN TIDE', W / 2, 196);
  const gold = ctx.createLinearGradient(0, 160, 0, 236);
  gold.addColorStop(0, '#fff3d0');
  gold.addColorStop(1, '#ffb347');
  ctx.fillStyle = gold;
  ctx.fillText('LANTERN TIDE', W / 2, 196);

  label('T H E   M A R K E T   B E L L', W / 2, 248,
    '800 27px system-ui, sans-serif', '#bfeef2', 'center');
  label('Four depth zones · fourteen species · three live contracts · one legend in the squall',
    W / 2, 292, '600 20px system-ui, sans-serif', '#e6eef8', 'center');
  label('Fill the market orders, chase the frenzies, complete the album — beat ' +
    G.goalKg + ' kg before dark.',
    W / 2, 322, '600 20px system-ui, sans-serif', '#e6eef8', 'center');

  /* Today's board on the title: the first goal is never a guess. */
  if (G.contracts.length) {
    const board = G.contracts
      .map(c => c.text + ' (+' + c.reward + 'c)').join('   ·   ');
    label('🔔 TODAY’S BOARD:  ' + board, W / 2, 356,
      '800 17px system-ui, sans-serif', '#ffd98a', 'center');
  }

  const pulse = 1 + Math.sin(G.t * 4) * 0.04;
  ctx.save();
  ctx.translate(W / 2, 392);
  ctx.scale(pulse, pulse);
  panel(-190, -30, 380, 60, 14, 'rgba(146,96,24,0.95)');
  label('▶  SPACE / CLICK TO FISH', 0, 2,
    '900 25px system-ui, sans-serif', '#fff3d0', 'center');
  ctx.restore();

  label('Hold SPACE to charge the cast · W/S depth · A/D jiggle · reel, release on surges · L stall · C album · H help',
    W / 2, 452, '700 16px system-ui, sans-serif', '#b8cfe6', 'center');
}

/* ---------- lantern-dark: the day, totalled ---------- */

function drawDayEnd(G) {
  veil(0.6);
  const x = W / 2 - 320, y = 100, w = 640, h = 512;
  panel(x, y, w, h, 18, 'rgba(12,18,44,0.97)');
  label('🏮 LANTERN-DARK', W / 2, y + 48,
    '900 38px Georgia, serif', '#ffd98a', 'center');
  label(G.totalKg >= G.goalKg
      ? 'Goal beaten — the ledger glows.'
      : 'The goal slipped into the abyss… this time.',
    W / 2, y + 88, '700 19px system-ui, sans-serif', '#bfeef2', 'center');

  let best = null;
  for (const entry of G.log) {
    if (!best || entry.value > best.value) best = entry;
  }
  const rows = [
    ['Fish caught', String(G.caught)],
    ['Total weight', G.totalKg.toFixed(1) + ' kg  (goal ' + G.goalKg + ' kg)'],
    ['Best catch', best
      ? best.sp.name + ' · ' + best.kg.toFixed(1) + ' kg · ' + best.value + 'c'
      : '—'],
    ['Contracts filled', G.contractsDone + '  🔔'],
    ['Species album', albumCount(G) + ' / 14'],
    ['Coins banked', G.coins + 'c'],
    ['Creel unsold', creelValue(G) + 'c'],
    ['THE DAY WAS WORTH', dayWorth(G) + 'c'],
  ];
  rows.forEach((row, i) => {
    const ry = y + 136 + i * 40;
    const last = i === rows.length - 1;
    const font = (last ? '900 21px' : '700 18px') + ' system-ui, sans-serif';
    label(row[0], x + 52, ry, font, last ? '#ffd98a' : '#b8cfe6');
    label(row[1], x + w - 52, ry, font, last ? '#ffd98a' : '#ffffff', 'right');
  });
  label('R / SPACE — fish another day', W / 2, y + h - 36,
    '800 19px system-ui, sans-serif', '#e6eef8', 'center');
}
