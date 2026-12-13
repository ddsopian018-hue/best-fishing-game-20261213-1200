'use strict';
/* ============================================================
   fish-art.js — every species drawn from its shape word:
   slim, deep, round, eel or pike. Fish are BIG (96–372 px) so a
   screenshot reads at thumbnail size: striped mackerel, spotted
   pike, glowing lanternfish, the angler's own lure, and Old
   Emberjaw with a jaw full of ember teeth.
   ============================================================ */
function fishBodyPath(shape, L, hh) {
  /* nose at +L/2, tail root at -L/2; hh = half height */
  ctx.beginPath();
  if (shape === 'eel') {
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.2, -hh, -L * 0.25, -hh * 0.8, -L * 0.5, -hh * 0.25);
    ctx.lineTo(-L * 0.5, hh * 0.25);
    ctx.bezierCurveTo(-L * 0.25, hh * 0.8, L * 0.2, hh, L * 0.5, 0);
  } else if (shape === 'round') {
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.42, -hh * 1.15, -L * 0.1, -hh * 1.25, -L * 0.42, -hh * 0.45);
    ctx.quadraticCurveTo(-L * 0.52, 0, -L * 0.42, hh * 0.45);
    ctx.bezierCurveTo(-L * 0.1, hh * 1.25, L * 0.42, hh * 1.15, L * 0.5, 0);
  } else if (shape === 'pike') {
    ctx.moveTo(L * 0.52, hh * 0.08);
    ctx.bezierCurveTo(L * 0.3, -hh * 0.75, -L * 0.05, -hh, -L * 0.44, -hh * 0.5);
    ctx.quadraticCurveTo(-L * 0.52, 0, -L * 0.44, hh * 0.5);
    ctx.bezierCurveTo(-L * 0.05, hh, L * 0.3, hh * 0.8, L * 0.52, hh * 0.08);
  } else if (shape === 'deep') {
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.38, -hh * 1.1, -L * 0.05, -hh * 1.2, -L * 0.4, -hh * 0.5);
    ctx.quadraticCurveTo(-L * 0.5, 0, -L * 0.4, hh * 0.5);
    ctx.bezierCurveTo(-L * 0.05, hh * 1.2, L * 0.38, hh * 1.1, L * 0.5, 0);
  } else { /* slim */
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.25, -hh, -L * 0.2, -hh * 0.9, -L * 0.46, -hh * 0.35);
    ctx.quadraticCurveTo(-L * 0.52, 0, -L * 0.46, hh * 0.35);
    ctx.bezierCurveTo(-L * 0.2, hh * 0.9, L * 0.25, hh, L * 0.5, 0);
  }
  ctx.closePath();
}
const SHAPE_H = { slim: 0.16, deep: 0.27, round: 0.30, eel: 0.085, pike: 0.17 };
function drawFish(sp, x, y, dir, t, opts) {
  opts = opts || {};
  const L = sp.len * (opts.scale || 1), hh = L * SHAPE_H[sp.shape];
  const wag = Math.sin(t * (opts.thrash ? 16 : 5) + (opts.phase || 0)) * (opts.thrash ? 0.22 : 0.10);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate((opts.tilt || 0) * dir + wag * 0.35);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  if (sp.glow || sp.lure) { /* lantern light the abyss fish carry */
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, L * 0.85);
    g.addColorStop(0, 'rgba(255,214,130,0.34)'); g.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, L * 0.85, 0, TAU); ctx.fill();
  }
  /* tail fin, wagging */
  ctx.save();
  ctx.translate(-L * 0.46, 0); ctx.rotate(wag);
  ctx.fillStyle = css(sp.fin, 0.92);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.14, -hh * 1.15, -L * 0.2, -hh * 1.32);
  ctx.quadraticCurveTo(-L * 0.11, 0, -L * 0.2, hh * 1.32);
  ctx.quadraticCurveTo(-L * 0.14, hh * 1.15, 0, 0);
  ctx.fill();
  ctx.restore();
  /* dorsal + pectoral fins */
  ctx.fillStyle = css(sp.fin, 0.9);
  ctx.beginPath();
  ctx.moveTo(L * 0.12, -hh * 0.92);
  ctx.quadraticCurveTo(-L * 0.08, -hh * 1.75, -L * 0.3, -hh * 0.8);
  ctx.quadraticCurveTo(-L * 0.08, -hh * 0.72, L * 0.12, -hh * 0.92);
  ctx.fill();
  /* body: back colour over belly colour */
  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, css(sp.body)); grad.addColorStop(0.55, css(mixc(sp.body, sp.belly, 0.45)));
  grad.addColorStop(1, css(sp.belly));
  fishBodyPath(sp.shape, L, hh);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = css(sp.stripe, 0.55); ctx.lineWidth = Math.max(1.5, L * 0.012); ctx.stroke();
  /* markings, clipped to the body */
  ctx.save(); fishBodyPath(sp.shape, L, hh); ctx.clip();
  ctx.fillStyle = css(sp.stripe, 0.34);
  if (sp.spots) {
    for (let i = 0; i < 14; i++) {
      const sx = L * (0.32 - (i % 5) * 0.17), sy = hh * ((i / 5 | 0) - 1) * 0.62 + ((i * 37) % 11 - 5);
      ctx.beginPath(); ctx.arc(sx, sy, L * 0.035, 0, TAU); ctx.fill();
    }
  } else if (sp.shape !== 'eel') {
    for (let i = 0; i < 4; i++) {
      const sx = L * (0.22 - i * 0.17);
      ctx.save(); ctx.translate(sx, 0); ctx.rotate(0.35);
      ctx.fillRect(-L * 0.02, -hh * 1.3, L * 0.04, hh * 2.6);
      ctx.restore();
    }
  } else {
    ctx.fillRect(-L * 0.5, -hh * 0.28, L, hh * 0.2);
  }
  /* scale sheen */
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath(); ctx.ellipse(L * 0.08, -hh * 0.42, L * 0.3, hh * 0.34, -0.12, 0, TAU); ctx.fill();
  ctx.restore();
  /* pectoral fin over the body */
  ctx.save(); ctx.translate(L * 0.16, hh * 0.35); ctx.rotate(0.7 + wag * 0.8);
  ctx.fillStyle = css(sp.fin, 0.85);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.16, hh * 0.5, -L * 0.2, hh * 1.05);
  ctx.quadraticCurveTo(-L * 0.05, hh * 0.7, L * 0.03, hh * 0.1);
  ctx.fill(); ctx.restore();
  /* gill curve + eye + mouth */
  ctx.strokeStyle = css(sp.stripe, 0.65); ctx.lineWidth = Math.max(1.5, L * 0.014);
  ctx.beginPath(); ctx.arc(L * 0.3, 0, hh * 0.78, -1.15, 1.15); ctx.stroke();
  const eyeR = Math.max(3, L * 0.032);
  ctx.fillStyle = '#10131f'; ctx.beginPath(); ctx.arc(L * 0.38, -hh * 0.28, eyeR, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.38 + eyeR * 0.35, -hh * 0.28 - eyeR * 0.35, eyeR * 0.38, 0, TAU); ctx.fill();
  ctx.strokeStyle = css(sp.stripe, 0.8); ctx.lineWidth = Math.max(1.5, L * 0.013);
  ctx.beginPath();
  if (sp.boss) { /* the ember jaw, open */
    ctx.moveTo(L * 0.52, hh * 0.05); ctx.lineTo(L * 0.3, hh * 0.42);
    ctx.stroke();
    ctx.fillStyle = '#ffd9a0';
    for (let i = 0; i < 6; i++) {
      const tx = L * (0.5 - i * 0.035), ty = hh * (0.06 + i * 0.055);
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - L * 0.012, ty + hh * 0.3); ctx.lineTo(tx - L * 0.028, ty + hh * 0.02); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,140,60,0.85)';
    ctx.beginPath(); ctx.ellipse(L * 0.4, hh * 0.3, L * 0.07, hh * 0.3, 0.5, 0, TAU); ctx.fill();
  } else {
    ctx.arc(L * 0.44, hh * 0.12, hh * 0.3, 0.25, 1.5); ctx.stroke();
  }
  if (sp.lure) { /* the angler's own lantern on a stalk */
    ctx.strokeStyle = css(sp.stripe, 0.9); ctx.lineWidth = Math.max(2, L * 0.016);
    ctx.beginPath(); ctx.moveTo(L * 0.34, -hh * 0.8);
    ctx.quadraticCurveTo(L * 0.55, -hh * 1.9, L * 0.72, -hh * 1.55); ctx.stroke();
    const pulse = 0.75 + 0.25 * Math.sin(t * 4 + (opts.phase || 0));
    const g = ctx.createRadialGradient(L * 0.72, -hh * 1.55, 1, L * 0.72, -hh * 1.55, L * 0.3 * pulse);
    g.addColorStop(0, 'rgba(255,236,170,0.95)'); g.addColorStop(0.25, 'rgba(255,205,110,0.55)'); g.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L * 0.72, -hh * 1.55, L * 0.3 * pulse, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(L * 0.72, -hh * 1.55, L * 0.035, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function drawSilhouette(sp, x, y, dir, t, alpha) {
  /* sonar shadow: what the ping thinks is down there */
  ctx.save(); ctx.globalAlpha = alpha;
  const dark = Object.assign({}, sp, { body: [8, 26, 44], belly: [8, 26, 44], fin: [8, 26, 44], stripe: [8, 26, 44], glow: false, lure: false, spots: false });
  drawFish(dark, x, y, dir, t, {});
  ctx.restore();
}
