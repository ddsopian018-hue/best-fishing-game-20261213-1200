'use strict';
/*
 * world.js — scenery and weather for Lantern Tide.
 *
 * Everything the player looks at but never touches lives here:
 * the sky sliding from afternoon into lantern-lit night, the
 * stacked depth zones with their kelp / reef / abyss dressing,
 * the sonar cone and its blips, the boat, the weather fronts,
 * the frenzy band, and the particle pool (splashes, bubbles,
 * coins, confetti).
 *
 * Two invariants the rest of the game leans on:
 *   1. Decor is scattered from its own seeded generator, in a
 *      fixed order, so the backdrop is identical on every load
 *      and never steals numbers from the gameplay RNG.
 *   2. Particle spawners draw from the gameplay RNG in field
 *      order (velocity, then life, then size), so seeded scenes
 *      (?shot=...) reproduce exactly.
 */

/* Anchor points other files aim at: hull centre and rod tip. */
const BOAT_X = 292;
const ROD_TIP = { x: 408, y: 92 };

/* ------------------------------------------------------------------ */
/* Seeded decor scatter                                                */
/* ------------------------------------------------------------------ */

let decorState = 1234567;
function decorNext() {
  decorState = (decorState * 1664525 + 1013904223) >>> 0;
  return decorState / 4294967296;
}
function scatter(count, makeOne) {
  const items = [];
  for (let i = 0; i < count; i++) items.push(makeOne());
  return items;
}

/* Drawn back-to-front in drawWaterColumn / drawSky; the creation
   order below is part of the seeded layout, do not reorder. */
const KELP = scatter(30, () => ({
  x: 90 + decorNext() * 1140,
  h: 52 + decorNext() * 62,
  ph: decorNext() * TAU,
  w: 4.5 + decorNext() * 5,
  base: 372 + decorNext() * 16,
}));
const ROCKS = scatter(18, () => ({
  x: 60 + decorNext() * 1180,
  y: 500 + decorNext() * 34,
  r: 16 + decorNext() * 38,
  coral: decorNext() < 0.55,
  hue: decorNext(),
}));
const MOTES = scatter(70, () => ({
  x: decorNext() * W,
  y: 540 + decorNext() * 170,
  ph: decorNext() * TAU,
  r: 1 + decorNext() * 2.4,
}));
const STARS = scatter(90, () => ({
  x: decorNext() * W,
  y: decorNext() * 130,
  r: decorNext() * 1.6 + 0.4,
  ph: decorNext() * TAU,
}));
const CLOUDS = scatter(7, () => ({
  x: decorNext() * W,
  y: 18 + decorNext() * 74,
  s: 0.7 + decorNext() * 1.1,
  v: 4 + decorNext() * 7,
}));

/* ------------------------------------------------------------------ */
/* Small canvas primitives                                             */
/* ------------------------------------------------------------------ */

const frontOf = (G) => FRONTS[G.front].id;
const rgba = (r, g, b, a) => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';

function fillDisc(x, y, r, style) {
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}
function fillEllipse(x, y, rx, ry, rot, style) {
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fill();
}
function fillRect(x, y, w, h, style) {
  ctx.fillStyle = style;
  ctx.fillRect(x, y, w, h);
}
function verticalGradient(y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, style] of stops) g.addColorStop(at, style);
  return g;
}
function radialGradient(x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [at, style] of stops) g.addColorStop(at, style);
  return g;
}

/* ------------------------------------------------------------------ */
/* Sky: dayT runs 0 (afternoon) to 1 (lantern night)                   */
/* ------------------------------------------------------------------ */

/* [dayT, zenith rgb, horizon rgb] keyframes, interpolated. */
const SKY_STOPS = [
  [0.0, [92, 150, 196], [252, 214, 150]],
  [0.45, [70, 92, 168], [250, 164, 96]],
  [0.78, [44, 44, 104], [232, 110, 84]],
  [1.0, [16, 18, 54], [92, 64, 96]],
];
/* Fronts re-tint the whole sky: [zenith, zenithMix, horizon, horizonMix]. */
const FRONT_SKY_TINT = {
  squall: [[38, 44, 66], 0.72, [86, 92, 110], 0.66],
  breeze: [[60, 80, 130], 0.3, [200, 170, 140], 0.25],
};

function skyColors(dayT, frontId) {
  let lo = SKY_STOPS[0];
  let hi = SKY_STOPS[SKY_STOPS.length - 1];
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    if (dayT >= SKY_STOPS[i][0] && dayT <= SKY_STOPS[i + 1][0]) {
      lo = SKY_STOPS[i];
      hi = SKY_STOPS[i + 1];
      break;
    }
  }
  const t = clamp((dayT - lo[0]) / Math.max(0.001, hi[0] - lo[0]), 0, 1);
  let top = mixc(lo[1], hi[1], t);
  let hor = mixc(lo[2], hi[2], t);
  const tint = FRONT_SKY_TINT[frontId];
  if (tint) {
    top = mixc(top, tint[0], tint[1]);
    hor = mixc(hor, tint[2], tint[3]);
  }
  return { top, hor };
}

function paintStars(G) {
  if (G.dayT <= 0.55) return;
  ctx.fillStyle = '#fff';
  for (const s of STARS) {
    ctx.globalAlpha = (G.dayT - 0.55) * 1.8 * (0.5 + 0.5 * Math.sin(G.t * 2 + s.ph));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintSunAndMoon(G, top) {
  const sunX = lerp(980, 1180, G.dayT);
  const sunY = lerp(52, SURF + 26, Math.pow(G.dayT, 1.4));
  if (sunY < SURF + 10) {
    const glow = radialGradient(sunX, sunY, 4, 130, [
      [0, 'rgba(255,226,160,0.95)'],
      [0.22, 'rgba(255,190,110,0.55)'],
      [1, 'rgba(255,170,90,0)'],
    ]);
    fillDisc(sunX, sunY, 130, glow);
    fillDisc(sunX, sunY, 27, '#ffe9b8');
  }
  if (G.dayT > 0.4) {
    const mx = lerp(150, 320, G.dayT);
    const my = lerp(96, 44, G.dayT);
    fillDisc(mx, my, 17, 'rgba(240,244,255,0.92)');
    /* offset disc in sky colour carves the crescent */
    fillDisc(mx + 8, my - 5, 14, css(top, 0.9));
  }
}

function paintHeadlands(G, top) {
  ctx.fillStyle = css(mixc(top, [10, 14, 34], 0.62));
  ctx.beginPath();
  ctx.moveTo(0, SURF);
  ctx.quadraticCurveTo(120, 96, 300, SURF);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1010, SURF);
  ctx.quadraticCurveTo(1150, 84, W, 128);
  ctx.lineTo(W, SURF);
  ctx.closePath();
  ctx.fill();

  /* lighthouse on the right headland */
  fillRect(1146, 62, 13, 44, '#e8e2d4');
  fillRect(1146, 74, 13, 9, '#c84b3c');
  fillRect(1146, 92, 13, 9, '#c84b3c');
  fillRect(1143, 54, 19, 9, '#2a2f45');

  const lampOn = G.dayT > 0.5 || frontOf(G) === 'squall';
  if (!lampOn) return;
  const sweep = Math.sin(G.t * 0.55) * 0.5;
  ctx.save();
  ctx.translate(1152, 58);
  ctx.rotate(2.75 + sweep);
  const beam = ctx.createLinearGradient(0, 0, 340, 0);
  beam.addColorStop(0, 'rgba(255,240,190,0.5)');
  beam.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(340, -26);
  ctx.lineTo(340, 26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  fillDisc(1152, 58, 5, '#ffedb5');
}

/* Puff offsets making up one cloud: [dx, dy, radius] before scaling. */
const CLOUD_PUFFS = [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -13, 24]];
const CLOUD_DARKNESS = { squall: 0.78, breeze: 0.4 };

function paintClouds(G) {
  const id = frontOf(G);
  const dark = CLOUD_DARKNESS[id] !== undefined ? CLOUD_DARKNESS[id] : 0.12;
  const speedUp = id === 'squall' ? 4 : 1;
  const style = css(mixc([255, 244, 230], [52, 58, 80], dark), 0.82);
  for (const c of CLOUDS) {
    const cx = ((c.x + G.t * c.v * speedUp) % (W + 320)) - 160;
    for (const [ox, oy, r] of CLOUD_PUFFS) {
      fillEllipse(cx + ox * c.s, c.y + oy * c.s, r * c.s * 1.5, r * c.s * 0.52, 0, style);
    }
  }
}

function drawSky(G) {
  const { top, hor } = skyColors(G.dayT, frontOf(G));
  ctx.fillStyle = verticalGradient(0, SURF, [[0, css(top)], [1, css(hor)]]);
  ctx.fillRect(0, 0, W, SURF + 2);
  paintStars(G);
  paintSunAndMoon(G, top);
  paintHeadlands(G, top);
  paintClouds(G);
}

/* ------------------------------------------------------------------ */
/* Water column: four zone bands plus their dressing                   */
/* ------------------------------------------------------------------ */

function paintZoneBands() {
  for (let i = 0; i < 4; i++) {
    const z = ZONES[i];
    ctx.fillStyle = verticalGradient(z.y0, z.y1, [[0, css(z.top)], [1, css(z.bot)]]);
    ctx.fillRect(0, z.y0, W, z.y1 - z.y0 + 1);
  }
}

function paintSunRays(G) {
  const alpha = 0.16 * (1 - G.dayT * 0.8) * (frontOf(G) === 'squall' ? 0.25 : 1);
  if (alpha <= 0.01) return;
  ctx.fillStyle = rgba(255, 240, 190, alpha);
  for (let i = 0; i < 6; i++) {
    const x = 180 + i * 190 + Math.sin(G.t * 0.4 + i * 1.7) * 26;
    ctx.beginPath();
    ctx.moveTo(x, SURF);
    ctx.lineTo(x + 54, SURF);
    ctx.lineTo(x + 150, 400);
    ctx.lineTo(x + 60, 400);
    ctx.closePath();
    ctx.fill();
  }
}

function paintKelp(G) {
  const swayScale = frontOf(G) === 'squall' ? 1.9 : 1;
  ctx.lineCap = 'round';
  for (const k of KELP) {
    const sway = Math.sin(G.t * 0.9 + k.ph) * 13 * swayScale;
    /* main frond */
    ctx.strokeStyle = 'rgba(38,140,92,0.6)';
    ctx.lineWidth = k.w;
    ctx.beginPath();
    ctx.moveTo(k.x, k.base);
    ctx.bezierCurveTo(
      k.x - sway * 0.5, k.base - k.h * 0.35,
      k.x + sway * 0.7, k.base - k.h * 0.7,
      k.x + sway, k.base - k.h,
    );
    ctx.stroke();
    /* lighter companion frond, offset right and shorter */
    ctx.strokeStyle = 'rgba(74,190,120,0.5)';
    ctx.lineWidth = k.w * 0.45;
    ctx.beginPath();
    ctx.moveTo(k.x + 7, k.base);
    ctx.quadraticCurveTo(
      k.x + 7 + sway * 0.5, k.base - k.h * 0.4,
      k.x + 7 + sway * 1.15, k.base - k.h * 0.78,
    );
    ctx.stroke();
  }
}

function paintReef(G) {
  for (const r of ROCKS) {
    ctx.fillStyle = 'rgba(26,44,74,0.95)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + r.r * 0.4, r.r * 1.5, r.r * 0.72, 0, Math.PI, TAU);
    ctx.fill();
    if (!r.coral) continue;
    ctx.strokeStyle = r.hue < 0.5 ? 'rgba(240,120,110,0.62)' : 'rgba(250,170,90,0.62)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let b = -2; b <= 2; b++) {
      ctx.beginPath();
      ctx.moveTo(r.x, r.y - 2);
      ctx.quadraticCurveTo(
        r.x + b * 7, r.y - r.r * 0.5,
        r.x + b * 11 + Math.sin(G.t * 1.3 + b) * 3, r.y - r.r * 0.78,
      );
      ctx.stroke();
    }
  }
}

function paintAbyss(G) {
  for (const m of MOTES) {
    const a = 0.35 + 0.4 * Math.sin(G.t * 1.8 + m.ph);
    fillDisc(
      m.x + Math.sin(G.t * 0.3 + m.ph) * 9,
      m.y,
      m.r,
      rgba(255, 214, 140, Math.max(0.06, a)),
    );
  }
  /* sea floor silhouette */
  ctx.fillStyle = '#060d24';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 80) {
    ctx.lineTo(x, H - 14 - Math.sin(x * 0.011 + 2) * 10 - (x % 240 === 0 ? 12 : 0));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function paintZoneLabels() {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    const z = ZONES[i];
    if (i > 0) {
      ctx.strokeStyle = 'rgba(190,230,255,0.20)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 9]);
      ctx.beginPath();
      ctx.moveTo(0, z.y0);
      ctx.lineTo(W, z.y0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.font = '700 14px system-ui, sans-serif';
    const label = z.name + '  ' + z.d0 + '–' + z.d1 + 'm';
    const tw = ctx.measureText(label).width;
    const ly = z.y0 + (i === 0 ? 42 : 8); /* shallows label clears the hull */
    ctx.fillStyle = 'rgba(6,16,34,0.45)';
    ctx.beginPath();
    ctx.roundRect(14, ly, tw + 18, 24, 7);
    ctx.fill();
    ctx.fillStyle = z.label;
    ctx.fillText(label, 23, ly + 12.5);
  }
}

const CHOP_HEIGHT = { squall: 7, breeze: 4 };

function paintSurfaceChop(G) {
  const id = frontOf(G);
  const chop = CHOP_HEIGHT[id] !== undefined ? CHOP_HEIGHT[id] : 2;
  ctx.strokeStyle = 'rgba(220,245,255,0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = SURF
      + Math.sin(x * 0.03 + G.t * 3.2) * chop * 0.55
      + Math.sin(x * 0.011 - G.t * 1.7) * chop * 0.45;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  fillRect(0, SURF, W, 7, 'rgba(190,235,250,0.20)');
}

function drawWaterColumn(G) {
  paintZoneBands();
  paintSunRays(G);
  paintKelp(G);
  paintReef(G);
  paintAbyss(G);
  paintZoneLabels();
  paintSurfaceChop(G);
}

/* ------------------------------------------------------------------ */
/* Sonar: sweeping cone, ping rings, fading blips                      */
/* ------------------------------------------------------------------ */

function paintSonarCone(G, ox, oy) {
  const base = Math.PI / 2 + Math.sin(G.t * 0.85) * 0.62;
  const range = 470 + G.gear.sonar * 60;
  ctx.fillStyle = radialGradient(ox, oy, 10, range, [
    [0, 'rgba(120,255,210,0.30)'],
    [1, 'rgba(120,255,210,0)'],
  ]);
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.arc(ox, oy, range, base - 0.34, base + 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,255,220,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox + Math.cos(base) * range, oy + Math.sin(base) * range);
  ctx.stroke();
}

function paintPingRings(G, ox, oy) {
  ctx.lineWidth = 2;
  for (const p of G.pings) {
    ctx.strokeStyle = rgba(140, 255, 220, 0.4 * (1 - p.r / 560));
    ctx.beginPath();
    ctx.arc(ox, oy, p.r, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
}

function paintBlip(G, f) {
  const r = 4 + f.sp.len * 0.045;
  const style = f.sp.boss
    ? rgba(255, 84, 60, f.blip)
    : rgba(150, 255, 220, f.blip * 0.9);
  fillDisc(f.x, f.y, r, style);
  ctx.strokeStyle = style;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(f.x, f.y, r + 5 + (1 - f.blip) * 12, 0, TAU);
  ctx.stroke();

  if (f.sp.boss) {
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(255, 120, 90, f.blip);
    ctx.fillText('⚠ HUGE BLIP — OLD EMBERJAW', f.x, f.y - 52);
  } else if (G.gear.sonar >= 1 && f.blip > 0.45) {
    /* upgraded sonar names what it paints */
    ctx.font = '700 12.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const nw = ctx.measureText(f.sp.name).width;
    ctx.fillStyle = rgba(4, 18, 26, f.blip * 0.72);
    ctx.beginPath();
    ctx.roundRect(f.x - nw / 2 - 7, f.y - r - 24, nw + 14, 19, 6);
    ctx.fill();
    ctx.fillStyle = rgba(200, 255, 235, f.blip);
    ctx.fillText(f.sp.name, f.x, f.y - r - 14);
  }
}

function drawSonar(G) {
  const ox = BOAT_X + 6;
  const oy = SURF + 16;
  paintSonarCone(G, ox, oy);
  paintPingRings(G, ox, oy);
  for (const f of G.ambient) {
    if (f.blip > 0.02) paintBlip(G, f);
  }
}

/* ------------------------------------------------------------------ */
/* Boat, lantern, creel, angler, rod                                   */
/* ------------------------------------------------------------------ */

function paintHull() {
  ctx.fillStyle = '#6e3f28';
  ctx.beginPath();
  ctx.moveTo(-118, -6);
  ctx.lineTo(118, -6);
  ctx.lineTo(88, 34);
  ctx.quadraticCurveTo(0, 48, -84, 34);
  ctx.closePath();
  ctx.fill();
  fillRect(-118, -14, 236, 10, '#8a5433');
  ctx.fillStyle = '#54301e';
  for (let i = 0; i < 5; i++) ctx.fillRect(-96 + i * 44, 2, 5, 30);
  ctx.font = 'italic 700 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4e3c2';
  ctx.fillText('Lantern Tide', 0, 20);
}

function paintMastLantern(G) {
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-72, -12);
  ctx.lineTo(-72, -128);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-72, -128);
  ctx.lineTo(-34, -112);
  ctx.stroke();

  const lit = 0.35 + G.dayT * 0.65;
  const glow = radialGradient(-30, -102, 2, 92, [
    [0, rgba(255, 214, 130, 0.75 * lit)],
    [1, 'rgba(255,214,130,0)'],
  ]);
  fillDisc(-30, -102, 92, glow);
  fillRect(-39, -116, 18, 26, '#2c2118');
  fillRect(-35, -111, 10, 16, '#ffd98a');
}

function paintCreel(G) {
  ctx.fillStyle = '#a97c46';
  ctx.beginPath();
  ctx.moveTo(-112, -12);
  ctx.lineTo(-66, -12);
  ctx.lineTo(-74, -40);
  ctx.lineTo(-104, -40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-110 + i * 3, -20 - i * 8);
    ctx.lineTo(-68 - i * 3, -20 - i * 8);
    ctx.stroke();
  }
  if (G.creel.length) {
    const top = G.creel[G.creel.length - 1];
    drawFish(top.sp, -89, -40, 1, G.t, { scale: 0.25, tilt: -0.55 });
  }
}

function paintAngler(G) {
  const lean = G.state === 'fight'
    ? -0.16 - G.hooked.strain * 0.12
    : Math.sin(G.t * 1.1) * 0.03;
  ctx.save();
  ctx.translate(58, -12);
  ctx.rotate(lean);
  ctx.lineCap = 'round';
  /* legs */
  ctx.strokeStyle = '#26304d';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-4, -34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(10, -32);
  ctx.stroke();
  /* coat */
  ctx.strokeStyle = '#c84b3c';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(2, -32);
  ctx.lineTo(6, -66);
  ctx.stroke();
  /* head and sou'wester hat */
  fillDisc(8, -78, 11, '#f0c8a0');
  ctx.fillStyle = '#e8b23c';
  ctx.beginPath();
  ctx.ellipse(8, -86, 19, 6, -0.12, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(8, -88, 11, Math.PI, TAU);
  ctx.fill();
  /* arms reaching for the rod */
  ctx.strokeStyle = '#c84b3c';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(6, -60);
  ctx.lineTo(30, -48);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, -56);
  ctx.lineTo(24, -40);
  ctx.stroke();
  ctx.restore();
}

function rodBend(G) {
  if (G.state === 'fight') return 26 + G.hooked.strain * 66;
  if (G.state === 'bite') return 30;
  return 8;
}

function paintRod(G) {
  const bend = rodBend(G);
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(86, -52);
  ctx.quadraticCurveTo(
    116, -96 - bend * 0.3,
    ROD_TIP.x - BOAT_X, ROD_TIP.y - SURF + bend * 0.55,
  );
  ctx.stroke();
  fillDisc(92, -46, 7, '#c8ccd8'); /* reel */
}

function drawBoat(G) {
  const squall = frontOf(G) === 'squall';
  const bob = Math.sin(G.t * 1.6) * (squall ? 6 : 3);
  const tilt = Math.sin(G.t * 1.3) * (squall ? 0.045 : 0.018);
  ctx.save();
  ctx.translate(BOAT_X, SURF + bob);
  ctx.rotate(tilt);
  paintHull();
  paintMastLantern(G);
  paintCreel(G);
  paintAngler(G);
  paintRod(G);
  ctx.restore();
  /* where the line actually leaves the rod this frame */
  G.rodTipNow = {
    x: ROD_TIP.x,
    y: ROD_TIP.y + bob + (G.state === 'fight' ? rodBend(G) * 0.55 : 4),
  };
}

/* ------------------------------------------------------------------ */
/* Weather overlay                                                     */
/* ------------------------------------------------------------------ */

function drawWeather(G) {
  const id = frontOf(G);
  if (id === 'squall') {
    ctx.strokeStyle = 'rgba(190,220,255,0.5)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 173 + G.t * 620) % (W + 200)) - 100;
      const y = (i * 97 + G.t * 980) % (SURF + 60);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 13, y + 30);
    }
    ctx.stroke();
    if (G.lightning > 0) {
      fillRect(0, 0, W, SURF, rgba(230, 240, 255, G.lightning * 0.5));
    }
  } else if (id === 'breeze') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x = ((i * 251 + G.t * 340) % (W + 260)) - 130;
      const y = 40 + (i * 53) % 110;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 42, y - 7, x + 88, y);
      ctx.stroke();
    }
  }
}

/* ------------------------------------------------------------------ */
/* Frenzy band: gold water, dashed rails, timer pill                   */
/* ------------------------------------------------------------------ */

function drawFrenzy(G, labelOnly) {
  if (G.frenzy < 0) return;
  const z = ZONES[G.frenzy];

  if (labelOnly) {
    /* second pass, above the fish layer, so the timer stays readable */
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = '🐠 FRENZY ' + Math.ceil(G.frenzyT) + 's — bites fast · +50% value';
    const tw = ctx.measureText(label).width;
    const cx = Math.min(W / 2, 980 - tw / 2 - 24);
    ctx.fillStyle = 'rgba(60,36,4,0.88)';
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2 - 16, z.y0 + 10, tw + 32, 32, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(label, cx, z.y0 + 27);
    return;
  }

  const pulse = 0.10 + 0.05 * Math.sin(G.t * 6);
  fillRect(0, z.y0, W, z.y1 - z.y0, rgba(255, 196, 80, pulse));
  ctx.strokeStyle = 'rgba(255,217,138,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -G.t * 60;
  for (const railY of [z.y0 + 2, z.y1 - 2]) {
    ctx.beginPath();
    ctx.moveTo(0, railY);
    ctx.lineTo(W, railY);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let i = 0; i < 26; i++) {
    const x = (i * 173 + G.t * 90) % W;
    const y = z.y0 + ((i * 61 + G.t * 47) % Math.max(20, z.y1 - z.y0 - 16)) + 8;
    fillDisc(x, y, 2.6, rgba(255, 236, 180, 0.35 + 0.3 * Math.sin(G.t * 7 + i)));
  }
}

/* ------------------------------------------------------------------ */
/* Particles                                                           */
/* ------------------------------------------------------------------ */

const PARTICLE_CAP = 420;
const CONFETTI = ['#ffd98a', '#7be495', '#ffb347', '#a8e6ff', '#ff9d7a'];

function spawn(G, p) {
  if (G.particles.length < PARTICLE_CAP) G.particles.push(p);
}

function splash(G, x, y, n, power) {
  for (let i = 0; i < n; i++) {
    const vx = rr(-1, 1) * 130 * power;
    const vy = rr(-260, -60) * power;
    const life = rr(0.4, 0.9);
    const r = rr(2, 5);
    spawn(G, { kind: 'drop', x, y, vx, vy, life, t: 0, r });
  }
  G.ripples.push({ x, y: SURF + 3, r: 6, t: 0 });
}

function bubbles(G, x, y, n) {
  for (let i = 0; i < n; i++) {
    const bx = x + rr(-16, 16);
    const by = y + rr(-8, 8);
    const vx = rr(-9, 9);
    const vy = rr(-66, -30);
    const life = rr(0.7, 1.6);
    const r = rr(2, 5.5);
    spawn(G, { kind: 'bubble', x: bx, y: by, vx, vy, life, t: 0, r });
  }
}

function coinBurst(G, x, y, n) {
  for (let i = 0; i < n; i++) {
    const vx = rr(-150, 150);
    const vy = rr(-330, -140);
    const life = rr(0.7, 1.2);
    const r = rr(5, 8);
    spawn(G, { kind: 'coin', x, y, vx, vy, life, t: 0, r });
  }
}

function confetti(G, x, y, n) {
  for (let i = 0; i < n; i++) {
    const vx = rr(-190, 190);
    const vy = rr(-360, -90);
    const life = rr(0.8, 1.5);
    const r = rr(3.5, 6.5);
    const rot = rr(0, TAU);
    const col = pick(CONFETTI);
    spawn(G, { kind: 'confetti', x, y, vx, vy, life, t: 0, r, rot, col });
  }
}

/* Per-kind forces, applied before the shared position step. */
function applyParticleForces(G, p, dt) {
  switch (p.kind) {
    case 'drop':
    case 'coin':
      p.vy += 760 * dt;
      break;
    case 'confetti':
      p.vy += 520 * dt;
      p.vx *= (1 - dt * 1.6);
      p.rot += dt * 9;
      break;
    case 'bubble':
      p.x += Math.sin((G.t + p.t) * 9) * 22 * dt;
      if (p.y < SURF + 8) p.t = p.life; /* pops at the surface */
      break;
  }
}

function updateParticles(G, dt) {
  for (const p of G.particles) {
    p.t += dt;
    applyParticleForces(G, p, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  G.particles = G.particles.filter((p) => p.t < p.life);
  for (const r of G.ripples) {
    r.t += dt;
    r.r += 95 * dt;
  }
  G.ripples = G.ripples.filter((r) => r.t < 1.1);
}

function paintParticle(G, p) {
  const a = 1 - p.t / p.life;
  switch (p.kind) {
    case 'drop':
      fillDisc(p.x, p.y, p.r, rgba(215, 244, 255, a));
      break;
    case 'bubble':
      ctx.strokeStyle = rgba(210, 240, 255, a * 0.8);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.stroke();
      break;
    case 'coin': {
      /* spin faked by squeezing the ellipse horizontally */
      ctx.fillStyle = rgba(255, 205, 84, a);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * Math.abs(Math.cos(G.t * 9 + p.x)), p.r, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(190, 130, 30, a);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'confetti':
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.col;
      ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
      ctx.restore();
      ctx.globalAlpha = 1;
      break;
  }
}

function drawParticles(G) {
  ctx.lineWidth = 2.5;
  for (const r of G.ripples) {
    ctx.strokeStyle = rgba(220, 248, 255, 0.55 * (1 - r.t / 1.1));
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.22, 0, 0, TAU);
    ctx.stroke();
  }
  for (const p of G.particles) paintParticle(G, p);
}
