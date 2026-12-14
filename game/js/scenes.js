'use strict';
/* ============================================================
   scenes.js — staged ?shot= scenes. The screenshots are real
   renders of this game's own code in a browser, posed at the
   moments that prove the game: the legend on the line under a
   frenzy with the contract board live, a surge in the kelp,
   the new-species catch card, the ledger stall.
   Gameplay freezes; water, rain and sonar keep breathing.
   ============================================================ */
function stageBoard() {
  /* a mid-day market board + album, as a real session would leave them */
  G.contracts = [
    { kind: 'species', sp: 'Kelp Pike', need: 2, got: 1, text: '2× Kelp Pike', sub: 'kelp forest', reward: 128 },
    { kind: 'tier', tier: 'Rare', need: 2, got: 1, text: '2× Rare or better', sub: 'any zone, any bait', reward: 180 },
    { kind: 'weight', kg: 7, need: 1, got: 0, text: 'one fish over 7 kg', sub: 'deep water, brave line', reward: 238 },
  ];
  G.contractsDone = 3;
  G.album = { 'Cinder Minnow': 0.5, 'Sunspangle Dace': 0.9, 'Brine Perch': 1.4, 'Copper Bream': 2.6,
    'Kelp Pike': 4.4, 'Dusk Mackerel': 3.1, 'Ember Grouper': 6.8, 'Gloam Angler': 3.9, 'Widow Lantern': 5.1 };
}
function sceneCatch(name, kg, value, comboBonus) {
  const sp = SPECIES.find(s => s.name === name);
  return { sp, kg, value, comboBonus: comboBonus || 0 };
}
function stageCommon(dayT, front) {
  G.frozen = true;
  G.dayT = dayT; G.front = front;
  G.gear = { rod: 2, line: 1, sonar: 2, lantern: 1 };
  G.bait = 2; G.baitCount = [Infinity, 3, 2];
  G.ambient.forEach((f, i) => { f.blip = i % 3 === 0 ? 0.95 : 0.35; });
  /* compose the ambient fish so no two overlap the action */
  const spots = {
    0: [[560, 224, 1], [858, 206, -1], [700, 238, -1]],
    1: [[428, 308, 1], [1128, 344, -1]],
    2: [[318, 448, 1], [1152, 492, -1]],
    3: [[300, 606, 1], [1090, 636, -1]],
  };
  const seen = [0, 0, 0, 0];
  for (const f of G.ambient) {
    const s = spots[f.sp.zone][seen[f.sp.zone]++ % spots[f.sp.zone].length];
    f.x = s[0]; f.y = s[1]; f.dir = s[2]; f.speed = 6; /* drift, don't wander off-frame */
  }
  G.pings = [{ r: 240 }, { r: 430 }];
}
function stageCover() {
  /* the whole game in one frame: squall, sonar, four zones,
     Old Emberjaw on a straining line, ledger priced at right */
  stageCommon(0.52, 2);
  stageBoard();
  G.frenzy = 2; G.frenzyT = 14;
  G.state = 'fight'; G.caught = 9; G.totalKg = 31.2; G.coins = 128; G.combo = 4;
  G.log = [
    sceneCatch('Kelp Pike', 4.4, 71), sceneCatch('Ember Grouper', 6.8, 118),
    sceneCatch('Gloam Angler', 3.9, 158), sceneCatch('Widow Lantern', 5.1, 224),
  ];
  G.creel = G.log.slice();
  /* the hooked legend IS the huge blip — no second Emberjaw cruising by */
  G.ambient = G.ambient.filter(f => !f.sp.boss);
  G.hooked = {
    sp: BOSS, kg: 34.6, x: 838, y: 452, dir: -1, stamina: 0.58, strain: 0.66,
    surging: false, surgeT: 0, nextSurge: 2, dist: 560, phase: 1.2, enraged: 1, perfect: true,
  };
  G.lure.x = G.hooked.x - BOSS.len * 0.5; G.lure.y = G.hooked.y + 8;
  G.banners = [{ text: 'PERFECT HOOK! COMBO ×4', color: '#ffb347', big: true, t: 0.35, life: 999 }];
  G.lightning = 0.32;
  splash(G, 838, SURF, 26, 1.5); bubbles(G, 700, 470, 22); bubbles(G, 838, 452, 12);
  for (let i = 0; i < 26; i++) updateParticles(G, 0.03);
}
function stageFight() {
  /* a kelp pike surging: strain in the red, the read that saves you */
  stageCommon(0.34, 1);
  stageBoard();
  G.state = 'fight'; G.caught = 5; G.totalKg = 14.8; G.coins = 86; G.combo = 3;
  G.log = [
    sceneCatch('Brine Perch', 1.4, 19), sceneCatch('Copper Bream', 2.6, 37),
    sceneCatch('Dusk Mackerel', 3.1, 58),
  ];
  G.creel = G.log.slice();
  const pike = SPECIES.find(s => s.name === 'Kelp Pike');
  G.hooked = {
    sp: pike, kg: 5.2, x: 806, y: 322, dir: 1, stamina: 0.44, strain: 0.84,
    surging: true, surgeT: 0.8, nextSurge: 2, dist: 520, phase: 0.4, enraged: 0, perfect: true,
  };
  G.lure.x = G.hooked.x - pike.len * 0.5; G.lure.y = G.hooked.y;
  splash(G, 806, SURF, 18, 1.2); bubbles(G, 806, 322, 18);
  for (let i = 0; i < 20; i++) updateParticles(G, 0.03);
}
function stageCatch() {
  /* the golden hour, landed: card, combo bonus, ledger updated */
  stageCommon(0.72, 0);
  stageBoard();
  G.album['The Gilded Hour'] = 7.2; G.albumNew = true;
  G.state = 'landed'; G.stateT = 0.55;
  G.caught = 11; G.totalKg = 38.6; G.coins = 214; G.combo = 5;
  G.log = [
    sceneCatch('Ember Grouper', 7.4, 126), sceneCatch('Abyssal Oarfish', 11.8, 318),
    sceneCatch('Widow Lantern', 6.2, 262), sceneCatch('The Gilded Hour', 7.2, 604, 92),
  ];
  G.log[3].frenzyBonus = 210;
  G.creel = G.log.slice();
  G.lastCatch = G.log[G.log.length - 1];
  G.banners = [{ text: '🔔 CONTRACT FILLED  +180c', color: '#7be495', big: true, t: 0.3, life: 999 }];
  G.floaters = [{ x: BOAT_X + 150, y: SURF - 64, text: '+604c', color: '#ffd98a', big: true, t: 0.4, life: 999 }];
  coinBurst(G, BOAT_X + 150, SURF - 70, 30); splash(G, BOAT_X + 150, SURF, 30, 1.6);
  confetti(G, BOAT_X + 150, SURF - 90, 36);
  for (let i = 0; i < 16; i++) updateParticles(G, 0.03);
}
function stageLedger() {
  /* the stall: every fish priced, gear that changes the cast */
  stageCommon(0.55, 1);
  stageBoard();
  G.state = 'ready'; G.panel = 'stall';
  G.caught = 12; G.totalKg = 44.3; G.coins = 96; G.combo = 2;
  G.creel = [
    sceneCatch('Sunspangle Dace', 0.9, 15), sceneCatch('Kelp Pike', 4.9, 82),
    sceneCatch('Paper Lanternfish', 1.6, 84), sceneCatch('Ember Grouper', 8.1, 141),
    sceneCatch('Gloam Angler', 4.7, 176), sceneCatch('Abyssal Oarfish', 13.5, 356),
  ];
  G.log = G.creel.slice();
}
if (SHOT) {
  /* pin the canvas to exact pixels so screenshot renders fill the frame */
  cv.style.width = '1280px'; cv.style.height = '720px';
  document.getElementById('wrap').style.height = '720px';
  if (SHOT === 'cover') stageCover();
  else if (SHOT === 'fight') stageFight();
  else if (SHOT === 'catch') stageCatch();
  else if (SHOT === 'ledger' || SHOT === 'log') stageLedger();
  else if (SHOT === 'start') { stageCommon(0.3, 1); G.state = 'title'; G.caught = 0; }
  else if (SHOT === 'play') stageFight();
  draw();
}
