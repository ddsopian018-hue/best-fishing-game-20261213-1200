'use strict';
/* ============================================================
   LANTERN TIDE: SONAR DEPTHS — species.js
   The water is a column, not a surface. Four depth zones stack
   from the sunlit shallows to the lantern abyss, and every fish
   lives in exactly one of them: where you park your lure decides
   what can bite. Deeper means heavier, rarer, harder-fighting —
   and the squall front drags abyss fish up into reach.
   ============================================================ */
const W = 1280, H = 720, SURF = 168;          // canvas + waterline
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const qs = new URLSearchParams(location.search);
const SHOT = qs.get('shot') || '';
let seed = (parseInt(qs.get('seed') || '7', 10) || 7) >>> 0;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function ri(a, b) { return Math.floor(rr(a, b + 1)); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
function mixc(c1, c2, t) { return [lerp(c1[0], c2[0], t) | 0, lerp(c1[1], c2[1], t) | 0, lerp(c1[2], c2[2], t) | 0]; }
const css = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')';
const TAU = Math.PI * 2;

/* ---------- the four depth zones ---------- */
/* y0/y1 are canvas rows; d0/d1 the metres the depth meter reports. */
const ZONES = [
  { name: 'SUNLIT SHALLOWS', d0: 0,  d1: 8,  y0: SURF,     y1: 252, top: [46, 148, 168], bot: [30, 112, 140], label: '#bfeef2' },
  { name: 'KELP FOREST',     d0: 8,  d1: 20, y0: 252,      y1: 384, top: [24, 104, 110], bot: [16, 76, 92],   label: '#9fe8c8' },
  { name: 'TWILIGHT REEF',   d0: 20, d1: 40, y0: 384,      y1: 532, top: [18, 64, 104],  bot: [12, 42, 82],   label: '#a8c8f0' },
  { name: 'LANTERN ABYSS',   d0: 40, d1: 70, y0: 532,      y1: H,   top: [10, 30, 66],   bot: [5, 12, 38],    label: '#ffd98a' },
];
function zoneAtY(y) { for (let i = 0; i < 4; i++) if (y < ZONES[i].y1) return i; return 3; }
function depthAtY(y) {
  const z = ZONES[zoneAtY(y)];
  return z.d0 + (z.d1 - z.d0) * clamp((y - z.y0) / (z.y1 - z.y0), 0, 1);
}
function yAtDepth(d) {
  for (const z of ZONES) if (d <= z.d1) return z.y0 + (z.y1 - z.y0) * (d - z.d0) / (z.d1 - z.d0);
  return H - 8;
}

/* ---------- fourteen fish, one home zone each ---------- */
/* w: bite weight in its zone. bait: preferred bait tier 0 crumb, 1 chum, 2 ember.
   weather: front that makes it hungry ('calm' | 'breeze' | 'squall' | 'any').
   fight: how hard it pulls. len: drawn length in px — big enough to read. */
const SPECIES = [
  /* Sunlit Shallows — fast, small, honest money */
  { name: 'Cinder Minnow',    zone: 0, tier: 'Common',    w: 34, kg: [0.1, 0.6],  val: 7,   fight: 0.30, len: 96,  bait: 0, weather: 'any',    body: [222, 128, 74],  belly: [250, 212, 168], fin: [168, 74, 44],   stripe: [128, 54, 36],  shape: 'slim' },
  { name: 'Sunspangle Dace',  zone: 0, tier: 'Common',    w: 26, kg: [0.3, 1.1],  val: 11,  fight: 0.42, len: 112, bait: 0, weather: 'calm',   body: [238, 196, 92],  belly: [255, 240, 196], fin: [204, 140, 52],  stripe: [176, 104, 40], shape: 'deep', spots: true },
  { name: 'Brine Perch',      zone: 0, tier: 'Common',    w: 22, kg: [0.5, 1.8],  val: 14,  fight: 0.52, len: 124, bait: 1, weather: 'breeze', body: [92, 162, 148],  belly: [210, 238, 220], fin: [48, 110, 104],  stripe: [32, 82, 80],   shape: 'deep' },
  /* Kelp Forest — ambush country */
  { name: 'Copper Bream',     zone: 1, tier: 'Uncommon',  w: 26, kg: [1.0, 3.2],  val: 24,  fight: 0.72, len: 140, bait: 1, weather: 'any',    body: [204, 130, 66],  belly: [250, 218, 172], fin: [146, 82, 40],   stripe: [116, 60, 30],  shape: 'deep' },
  { name: 'Velvet Ribbonfish',zone: 1, tier: 'Uncommon',  w: 18, kg: [0.8, 2.6],  val: 34,  fight: 0.66, len: 196, bait: 1, weather: 'calm',   body: [128, 92, 178],  belly: [206, 188, 238], fin: [84, 56, 132],   stripe: [64, 40, 104],  shape: 'eel' },
  { name: 'Kelp Pike',        zone: 1, tier: 'Rare',      w: 14, kg: [2.2, 6.0],  val: 52,  fight: 1.05, len: 208, bait: 2, weather: 'breeze', body: [74, 140, 84],   belly: [206, 232, 178], fin: [42, 96, 54],    stripe: [30, 70, 40],   shape: 'pike', spots: true },
  /* Twilight Reef — the money water */
  { name: 'Dusk Mackerel',    zone: 2, tier: 'Uncommon',  w: 24, kg: [1.4, 4.2],  val: 44,  fight: 0.88, len: 168, bait: 1, weather: 'breeze', body: [84, 118, 186],  belly: [220, 232, 250], fin: [48, 74, 130],   stripe: [30, 48, 96],   shape: 'slim' },
  { name: 'Paper Lanternfish',zone: 2, tier: 'Rare',      w: 15, kg: [0.6, 1.9],  val: 68,  fight: 0.60, len: 128, bait: 2, weather: 'calm',   body: [250, 202, 112], belly: [255, 244, 206], fin: [238, 146, 72],  stripe: [206, 108, 52], shape: 'round', glow: true },
  { name: 'Ember Grouper',    zone: 2, tier: 'Rare',      w: 12, kg: [3.5, 9.5],  val: 96,  fight: 1.25, len: 196, bait: 2, weather: 'squall', body: [188, 84, 62],   belly: [246, 196, 158], fin: [128, 50, 38],   stripe: [96, 36, 28],   shape: 'deep', spots: true },
  /* Lantern Abyss — where the lanterns are the only sun */
  { name: 'Gloam Angler',     zone: 3, tier: 'Rare',      w: 16, kg: [1.8, 5.4],  val: 130, fight: 1.10, len: 168, bait: 2, weather: 'any',    body: [52, 62, 110],   belly: [140, 156, 204], fin: [32, 40, 78],    stripe: [22, 28, 58],   shape: 'round', lure: true },
  { name: 'Widow Lantern',    zone: 3, tier: 'Epic',      w: 9,  kg: [2.6, 7.8],  val: 190, fight: 1.35, len: 188, bait: 2, weather: 'squall', body: [96, 52, 128],   belly: [196, 164, 226], fin: [62, 32, 88],    stripe: [44, 22, 64],   shape: 'deep', glow: true },
  { name: 'Abyssal Oarfish',  zone: 3, tier: 'Epic',      w: 7,  kg: [6.0, 16.0], val: 260, fight: 1.50, len: 300, bait: 2, weather: 'squall', body: [178, 196, 224], belly: [238, 246, 255], fin: [214, 96, 84],   stripe: [120, 140, 178], shape: 'eel' },
  { name: 'The Gilded Hour',  zone: 3, tier: 'Legendary', w: 3,  kg: [4.0, 9.0],  val: 420, fight: 1.45, len: 216, bait: 2, weather: 'calm',   body: [246, 196, 64],  belly: [255, 242, 190], fin: [222, 148, 40],  stripe: [190, 116, 28], shape: 'slim', glow: true },
  /* The legend the sonar only shows in a squall */
  { name: 'OLD EMBERJAW',     zone: 3, tier: 'LEGEND',    w: 0,  kg: [28, 42],    val: 900, fight: 2.10, len: 372, bait: 2, weather: 'squall', body: [120, 54, 48],   belly: [232, 168, 128], fin: [76, 32, 30],    stripe: [52, 20, 20],   shape: 'pike', boss: true, glow: true },
];
const BOSS = SPECIES[SPECIES.length - 1];
function speciesInZone(z) { return SPECIES.filter(s => s.zone === z && !s.boss); }

/* ---------- weather fronts: the sky rewrites the menu ---------- */
const FRONTS = [
  { id: 'calm',   name: 'CALM',   icon: '☀', bite: 1.0,  note: 'Lanternfish and the Gilded Hour rise' },
  { id: 'breeze', name: 'BREEZE', icon: '≋', bite: 1.25, note: 'Pike and mackerel hunt the chop' },
  { id: 'squall', name: 'SQUALL', icon: '⛈', bite: 1.55, note: 'Abyss fish rise — and something huge' },
];

/* ---------- bait: yesterday's minnow is today's ember ---------- */
const BAITS = [
  { name: 'Crumb',      note: 'shallows staple' },
  { name: 'Chum',       note: 'crafted from a small catch (B)' },
  { name: 'Ember Bait', note: 'crafted from a rare catch (B)' },
];

/* ---------- the ledger stall sells four kinds of edge ---------- */
const GEAR = [
  { id: 'rod',     name: 'Reel & Rod',   base: 60,  note: '+reel power, faster landings' },
  { id: 'line',    name: 'Braided Line', base: 55,  note: '+strain cap, survives surges' },
  { id: 'sonar',   name: 'Sonar Array',  base: 70,  note: 'blips name their species' },
  { id: 'lantern', name: 'Abyss Lantern',base: 80,  note: 'abyss fish bite far sooner' },
];
function gearPrice(g, lvl) { return Math.round(g.base * Math.pow(1.9, lvl)); }
