'use strict';
/* ============================================================
   world.js — the place itself. A dusk that deepens over the
   day, weather fronts that roll in and rewrite the menu, the
   four-zone water column with kelp, reef and abyss lanterns,
   the sonar cone sweeping from the hull, and the little boat
   with its lantern and creel.
   ============================================================ */
const BOAT_X = 292, ROD_TIP = { x: 408, y: 92 };
let decorSeed = 1234567;
function drnd() { decorSeed = (decorSeed * 1664525 + 1013904223) >>> 0; return decorSeed / 4294967296; }
const KELP = [], ROCKS = [], MOTES = [], STARS = [], CLOUDS = [];
for (let i = 0; i < 30; i++) KELP.push({ x: 90 + drnd() * 1140, h: 52 + drnd() * 62, ph: drnd() * TAU, w: 4.5 + drnd() * 5, base: 372 + drnd() * 16 });
for (let i = 0; i < 18; i++) ROCKS.push({ x: 60 + drnd() * 1180, y: 500 + drnd() * 34, r: 16 + drnd() * 38, coral: drnd() < 0.55, hue: drnd() });
for (let i = 0; i < 70; i++) MOTES.push({ x: drnd() * W, y: 540 + drnd() * 170, ph: drnd() * TAU, r: 1 + drnd() * 2.4 });
for (let i = 0; i < 90; i++) STARS.push({ x: drnd() * W, y: drnd() * 130, r: drnd() * 1.6 + 0.4, ph: drnd() * TAU });
for (let i = 0; i < 7; i++) CLOUDS.push({ x: drnd() * W, y: 18 + drnd() * 74, s: 0.7 + drnd() * 1.1, v: 4 + drnd() * 7 });

function skyColors(dayT, frontId) {
  /* afternoon gold -> ember dusk -> lantern night */
  const stops = [
    [0.0, [92, 150, 196], [252, 214, 150]],
    [0.45, [70, 92, 168], [250, 164, 96]],
    [0.78, [44, 44, 104], [232, 110, 84]],
    [1.0, [16, 18, 54], [92, 64, 96]],
  ];
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++)
    if (dayT >= stops[i][0] && dayT <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
  const t = clamp((dayT - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1);
  let top = mixc(a[1], b[1], t), hor = mixc(a[2], b[2], t);
  if (frontId === 'squall') { top = mixc(top, [38, 44, 66], 0.72); hor = mixc(hor, [86, 92, 110], 0.66); }
  if (frontId === 'breeze') { top = mixc(top, [60, 80, 130], 0.3); hor = mixc(hor, [200, 170, 140], 0.25); }
  return { top, hor };
}
function drawSky(G) {
  const { top, hor } = skyColors(G.dayT, FRONTS[G.front].id);
  const g = ctx.createLinearGradient(0, 0, 0, SURF);
  g.addColorStop(0, css(top)); g.addColorStop(1, css(hor));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, SURF + 2);
  if (G.dayT > 0.55) { /* stars fade in as the lanterns take over */
    ctx.fillStyle = '#fff';
    for (const s of STARS) {
      ctx.globalAlpha = (G.dayT - 0.55) * 1.8 * (0.5 + 0.5 * Math.sin(G.t * 2 + s.ph));
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  /* sun sliding down, moon rising opposite */
  const sunX = lerp(980, 1180, G.dayT), sunY = lerp(52, SURF + 26, Math.pow(G.dayT, 1.4));
  if (sunY < SURF + 10) {
    const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
    sg.addColorStop(0, 'rgba(255,226,160,0.95)'); sg.addColorStop(0.22, 'rgba(255,190,110,0.55)'); sg.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9b8'; ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, TAU); ctx.fill();
  }
  if (G.dayT > 0.4) {
    const mx = lerp(150, 320, G.dayT), my = lerp(96, 44, G.dayT);
    ctx.fillStyle = 'rgba(240,244,255,0.92)';
    ctx.beginPath(); ctx.arc(mx, my, 17, 0, TAU); ctx.fill();
    ctx.fillStyle = css(top, 0.9);
    ctx.beginPath(); ctx.arc(mx + 8, my - 5, 14, 0, TAU); ctx.fill();
  }
  /* headlands + a lighthouse that wakes at dusk */
  ctx.fillStyle = css(mixc(top, [10, 14, 34], 0.62));
  ctx.beginPath(); ctx.moveTo(0, SURF); ctx.quadraticCurveTo(120, 96, 300, SURF); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1010, SURF); ctx.quadraticCurveTo(1150, 84, W, 128); ctx.lineTo(W, SURF); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e2d4'; ctx.fillRect(1146, 62, 13, 44);
  ctx.fillStyle = '#c84b3c'; ctx.fillRect(1146, 74, 13, 9); ctx.fillRect(1146, 92, 13, 9);
  ctx.fillStyle = '#2a2f45'; ctx.fillRect(1143, 54, 19, 9);
  if (G.dayT > 0.5 || FRONTS[G.front].id === 'squall') {
    const sweep = Math.sin(G.t * 0.55) * 0.5;
    ctx.save(); ctx.translate(1152, 58); ctx.rotate(2.75 + sweep);
    const bg = ctx.createLinearGradient(0, 0, 340, 0);
    bg.addColorStop(0, 'rgba(255,240,190,0.5)'); bg.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(340, -26); ctx.lineTo(340, 26); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffedb5'; ctx.beginPath(); ctx.arc(1152, 58, 5, 0, TAU); ctx.fill();
  }
  /* clouds, darkening with the front */
  const dark = FRONTS[G.front].id === 'squall' ? 0.78 : FRONTS[G.front].id === 'breeze' ? 0.4 : 0.12;
  for (const c of CLOUDS) {
    const cx = ((c.x + G.t * c.v * (FRONTS[G.front].id === 'squall' ? 4 : 1)) % (W + 320)) - 160;
    ctx.fillStyle = css(mixc([255, 244, 230], [52, 58, 80], dark), 0.82);
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -13, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * c.s, c.y + oy * c.s, r * c.s * 1.5, r * c.s * 0.52, 0, 0, TAU); ctx.fill();
    }
  }
}
function drawWaterColumn(G) {
  for (let i = 0; i < 4; i++) {
    const z = ZONES[i];
    const g = ctx.createLinearGradient(0, z.y0, 0, z.y1);
    g.addColorStop(0, css(z.top)); g.addColorStop(1, css(z.bot));
    ctx.fillStyle = g; ctx.fillRect(0, z.y0, W, z.y1 - z.y0 + 1);
  }
  /* sun rays raking the shallows, fading with the day */
  const rayA = 0.16 * (1 - G.dayT * 0.8) * (FRONTS[G.front].id === 'squall' ? 0.25 : 1);
  if (rayA > 0.01) {
    ctx.fillStyle = 'rgba(255,240,190,' + rayA + ')';
    for (let i = 0; i < 6; i++) {
      const x = 180 + i * 190 + Math.sin(G.t * 0.4 + i * 1.7) * 26;
      ctx.beginPath();
      ctx.moveTo(x, SURF); ctx.lineTo(x + 54, SURF); ctx.lineTo(x + 150, 400); ctx.lineTo(x + 60, 400);
      ctx.closePath(); ctx.fill();
    }
  }
  /* kelp forest swaying in the current */
  for (const k of KELP) {
    const sway = Math.sin(G.t * 0.9 + k.ph) * 13 * (FRONTS[G.front].id === 'squall' ? 1.9 : 1);
    ctx.strokeStyle = 'rgba(38,140,92,0.6)'; ctx.lineWidth = k.w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(k.x, k.base);
    ctx.bezierCurveTo(k.x - sway * 0.5, k.base - k.h * 0.35, k.x + sway * 0.7, k.base - k.h * 0.7, k.x + sway, k.base - k.h);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(74,190,120,0.5)'; ctx.lineWidth = k.w * 0.45;
    ctx.beginPath(); ctx.moveTo(k.x + 7, k.base);
    ctx.quadraticCurveTo(k.x + 7 + sway * 0.5, k.base - k.h * 0.4, k.x + 7 + sway * 1.15, k.base - k.h * 0.78);
    ctx.stroke();
  }
  /* twilight reef: rocks and coral fans */
  for (const r of ROCKS) {
    ctx.fillStyle = 'rgba(26,44,74,0.95)';
    ctx.beginPath(); ctx.ellipse(r.x, r.y + r.r * 0.4, r.r * 1.5, r.r * 0.72, 0, Math.PI, TAU); ctx.fill();
    if (r.coral) {
      ctx.strokeStyle = r.hue < 0.5 ? 'rgba(240,120,110,0.62)' : 'rgba(250,170,90,0.62)';
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let b = -2; b <= 2; b++) {
        ctx.beginPath(); ctx.moveTo(r.x, r.y - 2);
        ctx.quadraticCurveTo(r.x + b * 7, r.y - r.r * 0.5, r.x + b * 11 + Math.sin(G.t * 1.3 + b) * 3, r.y - r.r * 0.78);
        ctx.stroke();
      }
    }
  }
  /* abyss lantern motes + the floor */
  for (const m of MOTES) {
    const a = 0.35 + 0.4 * Math.sin(G.t * 1.8 + m.ph);
    ctx.fillStyle = 'rgba(255,214,140,' + Math.max(0.06, a) + ')';
    ctx.beginPath(); ctx.arc(m.x + Math.sin(G.t * 0.3 + m.ph) * 9, m.y, m.r, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#060d24';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, H - 14 - Math.sin(x * 0.011 + 2) * 10 - (x % 240 === 0 ? 12 : 0));
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  /* zone seams + labels: the menu, written on the water */
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    const z = ZONES[i];
    if (i > 0) {
      ctx.strokeStyle = 'rgba(190,230,255,0.20)'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 9]);
      ctx.beginPath(); ctx.moveTo(0, z.y0); ctx.lineTo(W, z.y0); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(6,16,34,0.45)';
    const label = z.name + '  ' + z.d0 + '–' + z.d1 + 'm';
    const tw = ctx.measureText(label).width;
    const ly = z.y0 + (i === 0 ? 42 : 8); /* shallows label sits below the hull */
    ctx.beginPath(); ctx.roundRect(14, ly, tw + 18, 24, 7); ctx.fill();
    ctx.fillStyle = z.label; ctx.fillText(label, 23, ly + 12.5);
  }
  /* surface chop */
  const chop = FRONTS[G.front].id === 'squall' ? 7 : FRONTS[G.front].id === 'breeze' ? 4 : 2;
  ctx.strokeStyle = 'rgba(220,245,255,0.75)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = SURF + Math.sin(x * 0.03 + G.t * 3.2) * chop * 0.55 + Math.sin(x * 0.011 - G.t * 1.7) * chop * 0.45;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(190,235,250,0.20)'; ctx.fillRect(0, SURF, W, 7);
}
function drawSonar(G) {
  /* the cone sweeps from the hull; a ping paints blips that fade */
  const ox = BOAT_X + 6, oy = SURF + 16;
  const sweep = Math.sin(G.t * 0.85) * 0.62;
  const base = Math.PI / 2 + sweep;
  const range = 470 + G.gear.sonar * 60;
  const g = ctx.createRadialGradient(ox, oy, 10, ox, oy, range);
  g.addColorStop(0, 'rgba(120,255,210,0.30)'); g.addColorStop(1, 'rgba(120,255,210,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(ox, oy);
  ctx.arc(ox, oy, range, base - 0.34, base + 0.34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(140,255,220,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ox, oy);
  ctx.lineTo(ox + Math.cos(base) * range, oy + Math.sin(base) * range); ctx.stroke();
  /* expanding ping rings */
  for (const p of G.pings) {
    ctx.strokeStyle = 'rgba(140,255,220,' + (0.4 * (1 - p.r / 560)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ox, oy, p.r, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  /* blips: size is the truth, colour is the warning */
  for (const f of G.ambient) {
    if (f.blip <= 0.02) continue;
    const r = 4 + f.sp.len * 0.045;
    ctx.fillStyle = f.sp.boss ? 'rgba(255,84,60,' + f.blip + ')' : 'rgba(150,255,220,' + (f.blip * 0.9) + ')';
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(f.x, f.y, r + 5 + (1 - f.blip) * 12, 0, TAU); ctx.stroke();
    if (f.sp.boss) {
      ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,120,90,' + f.blip + ')';
      ctx.fillText('⚠ HUGE BLIP — OLD EMBERJAW', f.x, f.y - 52);
    } else if (G.gear.sonar >= 1 && f.blip > 0.45) {
      ctx.font = '700 12.5px system-ui, sans-serif'; ctx.textAlign = 'center';
      const nw = ctx.measureText(f.sp.name).width;
      ctx.fillStyle = 'rgba(4,18,26,' + (f.blip * 0.72) + ')';
      ctx.beginPath(); ctx.roundRect(f.x - nw / 2 - 7, f.y - r - 24, nw + 14, 19, 6); ctx.fill();
      ctx.fillStyle = 'rgba(200,255,235,' + f.blip + ')';
      ctx.fillText(f.sp.name, f.x, f.y - r - 14);
    }
  }
}
function drawBoat(G) {
  const bob = Math.sin(G.t * 1.6) * (FRONTS[G.front].id === 'squall' ? 6 : 3);
  const tilt = Math.sin(G.t * 1.3) * (FRONTS[G.front].id === 'squall' ? 0.045 : 0.018);
  ctx.save(); ctx.translate(BOAT_X, SURF + bob); ctx.rotate(tilt);
  /* hull */
  ctx.fillStyle = '#6e3f28';
  ctx.beginPath();
  ctx.moveTo(-118, -6); ctx.lineTo(118, -6); ctx.lineTo(88, 34); ctx.quadraticCurveTo(0, 48, -84, 34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5433'; ctx.fillRect(-118, -14, 236, 10);
  ctx.fillStyle = '#54301e';
  for (let i = 0; i < 5; i++) ctx.fillRect(-96 + i * 44, 2, 5, 30);
  ctx.font = 'italic 700 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#f4e3c2'; ctx.fillText('Lantern Tide', 0, 20);
  /* mast + lantern, lit as the day dies */
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-72, -12); ctx.lineTo(-72, -128); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-72, -128); ctx.lineTo(-34, -112); ctx.stroke();
  const lit = 0.35 + G.dayT * 0.65;
  const lg = ctx.createRadialGradient(-30, -102, 2, -30, -102, 92);
  lg.addColorStop(0, 'rgba(255,214,130,' + (0.75 * lit) + ')'); lg.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(-30, -102, 92, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2c2118'; ctx.fillRect(-39, -116, 18, 26);
  ctx.fillStyle = '#ffd98a'; ctx.fillRect(-35, -111, 10, 16);
  /* creel basket that fills with the day */
  ctx.fillStyle = '#a97c46';
  ctx.beginPath(); ctx.moveTo(-112, -12); ctx.lineTo(-66, -12); ctx.lineTo(-74, -40); ctx.lineTo(-104, -40); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-110 + i * 3, -20 - i * 8); ctx.lineTo(-68 - i * 3, -20 - i * 8); ctx.stroke(); }
  if (G.creel.length) {
    const top = G.creel[G.creel.length - 1];
    drawFish(top.sp, -89, -40, 1, G.t, { scale: 0.25, tilt: -0.55 });
  }
  /* the angler, leaning into the fight */
  const lean = G.state === 'fight' ? -0.16 - G.hooked.strain * 0.12 : Math.sin(G.t * 1.1) * 0.03;
  ctx.save(); ctx.translate(58, -12); ctx.rotate(lean);
  ctx.strokeStyle = '#26304d'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4, -34); ctx.stroke();          /* legs */
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(10, -32); ctx.stroke();
  ctx.strokeStyle = '#c84b3c'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(2, -32); ctx.lineTo(6, -66); ctx.stroke();       /* coat */
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(8, -78, 11, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8b23c';                                                     /* sou'wester hat */
  ctx.beginPath(); ctx.ellipse(8, -86, 19, 6, -0.12, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -88, 11, Math.PI, TAU); ctx.fill();
  ctx.strokeStyle = '#c84b3c'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(6, -60); ctx.lineTo(30, -48); ctx.stroke();       /* arms to the rod */
  ctx.beginPath(); ctx.moveTo(6, -56); ctx.lineTo(24, -40); ctx.stroke();
  ctx.restore();
  /* rod, bending with the strain on the line */
  const bend = G.state === 'fight' ? 26 + G.hooked.strain * 66 : G.state === 'bite' ? 30 : 8;
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(86, -52);
  ctx.quadraticCurveTo(116, -96 - bend * 0.3, ROD_TIP.x - BOAT_X, ROD_TIP.y - SURF + bend * 0.55);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd8'; ctx.beginPath(); ctx.arc(92, -46, 7, 0, TAU); ctx.fill();
  ctx.restore();
  G.rodTipNow = { x: ROD_TIP.x, y: ROD_TIP.y + bob + (G.state === 'fight' ? (26 + G.hooked.strain * 66) * 0.55 : 4) };
}
function drawWeather(G) {
  const id = FRONTS[G.front].id;
  if (id === 'squall') {
    ctx.strokeStyle = 'rgba(190,220,255,0.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 173 + G.t * 620) % (W + 200)) - 100;
      const y = (i * 97 + G.t * 980) % (SURF + 60);
      ctx.moveTo(x, y); ctx.lineTo(x - 13, y + 30);
    }
    ctx.stroke();
    if (G.lightning > 0) { ctx.fillStyle = 'rgba(230,240,255,' + G.lightning * 0.5 + ')'; ctx.fillRect(0, 0, W, SURF); }
  } else if (id === 'breeze') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x = ((i * 251 + G.t * 340) % (W + 260)) - 130, y = 40 + (i * 53) % 110;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 42, y - 7, x + 88, y); ctx.stroke();
    }
  }
}
/* ---------- particles: splashes, bubbles, coins, spray ---------- */
function spawn(G, p) { if (G.particles.length < 420) G.particles.push(p); }
function splash(G, x, y, n, power) {
  for (let i = 0; i < n; i++)
    spawn(G, { kind: 'drop', x, y, vx: rr(-1, 1) * 130 * power, vy: rr(-260, -60) * power, life: rr(0.4, 0.9), t: 0, r: rr(2, 5) });
  G.ripples.push({ x, y: SURF + 3, r: 6, t: 0 });
}
function bubbles(G, x, y, n) {
  for (let i = 0; i < n; i++)
    spawn(G, { kind: 'bubble', x: x + rr(-16, 16), y: y + rr(-8, 8), vx: rr(-9, 9), vy: rr(-66, -30), life: rr(0.7, 1.6), t: 0, r: rr(2, 5.5) });
}
function coinBurst(G, x, y, n) {
  for (let i = 0; i < n; i++)
    spawn(G, { kind: 'coin', x, y, vx: rr(-150, 150), vy: rr(-330, -140), life: rr(0.7, 1.2), t: 0, r: rr(5, 8) });
}
const CONFETTI = ['#ffd98a', '#7be495', '#ffb347', '#a8e6ff', '#ff9d7a'];
function confetti(G, x, y, n) {
  for (let i = 0; i < n; i++)
    spawn(G, { kind: 'confetti', x, y, vx: rr(-190, 190), vy: rr(-360, -90),
      life: rr(0.8, 1.5), t: 0, r: rr(3.5, 6.5), rot: rr(0, TAU), col: pick(CONFETTI) });
}
/* the frenzy zone boils gold: shimmer band, rising sparkle, a timer
   written on the water so the decision — chase it? — reads at a glance */
function drawFrenzy(G, labelOnly) {
  if (G.frenzy < 0) return;
  const z = ZONES[G.frenzy];
  if (labelOnly) { /* second pass: the timer pill rides above the fish */
    ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = '🐠 FRENZY ' + Math.ceil(G.frenzyT) + 's — bites fast · +50% value';
    const tw = ctx.measureText(label).width, cx = Math.min(W / 2, 980 - tw / 2 - 24);
    ctx.fillStyle = 'rgba(60,36,4,0.88)';
    ctx.beginPath(); ctx.roundRect(cx - tw / 2 - 16, z.y0 + 10, tw + 32, 32, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffd98a'; ctx.fillText(label, cx, z.y0 + 27);
    return;
  }
  const pulse = 0.10 + 0.05 * Math.sin(G.t * 6);
  ctx.fillStyle = 'rgba(255,196,80,' + pulse + ')';
  ctx.fillRect(0, z.y0, W, z.y1 - z.y0);
  ctx.strokeStyle = 'rgba(255,217,138,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -G.t * 60;
  ctx.beginPath(); ctx.moveTo(0, z.y0 + 2); ctx.lineTo(W, z.y0 + 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, z.y1 - 2); ctx.lineTo(W, z.y1 - 2); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 26; i++) {
    const x = ((i * 173 + G.t * 90) % W), y = z.y0 + ((i * 61 + G.t * 47) % Math.max(20, z.y1 - z.y0 - 16)) + 8;
    ctx.fillStyle = 'rgba(255,236,180,' + (0.35 + 0.3 * Math.sin(G.t * 7 + i)) + ')';
    ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
  }
  /* timer pill drawn in the labelOnly pass, above the fish layer */
}
function updateParticles(G, dt) {
  for (const p of G.particles) {
    p.t += dt;
    if (p.kind === 'drop' || p.kind === 'coin') p.vy += 760 * dt;
    if (p.kind === 'confetti') { p.vy += 520 * dt; p.vx *= (1 - dt * 1.6); p.rot += dt * 9; }
    if (p.kind === 'bubble') { p.x += Math.sin((G.t + p.t) * 9) * 22 * dt; if (p.y < SURF + 8) p.t = p.life; }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  G.particles = G.particles.filter(p => p.t < p.life);
  for (const r of G.ripples) { r.t += dt; r.r += 95 * dt; }
  G.ripples = G.ripples.filter(r => r.t < 1.1);
}
function drawParticles(G) {
  for (const r of G.ripples) {
    ctx.strokeStyle = 'rgba(220,248,255,' + (0.55 * (1 - r.t / 1.1)) + ')'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.22, 0, 0, TAU); ctx.stroke();
  }
  for (const p of G.particles) {
    const a = 1 - p.t / p.life;
    if (p.kind === 'drop') { ctx.fillStyle = 'rgba(215,244,255,' + a + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    else if (p.kind === 'bubble') {
      ctx.strokeStyle = 'rgba(210,240,255,' + (a * 0.8) + ')'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.stroke();
    } else if (p.kind === 'coin') {
      ctx.fillStyle = 'rgba(255,205,84,' + a + ')';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * Math.abs(Math.cos(G.t * 9 + p.x)), p.r, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(190,130,30,' + a + ')'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (p.kind === 'confetti') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = a; ctx.fillStyle = p.col;
      ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
      ctx.restore(); ctx.globalAlpha = 1;
    }
  }
}
