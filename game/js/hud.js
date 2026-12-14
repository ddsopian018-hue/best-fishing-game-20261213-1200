'use strict';
/* ============================================================
   hud.js — what the day is worth, always on screen. The top
   bar counts the catch, weighs the creel and prices it; the
   mini-ledger at the right writes every fish down as it lands;
   under it the market board rings three live contracts; the
   album (C) remembers all fourteen species; the stall panel
   sells the creel and the four kinds of edge. A screenshot
   should never have to ask what to catch next, or what it paid.
   ============================================================ */
function panel(x, y, w, h, r, fill) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r || 12);
  ctx.fillStyle = fill || 'rgba(10,16,38,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(170,215,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function creelKg(G) { return G.creel.reduce((s, c) => s + c.kg, 0); }
function creelValue(G) { return G.creel.reduce((s, c) => s + c.value, 0); }
function dayWorth(G) { return G.coins + creelValue(G); }

function drawTopBar(G) {
  panel(10, 8, W - 20, 52, 13, 'rgba(8,12,32,0.82)');
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = '800 21px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('⚓ LANTERN TIDE', 24, 34);
  ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#9fc4e8';
  ctx.fillText('MARKET BELL · album ' + Object.keys(G.album).length + '/14 (C)', 24, 52 - 4);
  /* day clock: a sun sliding to lantern-dark */
  const cx = 238, cw = 168;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(cx, 28, cw, 13, 6); ctx.fill();
  const dg = ctx.createLinearGradient(cx, 0, cx + cw, 0);
  dg.addColorStop(0, '#ffd98a'); dg.addColorStop(0.7, '#f08a5c'); dg.addColorStop(1, '#5c6cc8');
  ctx.fillStyle = dg;
  ctx.beginPath(); ctx.roundRect(cx, 28, Math.max(13, cw * G.dayT), 13, 6); ctx.fill();
  ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#dfeaf8';
  ctx.fillText(G.dayT < 0.4 ? '☀ AFTERNOON' : G.dayT < 0.75 ? '🌇 GOLDEN HOUR' : '🏮 LANTERN DARK', cx, 52 - 4);
  /* weather front */
  const fr = FRONTS[G.front];
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = fr.id === 'squall' ? '#ff9d7a' : fr.id === 'breeze' ? '#a8e6ff' : '#ffe9a8';
  ctx.fillText(fr.icon + ' ' + fr.name, 432, 34);
  /* the count, the weight, the worth — the day in three numbers */
  ctx.font = '800 20px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('🐟 Caught ' + G.caught, 592, 34);
  ctx.fillText('🧺 Creel ' + creelKg(G).toFixed(1) + ' kg', 742, 34);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('Worth ' + dayWorth(G) + 'c', 946, 34);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('🪙 ' + G.coins, 1078, 34);
  if (G.combo >= 2) {
    const pulse = 1 + Math.sin(G.t * 7) * 0.06;
    ctx.save(); ctx.translate(1204, 34); ctx.scale(pulse, pulse);
    ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347'; ctx.fillText('COMBO ×' + G.combo, 0, 0);
    ctx.restore(); ctx.textAlign = 'left';
  }
  /* tournament goal: beat the weight before dark */
  const gx = 592, gw = 330, got = clamp(G.totalKg / G.goalKg, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(gx, 46, gw, 9, 4); ctx.fill();
  ctx.fillStyle = got >= 1 ? '#7be495' : '#ffb347';
  ctx.beginPath(); ctx.roundRect(gx, 46, Math.max(9, gw * got), 9, 4); ctx.fill();
  ctx.font = '700 12px system-ui, sans-serif'; ctx.fillStyle = '#cfe2f4';
  ctx.fillText('🎯 ' + G.totalKg.toFixed(1) + ' / ' + G.goalKg + ' kg before dark', gx + gw + 10, 51);
}
function drawMiniLedger(G) {
  /* the log, pinned to the water: last catches with their price */
  const x = 1000, y = 70, w = 240;
  const rows = G.log.slice(-4).reverse();
  const h = 40 + Math.max(1, rows.length) * 27 + 30;
  panel(x, y, w, h, 12, 'rgba(8,14,34,0.72)');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '800 15px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('📒 DAY LEDGER', x + 14, y + 20);
  ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#9fc4e8'; ctx.textAlign = 'right';
  ctx.fillText('L = stall', x + w - 14, y + 20); ctx.textAlign = 'left';
  if (!rows.length) {
    ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#b8cfe6';
    ctx.fillText('Nothing yet — cast deep.', x + 14, y + 52);
  }
  rows.forEach((c, i) => {
    const ry = y + 50 + i * 27;
    ctx.fillStyle = css(c.sp.body);
    ctx.beginPath(); ctx.arc(x + 20, ry, 6, 0, TAU); ctx.fill();
    ctx.font = '700 14px system-ui, sans-serif'; ctx.fillStyle = '#eef4fc';
    ctx.fillText(c.sp.name, x + 34, ry, 112);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd98a';
    ctx.fillText(c.kg.toFixed(1) + 'kg · ' + c.value + 'c', x + w - 14, ry);
    ctx.textAlign = 'left';
  });
  ctx.strokeStyle = 'rgba(170,215,255,0.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + 14, y + h - 30); ctx.lineTo(x + w - 14, y + h - 30); ctx.stroke();
  ctx.font = '800 15px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('Creel sells for', x + 14, y + h - 15);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffd98a';
  ctx.fillText(creelValue(G) + 'c', x + w - 14, y + h - 15); ctx.textAlign = 'left';
}
function drawContracts(G) {
  /* the market board: three live orders under the ledger. Each one
     says exactly what to catch next and what the bell will pay. */
  const x = 1000, w = 240;
  const ledgerH = 40 + Math.max(1, Math.min(4, G.log.length)) * 27 + 30;
  const y = 70 + ledgerH + 10, h = 44 + G.contracts.length * 56 + 8;
  panel(x, y, w, h, 12, 'rgba(26,18,6,0.80)');
  ctx.strokeStyle = 'rgba(255,201,92,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '800 15px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('🔔 MARKET BOARD', x + 14, y + 20);
  ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#c8a86a'; ctx.textAlign = 'right';
  ctx.fillText(G.contractsDone + ' filled', x + w - 14, y + 20); ctx.textAlign = 'left';
  G.contracts.forEach((c, i) => {
    const ry = y + 44 + i * 56;
    ctx.fillStyle = 'rgba(255,217,138,0.10)';
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 48, 8); ctx.fill();
    ctx.font = '800 14.5px system-ui, sans-serif'; ctx.fillStyle = '#fff3d0';
    ctx.fillText(c.text, x + 20, ry + 15);
    ctx.font = '600 12.5px system-ui, sans-serif'; ctx.fillStyle = '#c8b490';
    ctx.fillText(c.sub, x + 20, ry + 34);
    /* progress pips + the price of finishing */
    for (let p = 0; p < c.need; p++) {
      ctx.fillStyle = p < c.got ? '#7be495' : 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(x + w - 78 + p * 15, ry + 34, 5, 0, TAU); ctx.fill();
    }
    ctx.textAlign = 'right'; ctx.font = '900 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
    ctx.fillText('+' + c.reward + 'c', x + w - 20, ry + 15); ctx.textAlign = 'left';
  });
}
function drawAlbum(G) {
  /* fourteen silhouettes waiting to become fish; best weight kept */
  const x = 166, y = 84, w = 948, h = 552;
  ctx.fillStyle = 'rgba(4,8,24,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(x, y, w, h, 18, 'rgba(12,18,44,0.97)');
  const got = Object.keys(G.album).length;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '900 30px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('📖 SPECIES ALBUM — ' + got + ' / 14', x + 28, y + 38);
  ctx.font = '700 16px system-ui, sans-serif'; ctx.fillStyle = '#9fc4e8';
  ctx.fillText('Every species lives in one zone. A first catch pays +25c. Click or C to close.', x + 28, y + 68);
  SPECIES.forEach((sp, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const cx = x + 28 + col * 228, cy = y + 92 + row * 112;
    const have = G.album[sp.name];
    panel(cx, cy, 214, 100, 11, have ? 'rgba(24,44,84,0.95)' : 'rgba(14,20,42,0.9)');
    if (have) drawFish(sp, cx + 107, cy + 38, 1, G.t, { scale: Math.min(0.62, 150 / sp.len) });
    else drawSilhouette(sp, cx + 107, cy + 38, 1, G.t, 0.55);
    ctx.textAlign = 'center';
    ctx.font = '800 14.5px system-ui, sans-serif';
    ctx.fillStyle = have ? '#ffffff' : '#5f7594';
    ctx.fillText(have ? sp.name : '? ? ?', cx + 107, cy + 72);
    ctx.font = '600 12.5px system-ui, sans-serif'; ctx.fillStyle = '#9fc4e8';
    ctx.fillText(sp.tier + ' · ' + ZONES[sp.zone].name.toLowerCase() +
      (have ? ' · best ' + have.toFixed(1) + 'kg' : ''), cx + 107, cy + 89);
    ctx.textAlign = 'left';
  });
}
function drawPowerMeter(G) {
  /* the charge bar: gold band = splashdown, red tip = scared water */
  const x = W / 2 - 230, y = H - 96, w = 460, h = 26;
  panel(x - 14, y - 34, w + 28, h + 48, 12, 'rgba(8,14,34,0.88)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('CAST POWER — release in the gold for a SPLASHDOWN', W / 2, y - 18);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
  ctx.fillStyle = 'rgba(123,228,149,0.55)';
  ctx.fillRect(x + w * 0.62, y, w * 0.20, h);
  ctx.fillStyle = 'rgba(255,83,71,0.55)';
  ctx.fillRect(x + w * 0.95, y, w * 0.05, h);
  const gold = G.charge >= 0.62 && G.charge <= 0.82;
  ctx.fillStyle = gold ? '#7be495' : G.charge > 0.95 ? '#ff5347' : '#ffb347';
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * G.charge), h, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w * G.charge - 2, y - 4, 4, h + 8);
}
function drawFloaters(G) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of G.floaters) {
    const a = clamp(1 - f.t / f.life, 0, 1);
    ctx.save(); ctx.globalAlpha = Math.min(1, a * 2);
    ctx.font = '900 ' + (f.big ? 34 : 24) + 'px system-ui, sans-serif';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(6,10,28,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}
function drawDepthMeter(G) {
  /* vertical ruler on the right edge with the lure's live depth */
  const x = 1258, y0 = SURF, y1 = H - 16;
  ctx.fillStyle = 'rgba(8,14,34,0.55)';
  ctx.beginPath(); ctx.roundRect(x - 9, y0 - 6, 18, y1 - y0 + 12, 8); ctx.fill();
  for (const z of ZONES) {
    ctx.fillStyle = z.label;
    ctx.fillRect(x - 5, z.y0 + 2, 10, Math.max(3, z.y1 - z.y0 - 4));
  }
  if (G.state === 'sink' || G.state === 'wait' || G.state === 'bite' || G.state === 'fight') {
    const ly = clamp(G.lure.y, y0, y1);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x - 14, ly); ctx.lineTo(x - 4, ly - 7); ctx.lineTo(x - 4, ly + 7); ctx.closePath(); ctx.fill();
    ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const label = depthAtY(G.lure.y).toFixed(0) + 'm';
    const tw = ctx.measureText(label).width;
    panel(x - 26 - tw - 12, ly - 13, tw + 16, 26, 8, 'rgba(8,14,34,0.8)');
    ctx.fillStyle = '#ffffff'; ctx.fillText(label, x - 26, ly + 1);
  }
}
function bar(x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(6,10,28,0.72)';
  ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, 5); ctx.fill();
  if (label) {
    ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.fillText(label, x + 8, y + h / 2 + 1);
  }
}
function drawFightBars(G) {
  const h = G.hooked, x = 390, w = 500;
  if (h.sp.boss) {
    ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff8a66';
    ctx.fillText('⚠ OLD EMBERJAW — ' + h.kg.toFixed(0) + ' kg OF LEGEND ⚠', W / 2, 84);
    bar(W / 2 - 300, 100, 600, 20, h.stamina, '#e84b3c', 'EMBERJAW STAMINA');
  }
  /* fish stamina + line strain: read the surge, ease off, live */
  bar(x, H - 124, w, 19, h.stamina, h.sp.boss ? '#e84b3c' : '#57c785',
    (h.sp.boss ? '' : h.sp.name.toUpperCase() + '  ') + h.kg.toFixed(1) + ' kg — stamina');
  const strainCol = h.strain > 0.78 ? '#ff5347' : h.strain > 0.5 ? '#ffb347' : '#57b8e8';
  bar(x, H - 94, w, 19, h.strain, strainCol,
    h.surging ? '⚠ SURGE — LET GO!' : 'LINE STRAIN — hold SPACE to reel, ease off on surges');
  if (h.surging) {
    ctx.font = '900 34px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = Math.sin(G.t * 18) > 0 ? '#ff5347' : '#ffd98a';
    ctx.fillText('⚠ SURGE! ⚠', h.x, h.y - h.sp.len * 0.42 - 26);
  }
}
function drawBanners(G) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  G.banners.forEach((b, i) => {
    const a = clamp(1 - b.t / b.life, 0, 1);
    ctx.save(); ctx.globalAlpha = Math.min(1, a * 2);
    ctx.translate(W / 2, 192 + i * 46 - b.t * 14);
    const s = b.big ? 1 + Math.max(0, 0.35 - b.t) * 0.9 : 1;
    ctx.scale(s, s);
    ctx.font = (b.big ? '900 40px' : '800 27px') + ' system-ui, sans-serif';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(6,10,28,0.85)';
    ctx.strokeText(b.text, 0, 0);
    ctx.fillStyle = b.color || '#ffd98a'; ctx.fillText(b.text, 0, 0);
    ctx.restore();
  });
  if (G.msg && G.msgT > 0) {
    ctx.font = '700 19px system-ui, sans-serif';
    const tw = ctx.measureText(G.msg).width;
    panel(W / 2 - tw / 2 - 18, H - 122, tw + 36, 36, 10, 'rgba(8,14,34,0.85)');
    ctx.fillStyle = '#eef4fc'; ctx.fillText(G.msg, W / 2, H - 103);
  }
}
function drawHint(G) {
  const hints = {
    ready: 'HOLD SPACE / CLICK to charge · release in the gold = SPLASHDOWN',
    charge: 'release in the gold band — too much power scares the water!',
    cast: 'the lure flies…',
    sink: 'W/S or ↑/↓ — set lure depth   ·   A/D jiggle to attract   ·   deeper = richer',
    wait: 'W/S — change depth   ·   jiggle to attract   ·   watch for the flash!',
    bite: 'SPACE NOW — hook it! Dead-centre ring = PERFECT + combo',
    fight: 'hold SPACE to reel · LET GO when it surges · red strain snaps the line',
    landed: 'SPACE — cast again   ·   L — stall   ·   C — album   ·   B — craft bait',
  };
  const text = G.panel === 'album' ? 'C / ESC / click — back to the water'
    : G.panel ? 'L / ESC — back to the water   ·   click a row to buy or sell'
    : G.help ? 'H — close help'
    : hints[G.state] || '';
  if (!text) return;
  ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const hcx = Math.max(W / 2, 478 + tw / 2); /* clear of the bait buttons */
  panel(hcx - tw / 2 - 18, H - 38, tw + 36, 32, 10, 'rgba(8,14,34,0.78)');
  ctx.fillStyle = '#dfeaf8'; ctx.fillText(text, hcx, H - 21);
  /* bait selector, bottom-left */
  ctx.textAlign = 'left';
  BAITS.forEach((b, i) => {
    const bx = 16 + i * 148, by = H - 42;
    const active = G.bait === i;
    panel(bx, by, 140, 34, 9, active ? 'rgba(120,74,20,0.9)' : 'rgba(8,14,34,0.78)');
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillStyle = active ? '#ffe9a8' : '#b8cfe6';
    ctx.fillText((i + 1) + ' ' + b.name + (i ? ' ×' + G.baitCount[i] : ''), bx + 12, by + 18);
  });
}
function drawCatchCard(G) {
  const c = G.lastCatch; if (!c) return;
  const x = W / 2 - 270, y = 196, w = 540, h = 252;
  const pop = 1 + Math.max(0, 0.22 - G.stateT) * 0.55;
  ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.scale(pop, pop); ctx.translate(-W / 2, -(y + h / 2));
  panel(x, y, w, h, 18, 'rgba(10,16,40,0.92)');
  ctx.strokeStyle = c.sp.boss ? '#ff8a66' : c.sp.tier === 'Legendary' || c.sp.tier === 'Epic' ? '#ffd98a' : 'rgba(170,215,255,0.5)';
  ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillStyle = c.sp.boss ? '#ff8a66' : '#ffd98a';
  ctx.fillText(c.sp.boss ? '🏆 LEGEND LANDED!' : G.albumNew ? '✦ NEW SPECIES! ✦' : '🎣 CAUGHT!', W / 2, y + 36);
  /* fanfare rays behind the fish, turning slow */
  ctx.save(); ctx.translate(W / 2, y + 118); ctx.rotate(G.t * 0.35);
  ctx.fillStyle = c.sp.boss ? 'rgba(255,138,102,0.13)' : 'rgba(255,217,138,0.13)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(230, -26); ctx.lineTo(230, 26); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  drawFish(c.sp, W / 2, y + 118, 1, G.t, { scale: Math.min(1.15, 400 / c.sp.len) });
  ctx.font = '900 27px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(c.sp.name, W / 2, y + 196);
  ctx.font = '800 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText(c.sp.tier + ' · ' + c.kg.toFixed(1) + ' kg · ' + c.value + 'c' +
    (c.comboBonus ? '  (combo +' + c.comboBonus + ')' : '') +
    (c.frenzyBonus ? '  (frenzy +' + c.frenzyBonus + ')' : '') +
    (G.albumNew ? '  · album ' + Object.keys(G.album).length + '/14' : ''), W / 2, y + 226);
  ctx.restore();
}
function drawStall(G) {
  /* the ledger stall: sell the creel, buy the edge, read the day */
  const x = 196, y = 92, w = 888, h = 536;
  ctx.fillStyle = 'rgba(4,8,24,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(x, y, w, h, 18, 'rgba(12,18,44,0.96)');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '900 30px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('📒 THE LEDGER STALL', x + 28, y + 38);
  ctx.font = '700 16px system-ui, sans-serif'; ctx.fillStyle = '#9fc4e8';
  ctx.fillText('What the day was worth — sell the creel, buy a deeper edge.', x + 28, y + 68);
  ctx.textAlign = 'right'; ctx.font = '900 24px system-ui, sans-serif'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText('🪙 ' + G.coins + ' coins', x + w - 28, y + 38); ctx.textAlign = 'left';
  /* left: the creel, priced line by line */
  ctx.font = '800 18px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('🧺 CREEL — ' + G.creel.length + ' fish · ' + creelKg(G).toFixed(1) + ' kg', x + 28, y + 104);
  const rows = G.creel.slice(-8).reverse();
  if (!rows.length) {
    ctx.font = '600 16px system-ui, sans-serif'; ctx.fillStyle = '#b8cfe6';
    ctx.fillText('Empty. The abyss is paying 130c a fish…', x + 28, y + 140);
  }
  rows.forEach((c, i) => {
    const ry = y + 136 + i * 34;
    drawFish(c.sp, x + 62, ry, 1, G.t, { scale: 44 / c.sp.len });
    ctx.font = '700 16px system-ui, sans-serif'; ctx.fillStyle = '#eef4fc';
    ctx.fillText(c.sp.name, x + 104, ry);
    ctx.fillStyle = '#9fc4e8'; ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(ZONES[c.sp.zone].name, x + 104, ry + 15);
    ctx.textAlign = 'right'; ctx.font = '800 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
    ctx.fillText(c.kg.toFixed(1) + 'kg · ' + c.value + 'c', x + 418, ry);
    ctx.textAlign = 'left';
  });
  const sellY = y + h - 66;
  G.ui.sell = { x: x + 28, y: sellY, w: 390, h: 46 };
  panel(G.ui.sell.x, sellY, 390, 46, 11, G.creel.length ? 'rgba(146,96,24,0.95)' : 'rgba(40,48,74,0.9)');
  ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = G.creel.length ? '#fff3d0' : '#8fa5c0';
  ctx.fillText(G.creel.length ? 'SELL CREEL  +' + creelValue(G) + 'c' : 'CREEL EMPTY', x + 28 + 195, sellY + 24);
  ctx.textAlign = 'left';
  /* right: gear */
  const gx = x + 452;
  ctx.font = '800 18px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('🎣 TACKLE — gear changes the cast', gx, y + 104);
  G.ui.gear = [];
  GEAR.forEach((g, i) => {
    const ry = y + 126 + i * 78, lvl = G.gear[g.id], price = gearPrice(g, lvl);
    const afford = G.coins >= price && lvl < 5;
    G.ui.gear.push({ x: gx, y: ry, w: 408, h: 68, id: g.id });
    panel(gx, ry, 408, 68, 11, afford ? 'rgba(24,44,84,0.95)' : 'rgba(18,26,52,0.9)');
    ctx.font = '800 18px system-ui, sans-serif'; ctx.fillStyle = '#eef4fc';
    ctx.fillText(g.name, gx + 16, ry + 22);
    ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#9fc4e8';
    ctx.fillText(g.note, gx + 16, ry + 46);
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p < lvl ? '#ffd98a' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(gx + 268 + p * 17, ry + 22, 6, 0, TAU); ctx.fill();
    }
    ctx.textAlign = 'right'; ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillStyle = lvl >= 5 ? '#7be495' : afford ? '#ffd98a' : '#ff9d7a';
    ctx.fillText(lvl >= 5 ? 'MAX' : price + 'c', gx + 392, ry + 46);
    ctx.textAlign = 'left';
  });
  ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = '#b8cfe6';
  ctx.fillText('Day so far: ' + G.caught + ' caught · ' + G.totalKg.toFixed(1) + ' kg · worth ' + dayWorth(G) + 'c · goal ' + G.goalKg + ' kg', gx, y + h - 42);
}
function drawHelp(G) {
  const x = 286, y = 88, w = 708, h = 544;
  ctx.fillStyle = 'rgba(4,8,24,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(x, y, w, h, 18, 'rgba(12,18,44,0.96)');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '900 29px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('🎣 HOW TO FISH THE COLUMN', x + 30, y + 40);
  const lines = [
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
  lines.forEach((l, i) => {
    const ry = y + 90 + i * 29;
    ctx.font = '900 16px system-ui, sans-serif'; ctx.fillStyle = '#ffb347';
    ctx.fillText(l[0], x + 30, ry);
    ctx.font = '600 17px system-ui, sans-serif'; ctx.fillStyle = '#e6eef8';
    ctx.fillText(l[1], x + 138, ry);
  });
}
function drawTitle(G) {
  ctx.fillStyle = 'rgba(4,8,24,0.42)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 76px Georgia, serif';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(6,10,28,0.8)';
  ctx.strokeText('LANTERN TIDE', W / 2, 196);
  const g = ctx.createLinearGradient(0, 160, 0, 236);
  g.addColorStop(0, '#fff3d0'); g.addColorStop(1, '#ffb347');
  ctx.fillStyle = g; ctx.fillText('LANTERN TIDE', W / 2, 196);
  ctx.font = '800 27px system-ui, sans-serif'; ctx.fillStyle = '#bfeef2';
  ctx.fillText('T H E   M A R K E T   B E L L', W / 2, 248);
  ctx.font = '600 20px system-ui, sans-serif'; ctx.fillStyle = '#e6eef8';
  ctx.fillText('Four depth zones · fourteen species · three live contracts · one legend in the squall', W / 2, 292);
  ctx.fillText('Fill the market orders, chase the frenzies, complete the album — beat ' + G.goalKg + ' kg before dark.', W / 2, 322);
  /* today's board, right on the title: the first goal is never a guess */
  if (G.contracts.length) {
    ctx.font = '800 17px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
    ctx.fillText('🔔 TODAY’S BOARD:  ' + G.contracts.map(c => c.text + ' (+' + c.reward + 'c)').join('   ·   '), W / 2, 356);
  }
  const pulse = 1 + Math.sin(G.t * 4) * 0.04;
  ctx.save(); ctx.translate(W / 2, 392); ctx.scale(pulse, pulse);
  panel(-190, -30, 380, 60, 14, 'rgba(146,96,24,0.95)');
  ctx.font = '900 25px system-ui, sans-serif'; ctx.fillStyle = '#fff3d0';
  ctx.fillText('▶  SPACE / CLICK TO FISH', 0, 2);
  ctx.restore();
  ctx.font = '700 16px system-ui, sans-serif'; ctx.fillStyle = '#b8cfe6';
  ctx.fillText('Hold SPACE to charge the cast · W/S depth · A/D jiggle · reel, release on surges · L stall · C album · H help', W / 2, 452);
}
function drawDayEnd(G) {
  ctx.fillStyle = 'rgba(4,8,24,0.6)'; ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 320, y = 100, w = 640, h = 512;
  panel(x, y, w, h, 18, 'rgba(12,18,44,0.97)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 38px Georgia, serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('🏮 LANTERN-DARK', W / 2, y + 48);
  ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#bfeef2';
  ctx.fillText(G.totalKg >= G.goalKg ? 'Goal beaten — the ledger glows.' : 'The goal slipped into the abyss… this time.', W / 2, y + 88);
  const best = G.log.reduce((b, c) => (!b || c.value > b.value ? c : b), null);
  const rows = [
    ['Fish caught', G.caught + ''],
    ['Total weight', G.totalKg.toFixed(1) + ' kg  (goal ' + G.goalKg + ' kg)'],
    ['Best catch', best ? best.sp.name + ' · ' + best.kg.toFixed(1) + ' kg · ' + best.value + 'c' : '—'],
    ['Contracts filled', G.contractsDone + '  🔔'],
    ['Species album', Object.keys(G.album).length + ' / 14'],
    ['Coins banked', G.coins + 'c'],
    ['Creel unsold', creelValue(G) + 'c'],
    ['THE DAY WAS WORTH', dayWorth(G) + 'c'],
  ];
  rows.forEach((r, i) => {
    const ry = y + 136 + i * 40, last = i === rows.length - 1;
    ctx.textAlign = 'left'; ctx.font = (last ? '900 21px' : '700 18px') + ' system-ui, sans-serif';
    ctx.fillStyle = last ? '#ffd98a' : '#b8cfe6'; ctx.fillText(r[0], x + 52, ry);
    ctx.textAlign = 'right'; ctx.fillStyle = last ? '#ffd98a' : '#ffffff';
    ctx.fillText(r[1], x + w - 52, ry);
  });
  ctx.textAlign = 'center'; ctx.font = '800 19px system-ui, sans-serif'; ctx.fillStyle = '#e6eef8';
  ctx.fillText('R / SPACE — fish another day', W / 2, y + h - 36);
}
