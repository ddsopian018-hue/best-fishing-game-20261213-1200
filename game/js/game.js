'use strict';
/*
 * game.js — the Lantern Tide state machine.
 *
 * One loop drives everything: hold to charge a cast, loose the
 * lure into a depth zone, jiggle it alive, read the bite flash,
 * then fight the fish — reel while it rests, give line while it
 * surges, and never let strain reach red. Around that loop the
 * market bell keeps three contracts on the board, feeding
 * frenzies boil one zone at a time, weather fronts rewrite the
 * odds, and the album remembers every species ever landed.
 *
 * States: title -> ready -> charge -> cast -> wait -> approach
 *         -> bite -> fight -> landed -> ready ... -> over
 */

let G = null;

/* The weather front currently rewriting the odds. One accessor so
   call sites read as intent ("is it squalling?") instead of index
   arithmetic into FRONTS. */
function currentFront() {
  return FRONTS[G.front];
}

/* ---------- fresh day ---------- */

function newGame() {
  const fresh = {};
  /* clock and weather */
  fresh.t = 0;
  fresh.dayT = 0.12;
  fresh.dayLen = 240;
  fresh.front = 0;
  fresh.frontT = 40;
  fresh.lightning = 0;
  fresh.thunderIn = 6;
  /* machine state */
  fresh.state = 'title';
  fresh.stateT = 0;
  fresh.paused = false;
  fresh.help = false;
  fresh.panel = null;
  fresh.frozen = false;
  /* lure and bite */
  fresh.lure = { x: ROD_TIP.x, y: ROD_TIP.y, vx: 0, vy: 0, tx: 760, jig: 0 };
  fresh.castT = 0;
  fresh.attract = 0;
  fresh.biteIn = 6;
  fresh.biteFish = null;
  fresh.biteT = 0;
  fresh.biteWindow = 0.95;
  fresh.hooked = null;
  fresh.lastCatch = null;
  /* living water */
  fresh.ambient = [];
  fresh.pings = [];
  fresh.pingT = 1.2;
  fresh.particles = [];
  fresh.ripples = [];
  fresh.banners = [];
  fresh.floaters = [];
  fresh.bossSeen = false;
  /* the day's ledger */
  fresh.creel = [];
  fresh.log = [];
  fresh.coins = 40;
  fresh.caught = 0;
  fresh.totalKg = 0;
  fresh.combo = 0;
  fresh.goalKg = 40;
  fresh.gear = { rod: 0, line: 0, sonar: 0, lantern: 0 };
  fresh.bait = 0;
  fresh.baitCount = [Infinity, 2, 0];
  /* market bell, frenzy, album, charge cast */
  fresh.contracts = [];
  fresh.contractsDone = 0;
  fresh.album = {};
  fresh.albumNew = false;
  fresh.frenzy = -1;
  fresh.frenzyT = 0;
  fresh.frenzyIn = 26;
  fresh.charge = 0;
  fresh.chargeDir = 1;
  fresh.castPower = 0.5;
  fresh.splashdown = false;
  fresh.slowmo = 0;
  fresh.casts = 0;
  /* input and chatter */
  fresh.msg = '';
  fresh.msgT = 0;
  fresh.shake = 0;
  fresh.keys = {};
  fresh.mouse = { x: 760, y: 300, down: false };
  fresh.ui = {};
  fresh.rodTipNow = { x: ROD_TIP.x, y: ROD_TIP.y };
  return fresh;
}

function startDay() {
  G = newGame();
  spawnAmbient();
  G.contracts = [makeContract(0), makeContract(1), makeContract(2)];
  G.state = 'ready';
}

/* ---------- announcements ---------- */

function banner(text, color, big) {
  G.banners.push({
    text: text,
    color: color || '#ffd98a',
    big: !!big,
    t: 0,
    life: big ? 3.2 : 2.4,
  });
  if (G.banners.length > 3) G.banners.shift();
}

function say(text) {
  G.msg = text;
  G.msgT = 3.4;
}

function floater(x, y, text, color, big) {
  G.floaters.push({
    x: x, y: y, text: text,
    color: color || '#ffd98a',
    big: !!big, t: 0, life: 1.9,
  });
  if (G.floaters.length > 8) G.floaters.shift();
}

/* ---------- market contracts ---------- */

const TIER_RANK = {
  Common: 0, Uncommon: 1, Rare: 2, Epic: 3, Legendary: 4, LEGEND: 5,
};

/* The first order of the day is always a gentle species contract so
 * the opening minutes pay; every later slot rolls the full table. */
function makeContract(slot) {
  const opening = slot === 0 && G.contractsDone === 0;
  const roll = opening ? 0.1 : rnd();

  if (roll < 0.34) {
    const pool = SPECIES.filter(s => !s.boss && s.zone <= 2);
    const sp = opening ? SPECIES[0] : pick(pool);
    const need = 2;
    return {
      kind: 'species', sp: sp.name, need: need, got: 0,
      text: need + '× ' + sp.name,
      sub: ZONES[sp.zone].name.toLowerCase(),
      reward: Math.round(sp.val * need * 1.9) + 20,
    };
  }
  if (roll < 0.58) {
    const zone = ri(1, 3);
    return {
      kind: 'zone', zone: zone, need: 3, got: 0,
      text: '3 fish from the ' + ZONES[zone].name.split(' ')[1].toLowerCase() + ' water',
      sub: ZONES[zone].name.toLowerCase(),
      reward: [0, 90, 170, 320][zone],
    };
  }
  if (roll < 0.78) {
    const tier = pick(['Rare', 'Rare', 'Epic']);
    const need = tier === 'Epic' ? 1 : 2;
    return {
      kind: 'tier', tier: tier, need: need, got: 0,
      text: need + '× ' + tier + ' or better',
      sub: 'any zone, any bait',
      reward: tier === 'Epic' ? 260 : 180,
    };
  }
  if (roll < 0.9) {
    const kg = pick([5, 7, 9]);
    return {
      kind: 'weight', kg: kg, need: 1, got: 0,
      text: 'one fish over ' + kg + ' kg',
      sub: 'deep water, brave line',
      reward: kg * 34,
    };
  }
  return {
    kind: 'combo', need: 1, got: 0,
    text: 'land a fish on combo ×3',
    sub: 'perfect hooks, back to back',
    reward: 220,
  };
}

function contractHit(order, entry) {
  switch (order.kind) {
    case 'species': return entry.sp.name === order.sp;
    case 'zone': return entry.sp.zone === order.zone;
    case 'tier': return TIER_RANK[entry.sp.tier] >= TIER_RANK[order.tier];
    case 'weight': return entry.kg >= order.kg;
    case 'combo': return G.combo >= 3;
    default: return false;
  }
}

/* A landed fish is offered to every open order; a filled order
 * pays on the spot and is replaced before the banner fades. */
function checkContracts(entry) {
  G.contracts.forEach((order, i) => {
    if (!contractHit(order, entry)) return;
    order.got++;
    if (order.got < order.need) {
      say('Contract: ' + order.text + ' — ' + order.got + '/' + order.need + ' done.');
      return;
    }
    G.coins += order.reward;
    G.contractsDone++;
    banner('🔔 CONTRACT FILLED  +' + order.reward + 'c', '#7be495', true);
    floater(W - 130, 300, '+' + order.reward + 'c', '#7be495', true);
    coinBurst(G, W - 130, 320, 30);
    confetti(G, W - 130, 300, 26);
    sfx.bell();
    G.contracts[i] = makeContract(1);
  });
}

/* ---------- ambient water ---------- */

/* Stock each zone with cruising silhouettes. Species are shuffled
 * per zone so the same cast of extras does not repeat every day. */
function spawnAmbient() {
  G.ambient = [];
  const perZone = [3, 2, 2, 2];
  for (let z = 0; z < 4; z++) {
    const pool = speciesInZone(z).slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    for (let i = 0; i < perZone[z]; i++) {
      const sp = pool[i % pool.length];
      G.ambient.push({
        sp: sp,
        x: rr(180, 1180),
        y: rr(ZONES[z].y0 + 34, ZONES[z].y1 - 30),
        dir: rnd() < 0.5 ? -1 : 1,
        speed: rr(14, 34) * (sp.len > 200 ? 0.55 : 1),
        phase: rr(0, TAU),
        blip: 0,
      });
    }
  }
}

/* Old Emberjaw only cruises the abyss while a squall is blowing —
 * and never vanishes mid-fight. */
function syncBoss() {
  const present = G.ambient.some(f => f.sp.boss);
  const squall = currentFront().id === 'squall';
  if (squall && !present) {
    G.ambient.push({
      sp: BOSS, x: 1020, y: 612, dir: -1, speed: 17, phase: 0, blip: 0,
    });
    if (!G.bossSeen) {
      G.bossSeen = true;
      banner('⚠ SONAR: SOMETHING HUGE IN THE ABYSS', '#ff8a66', true);
      sfx.boss();
    }
  } else if (!squall && present && !(G.hooked && G.hooked.sp.boss)) {
    G.ambient = G.ambient.filter(f => !f.sp.boss);
  }
}

/* ---------- what bites, and how soon ---------- */

function rollKg(sp) { return rr(sp.kg[0], sp.kg[1]); }

function fishValue(sp, kg) {
  const span = Math.max(0.01, sp.kg[1] - sp.kg[0]);
  const frac = (kg - sp.kg[0]) / span;
  return Math.round(sp.val * (0.75 + frac * 0.7));
}

function pickBitingSpecies() {
  const zone = zoneAtY(G.lure.y);
  const front = FRONTS[G.front].id;
  /* In a squall, with the right bait, the abyss comes up to meet you. */
  if (front === 'squall' && zone === 3 && G.bait === 2 && rnd() < 0.30) {
    return BOSS;
  }
  let pool = speciesInZone(zone);
  if (front === 'squall' && zone < 3 && rnd() < 0.28) {
    pool = pool.concat(speciesInZone(zone + 1));
  }
  let total = 0;
  const weighted = pool.map(sp => {
    let w = sp.w;
    if (sp.bait === G.bait) w *= 2.6;
    else if (sp.bait > G.bait) w *= 0.35;
    if (sp.weather === front) w *= 2.2;
    else if (sp.weather !== 'any') w *= 0.55;
    if (sp.zone === 3) w *= 0.55 + G.gear.lantern * 0.35;
    total += w;
    return [sp, w];
  });
  let roll = rnd() * total;
  for (const pair of weighted) {
    roll -= pair[1];
    if (roll <= 0) return pair[0];
  }
  return pool[0];
}

function biteInterval() {
  const zone = zoneAtY(G.lure.y);
  let base = [5.5, 7, 8.5, 10.5][zone];
  base /= FRONTS[G.front].bite;
  base /= 1 + G.attract * 0.9;
  if (zone === 3) base /= 1 + G.gear.lantern * 0.45;
  if (G.frenzy === zone) base /= 2.6;       /* frenzy = dinner bell */
  if (G.splashdown) base *= 0.45;           /* golden landing wakes them */
  if (G.castPower > 0.95) base *= 1.6;      /* overcharge scares them */
  if (G.casts <= 1) base = Math.min(base, 2.4); /* first cast hooks fast */
  return base * rr(0.65, 1.35);
}

/* ---------- casting, hooking, landing, losing ---------- */

function castReach() { return Math.min(1180, 980 + G.gear.rod * 44); }
function aimX() { return clamp(G.mouse.x, 470, castReach()); }
/* Charge bends the landing spot around the aim point: weak falls
 * short of the ring, full power overshoots it. */
function landingX(power) {
  return clamp(aimX() + (power - 0.5) * 340, 470, castReach());
}
function inGoldBand(power) { return power >= 0.62 && power <= 0.82; }

function startCast(power) {
  G.castPower = power === undefined ? 0.5 : power;
  G.splashdown = inGoldBand(G.castPower);
  G.lure.tx = landingX(G.castPower);
  G.state = 'cast';
  G.stateT = 0;
  G.castT = 0;
  G.casts++;
  G.lure.x = G.rodTipNow.x;
  G.lure.y = G.rodTipNow.y;
  sfx.cast();
  if (G.casts === 1) {
    banner('🎣 FIRST CAST — something is already circling…', '#bfeef2');
  }
}

function hookFish(perfect) {
  const sp = G.biteFish.sp;
  G.hooked = {
    sp: sp,
    kg: rollKg(sp),
    x: G.lure.x,
    y: G.lure.y,
    dir: G.biteFish.dir,
    stamina: 1,
    strain: 0.15,
    surging: false,
    surgeT: 0,
    nextSurge: rr(1.6, 3.2) / sp.fight,
    dist: Math.hypot(G.lure.x - BOAT_X, G.lure.y - SURF),
    phase: rr(0, TAU),
    enraged: 0,
    perfect: perfect,
    frenzyZone: G.frenzy === zoneAtY(G.lure.y),
  };
  G.state = 'fight';
  G.stateT = 0;
  if (perfect) {
    G.combo++;
    G.slowmo = 0.38; /* hit-stop: feel the hook set */
    banner(G.combo >= 2 ? 'PERFECT HOOK! COMBO ×' + G.combo : 'PERFECT HOOK!',
      '#ffb347', G.combo >= 3);
    confetti(G, G.lure.x, G.lure.y - 30, 14);
    sfx.perfect();
  } else {
    banner('HOOKED — ' + sp.name + '!', '#bfeef2');
    sfx.hook();
  }
  if (sp.boss) {
    banner('⚠ OLD EMBERJAW IS ON THE LINE ⚠', '#ff8a66', true);
    sfx.boss();
    G.shake = 9;
  }
  splash(G, G.lure.x, SURF, 16, 1);
  bubbles(G, G.lure.x, G.lure.y, 14);
}

function landFish() {
  const h = G.hooked;
  const base = fishValue(h.sp, h.kg);
  const comboBonus = G.combo >= 2 ? Math.round(base * 0.18 * (G.combo - 1)) : 0;
  const frenzyBonus = h.frenzyZone ? Math.round(base * 0.5) : 0;
  const entry = {
    sp: h.sp, kg: h.kg,
    value: base + comboBonus + frenzyBonus,
    comboBonus: comboBonus, frenzyBonus: frenzyBonus,
  };
  G.creel.push(entry);
  G.log.push(entry);
  G.lastCatch = entry;
  G.caught++;
  G.totalKg += h.kg;

  /* The album: a first-of-species is a small ceremony, and it pays. */
  G.albumNew = !G.album[h.sp.name];
  if (!G.album[h.sp.name] || h.kg > G.album[h.sp.name]) {
    G.album[h.sp.name] = h.kg;
  }
  if (G.albumNew) {
    G.coins += 25;
    banner('✦ NEW SPECIES — ' + h.sp.name + '  (' +
      Object.keys(G.album).length + '/14 in the album, +25c)', '#ffd98a');
  }

  if (h.sp.boss) G.ambient = G.ambient.filter(f => !f.sp.boss);
  G.state = 'landed';
  G.stateT = 0;
  G.hooked = null;

  splash(G, BOAT_X + 130, SURF, 42, 1.7);
  coinBurst(G, BOAT_X + 130, SURF - 60, h.sp.boss ? 46 : 20);
  if (TIER_RANK[h.sp.tier] >= 2 || G.albumNew) {
    confetti(G, BOAT_X + 130, SURF - 90, h.sp.boss ? 60 : 30);
  }
  floater(BOAT_X + 130, SURF - 64,
    '+' + entry.value + 'c' + (frenzyBonus ? '  (frenzy +' + frenzyBonus + ')' : ''),
    frenzyBonus ? '#ffb347' : '#ffd98a', entry.value >= 150);
  G.shake = h.sp.boss ? 12 : 5;
  sfx.land();
  if (G.totalKg >= G.goalKg && G.totalKg - h.kg < G.goalKg) {
    banner('🎯 ' + G.goalKg + ' kg GOAL BEATEN!', '#7be495', true);
  }
  checkContracts(entry);
}

function loseFish(why) {
  const h = G.hooked;
  if (why === 'snap') {
    banner('💥 LINE SNAPPED — ' + h.sp.name + ' gone!', '#ff8a66', true);
    sfx.snap();
  } else {
    banner(h.sp.name + ' shook the hook…', '#b8cfe6', false);
    sfx.splash(false);
  }
  G.combo = 0;
  G.hooked = null;
  G.state = 'ready';
  G.stateT = 0;
  splash(G, h.x, SURF, 20, 1.2);
}

/* Chop the cheapest fish in the creel into the next bait tier up. */
function craftBait() {
  if (!G.creel.length) {
    say('Creel is empty — catch something small to chop into bait.');
    sfx.deny();
    return;
  }
  let cheapest = 0;
  G.creel.forEach((c, i) => {
    if (c.value < G.creel[cheapest].value) cheapest = i;
  });
  const c = G.creel.splice(cheapest, 1)[0];
  const rich = c.sp.tier === 'Rare' || c.sp.tier === 'Epic' ||
    c.sp.tier === 'Legendary';
  const tier = rich ? 2 : 1;
  G.baitCount[tier]++;
  G.bait = tier;
  say('Chopped ' + c.sp.name + ' into ' + BAITS[tier].name +
    ' (×' + G.baitCount[tier] + ').');
  sfx.craft();
}

/* ---------- the one button ---------- */

function pressAction() {
  audioInit();
  if (G.help) { G.help = false; return; }
  if (G.panel) return;
  switch (G.state) {
    case 'title':
      G.state = 'ready';
      banner('🔔 THE MARKET BELL — three contracts on the board (right)', '#ffd98a');
      say('Hold SPACE to charge the cast, release in the gold for a SPLASHDOWN.');
      break;
    case 'over':
      startDay();
      break;
    case 'ready': /* hold to charge, release to loose */
      G.state = 'charge';
      G.stateT = 0;
      G.charge = 0.35;
      G.chargeDir = 1;
      break;
    case 'landed':
      G.state = 'ready';
      G.stateT = 0;
      break;
    case 'bite': {
      const frac = G.biteT / G.biteWindow; /* ring closes 0 -> 1 */
      hookFish(frac > 0.42 && frac < 0.72); /* dead-centre green band */
      break;
    }
    default:
      break;
  }
}

function releaseCast() {
  if (G.state === 'charge') startCast(G.charge);
}

/* ---------- update: clocks that always run ---------- */

function ageAnnouncements(dt) {
  if (G.msgT > 0) G.msgT -= dt;
  for (const b of G.banners) b.t += dt;
  G.banners = G.banners.filter(b => b.t < b.life);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  if (G.lightning > 0) G.lightning = Math.max(0, G.lightning - dt * 3.2);
  for (const f of G.floaters) { f.t += dt; f.y -= 44 * dt; }
  G.floaters = G.floaters.filter(f => f.t < f.life);
  updateParticles(G, dt);
}

function cruiseAmbient(dt) {
  for (const f of G.ambient) {
    const frenzied = G.frenzy === f.sp.zone;
    f.x += f.dir * f.speed * (frenzied ? 2.3 : 1) * dt;
    if (f.x > 1230) f.dir = -1;
    if (f.x < 130) f.dir = 1;
    f.blip = Math.max(frenzied ? 0.75 : 0, f.blip - dt * 0.32);
    if (frenzied && rnd() < dt * 2.2) bubbles(G, f.x, f.y, 2);
  }
}

/* Sonar rings expand from the hull; whatever they cross lights up. */
function sweepSonar(dt) {
  G.pingT -= dt;
  if (G.pingT <= 0) {
    G.pingT = 2.7;
    G.pings.push({ r: 8 });
    if (G.state !== 'title') sfx.ping();
  }
  for (const p of G.pings) {
    p.r += 300 * dt;
    for (const f of G.ambient) {
      const d = Math.hypot(f.x - (BOAT_X + 6), f.y - (SURF + 16));
      if (Math.abs(d - p.r) < 16) f.blip = 1;
    }
  }
  G.pings = G.pings.filter(p => p.r < 580);
}

/* ---------- update: day, weather, frenzy ---------- */

/* Returns false when the day just ended and the frame should stop. */
function advanceDay(dt) {
  G.dayT += dt / G.dayLen;
  if (G.dayT >= 1) {
    G.dayT = 1;
    G.state = 'over';
    G.stateT = 0;
    banner('🏮 LANTERN-DARK', '#ffd98a', true);
    return false;
  }

  G.frontT -= dt;
  if (G.frontT <= 0) {
    G.frontT = rr(38, 55);
    const roll = rnd();
    G.front = roll < 0.34 ? 2 : roll < 0.67 ? 1 : 0;
    const fr = FRONTS[G.front];
    banner(fr.icon + ' ' + fr.name + ' FRONT — ' + fr.note,
      fr.id === 'squall' ? '#ff9d7a' : '#bfeef2');
    audioWeather(fr.id);
    syncBoss();
    if (fr.id === 'squall') { G.lightning = 1; sfx.thunder(); }
  }
  if (currentFront().id === 'squall') {
    G.thunderIn -= dt;
    if (G.thunderIn <= 0) {
      G.thunderIn = rr(5, 11);
      G.lightning = 1;
      sfx.thunder();
    }
  }

  /* One zone boils for 22s: bites come fast there and pay +50%.
   * Chase it, or keep working the contracts — the choice is the game. */
  if (G.frenzy >= 0) {
    G.frenzyT -= dt;
    if (G.frenzyT <= 0) {
      G.frenzy = -1;
      G.frenzyIn = rr(42, 64);
      say('The frenzy cools. The column breathes again.');
    }
  } else {
    G.frenzyIn -= dt;
    if (G.frenzyIn <= 0) {
      G.frenzy = ri(0, 3);
      G.frenzyT = 22;
      banner('🐠 FEEDING FRENZY — ' + ZONES[G.frenzy].name +
        '! bites fast, +50% value', '#ffb347', true);
      sfx.frenzy();
      for (const f of G.ambient) if (f.sp.zone === G.frenzy) f.blip = 1;
    }
  }
  return true;
}

/* ---------- update: per-state behaviour ---------- */

function updateCharge(dt) {
  G.charge += G.chargeDir * dt * 1.15;
  if (G.charge >= 1) { G.charge = 1; G.chargeDir = -1; }
  if (G.charge <= 0.05) { G.charge = 0.05; G.chargeDir = 1; }
}

function spendBait() {
  if (G.bait <= 0) return;
  if (G.baitCount[G.bait] > 0) G.baitCount[G.bait]--;
  if (G.baitCount[G.bait] <= 0) {
    say('Out of ' + BAITS[G.bait].name + ' — back to crumb. Craft more with B.');
    G.bait = 0;
  }
}

function updateCast(dt) {
  G.castT += dt / 0.72;
  const t = Math.min(1, G.castT);
  G.lure.x = lerp(G.rodTipNow.x, G.lure.tx, t);
  G.lure.y = lerp(G.rodTipNow.y, SURF + 6, t) - Math.sin(t * Math.PI) * 130;
  if (t < 1) return;
  G.state = 'wait';
  G.stateT = 0;
  G.attract = G.splashdown ? 0.85 : 0;
  G.biteIn = biteInterval();
  splash(G, G.lure.x, SURF, G.splashdown ? 40 : 18, G.splashdown ? 1.7 : 1);
  sfx.splash(G.splashdown);
  if (G.splashdown) {
    banner('💦 SPLASHDOWN! The zone wakes up — bite coming fast', '#7be495');
    confetti(G, G.lure.x, SURF - 40, 16);
  } else if (G.castPower > 0.95) {
    say('Overcharged — that splash scared the water quiet.');
  }
  G.splashdown = false;
  spendBait();
}

function updateWait(dt) {
  const k = G.keys, depthSpeed = 150;
  if (k['KeyW'] || k['ArrowUp']) G.lure.y -= depthSpeed * dt;
  if (k['KeyS'] || k['ArrowDown']) G.lure.y += depthSpeed * dt;
  G.lure.y = clamp(G.lure.y, SURF + 26, H - 42);
  G.lure.x += (G.lure.tx - G.lure.x) * dt * 0.7 + Math.sin(G.t * 0.8) * 6 * dt;

  let jigging = false;
  if (k['KeyA'] || k['ArrowLeft']) { G.lure.jig -= dt * 7; jigging = true; }
  if (k['KeyD'] || k['ArrowRight']) { G.lure.jig += dt * 7; jigging = true; }
  if (jigging) {
    G.attract = Math.min(1, G.attract + dt * 0.85);
    if (rnd() < dt * 7) bubbles(G, G.lure.x, G.lure.y, 2);
  } else {
    G.attract = Math.max(0, G.attract - dt * 0.22);
  }

  G.biteIn -= dt * (0.55 + G.attract);
  if (G.biteIn > 0) return;
  const sp = pickBitingSpecies();
  const fromLeft = rnd() < 0.5;
  G.biteFish = {
    sp: sp,
    x: G.lure.x + (fromLeft ? -260 : 260),
    y: clamp(G.lure.y + rr(-16, 16), SURF + 30, H - 46),
    dir: fromLeft ? 1 : -1,
    phase: rr(0, TAU),
  };
  G.state = 'approach';
  G.stateT = 0;
}

function updateApproach(dt) {
  const f = G.biteFish;
  const dx = G.lure.x - f.x, dy = G.lure.y - f.y;
  const d = Math.hypot(dx, dy), speed = 215;
  f.x += dx / d * speed * dt;
  f.y += dy / d * speed * dt;
  f.dir = dx >= 0 ? 1 : -1;
  if (d >= f.sp.len * 0.52) return;
  G.state = 'bite';
  G.stateT = 0;
  G.biteT = 0;
  G.biteWindow = f.sp.boss ? 0.8 : 0.95;
  splash(G, G.lure.x, SURF, 10, 0.8);
  bubbles(G, G.lure.x, G.lure.y, 10);
  sfx.bite();
}

function updateBite(dt) {
  G.biteT += dt;
  G.biteFish.x += Math.sin(G.t * 22) * 46 * dt;
  if (G.biteT < G.biteWindow) return;
  banner('Too slow — ' + G.biteFish.sp.name + ' spat the hook.', '#b8cfe6');
  G.combo = 0;
  G.biteFish = null;
  G.state = 'wait';
  G.biteIn = biteInterval();
  sfx.splash(false);
}

function updateFight(dt) {
  const h = G.hooked;
  const reeling = !!(G.keys['Space'] || G.mouse.down);

  /* Surge clock: telegraphed bursts the player must give line to. */
  h.nextSurge -= dt;
  if (!h.surging && h.nextSurge <= 0) {
    h.surging = true;
    h.surgeT = rr(0.85, 1.35);
    sfx.surge();
    bubbles(G, h.x, h.y, 12);
    if (h.sp.boss) G.shake = Math.max(G.shake, 6);
  }
  if (h.surging) {
    h.surgeT -= dt;
    if (h.surgeT <= 0) {
      h.surging = false;
      const rage = h.sp.boss ? 1 + h.enraged * 0.45 : 1;
      h.nextSurge = rr(1.7, 3.4) / (h.sp.fight * rage) * (0.55 + h.stamina * 0.7);
    }
  }

  const reelPower = (46 + G.gear.rod * 17) * (h.sp.boss ? 0.62 : 1);
  if (reeling && !h.surging) {
    h.dist -= reelPower * dt * (1.25 - h.stamina * 0.45);
    h.stamina -= dt * (0.085 + G.gear.rod * 0.016) / Math.sqrt(h.sp.fight);
    h.strain += dt * 0.16 * h.sp.fight;
    if (rnd() < dt * 16) sfx.reel();
  } else if (reeling && h.surging) {
    h.strain += dt * (0.62 * h.sp.fight) / (1 + G.gear.line * 0.42);
    h.dist += 26 * dt;
    if (rnd() < dt * 5) sfx.creak();
  } else {
    h.strain -= dt * 0.5;
    h.dist += (h.surging ? 58 : 13) * h.sp.fight * dt * (0.4 + h.stamina);
    h.stamina = Math.min(1, h.stamina + dt * 0.012);
  }
  h.strain = clamp(h.strain, 0, 1.05);
  h.dist = clamp(h.dist, 40, 900);

  /* The fish hangs off the line: deep and far while strong,
   * rising and closing as it tires. */
  const ang = 0.5 + (1 - h.stamina) * -0.28 + Math.sin(G.t * 1.4 + h.phase) * 0.06;
  const tx = BOAT_X + 60 + Math.cos(ang) * h.dist * 0.92;
  const ty = clamp(SURF + 26 + Math.sin(ang) * h.dist * 0.78, SURF + 34, H - 56);
  h.x += (tx - h.x) * Math.min(1, dt * 3.2);
  h.y += (ty - h.y) * Math.min(1, dt * 3.2);
  h.dir = h.surging ? 1 : -1;
  G.lure.x = h.x - h.dir * h.sp.len * 0.5;
  G.lure.y = h.y;
  if (rnd() < dt * 6) bubbles(G, h.x, h.y, 2);

  if (h.sp.boss) {
    const phase = h.stamina < 0.34 ? 2 : h.stamina < 0.67 ? 1 : 0;
    if (phase > h.enraged) {
      h.enraged = phase;
      banner(phase === 1
        ? 'EMBERJAW ENRAGES — surges come faster!'
        : 'EMBERJAW IS FADING — HOLD ON!', '#ff8a66', true);
      sfx.boss();
      G.shake = 10;
    }
  }

  if (h.strain >= 1) loseFish('snap');
  else if (h.stamina <= 0 || (h.dist <= 92 && h.stamina < 0.3)) landFish();
}

function update(dt) {
  G.t += dt;
  G.stateT += dt;
  ageAnnouncements(dt);
  cruiseAmbient(dt);
  sweepSonar(dt);
  if (G.frozen || G.paused || G.panel || G.help) return;
  if (G.state !== 'title' && G.state !== 'over') {
    if (!advanceDay(dt)) return;
  }
  switch (G.state) {
    case 'charge': updateCharge(dt); break;
    case 'cast': updateCast(dt); break;
    case 'wait': updateWait(dt); break;
    case 'approach': updateApproach(dt); break;
    case 'bite': updateBite(dt); break;
    case 'fight': updateFight(dt); break;
    case 'landed':
      if (G.stateT > 3.4) { G.state = 'ready'; G.stateT = 0; }
      break;
    default: break;
  }
}

/* ---------- drawing: line, lure, landing ring, bite ring ---------- */

function lineEnd() {
  /* Where the line terminates this frame, and how taut it hangs. */
  if (G.state === 'fight' && G.hooked) {
    return { x: G.lure.x, y: G.lure.y, taut: 0.55 + G.hooked.strain * 0.45 };
  }
  if (['cast', 'wait', 'approach', 'bite'].includes(G.state)) {
    return { x: G.lure.x, y: G.lure.y, taut: G.state === 'bite' ? 0.85 : 0.25 };
  }
  return null;
}

function drawLureJig(ex, ey) {
  const jigX = ex + Math.sin(G.lure.jig) * 9;
  const jigY = ey + Math.cos(G.lure.jig * 1.3) * 5;
  const haloR = 34 + G.attract * 30;
  const halo = ctx.createRadialGradient(jigX, jigY, 1, jigX, jigY, haloR);
  halo.addColorStop(0, 'rgba(255,220,150,0.85)');
  halo.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(jigX, jigY, haloR, 0, TAU); ctx.fill();
  /* The jig body wears the chosen bait's colour. */
  ctx.fillStyle = ['#e8dcc0', '#c86a4a', '#ff9d3c'][G.bait];
  ctx.beginPath(); ctx.ellipse(jigX, jigY, 11, 7, 0.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#dfe6f0';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(jigX + 9, jigY + 7, 7, -0.4, 2.4); ctx.stroke();
  if (G.state === 'wait') {
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(230,244,255,0.9)';
    ctx.fillText(BAITS[G.bait].name + ' · ' +
      depthAtY(G.lure.y).toFixed(0) + 'm', jigX, jigY - 30);
  }
}

function drawLandingRing() {
  const charging = G.state === 'charge';
  const tx = charging ? landingX(G.charge) : aimX();
  const gold = charging && inGoldBand(G.charge);
  ctx.strokeStyle = gold ? '#7be495' : 'rgba(255,217,138,0.9)';
  ctx.lineWidth = gold ? 4 : 2.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.ellipse(tx, SURF + 4, (gold ? 56 : 44) + Math.sin(G.t * 5) * 5, 11, 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = gold ? '#7be495' : '#ffd98a';
  ctx.fillText(charging
    ? (gold ? 'RELEASE — SPLASHDOWN!' : 'release in the gold band…')
    : 'hold to charge — deeper water to the right →', tx, SURF - 24);
}

function drawBiteRing() {
  const f = G.biteFish;
  const frac = G.biteT / G.biteWindow;
  /* The green band the shrinking ring must be caught inside. */
  ctx.strokeStyle = 'rgba(123,228,149,0.95)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(G.lure.x, G.lure.y, lerp(86, 14, 0.57), 0, TAU); ctx.stroke();
  ctx.strokeStyle = frac > 0.42 && frac < 0.72 ? '#7be495' : '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(G.lure.x, G.lure.y, lerp(86, 14, frac), 0, TAU); ctx.stroke();
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(6,10,28,0.85)';
  const bangY = f.y - f.sp.len * 0.34 - 34;
  ctx.strokeText('!', f.x, bangY);
  ctx.fillStyle = '#ffd23c';
  ctx.fillText('!', f.x, bangY);
}

function drawLineAndLure() {
  const tip = G.rodTipNow;
  const end = lineEnd();
  if (end) {
    const strain = G.state === 'fight' ? G.hooked.strain : 0;
    ctx.strokeStyle = strain > 0.78 ? 'rgba(255,83,71,0.95)'
      : strain > 0.5 ? 'rgba(255,179,71,0.9)' : 'rgba(235,246,255,0.85)';
    ctx.lineWidth = 2 + strain * 1.6;
    const sag = (1 - end.taut) * 90;
    const midX = (tip.x + end.x) / 2;
    const midY = Math.max(tip.y, end.y) + sag * 0.4 + (end.y - tip.y) * 0.08;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(midX, midY, end.x, end.y);
    ctx.stroke();
    drawLureJig(end.x, end.y);
  }
  if (G.state === 'ready' || G.state === 'charge') drawLandingRing();
  if (G.state === 'bite' && G.biteFish) drawBiteRing();
}

/* ---------- drawing: the whole frame ---------- */

function drawAmbientFish() {
  for (const f of G.ambient) {
    const zoneAlpha = [0.96, 0.92, 0.82, 0.5 + G.gear.lantern * 0.1][f.sp.zone];
    const y = f.y + Math.sin(G.t * 1.1 + f.phase) * 7;
    const unlitAbyss = f.sp.zone === 3 && G.gear.lantern === 0 &&
      f.blip < 0.4 && !f.sp.glow && !f.sp.lure;
    if (unlitAbyss) {
      drawSilhouette(f.sp, f.x, y, f.dir, G.t, 0.5);
    } else {
      drawFish(f.sp, f.x, y, f.dir, G.t, {
        phase: f.phase, scale: 0.8,
        alpha: Math.min(1, zoneAlpha + f.blip * 0.3),
      });
    }
  }
}

function draw() {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate(rr(-G.shake, G.shake) * 0.5, rr(-G.shake, G.shake) * 0.5);
  }
  drawSky(G);
  drawWaterColumn(G);
  drawFrenzy(G);
  drawSonar(G);
  drawAmbientFish();
  if ((G.state === 'approach' || G.state === 'bite') && G.biteFish) {
    const f = G.biteFish;
    drawFish(f.sp, f.x, f.y, f.dir, G.t,
      { phase: f.phase, thrash: G.state === 'bite' });
  }
  if (G.state === 'fight' && G.hooked) {
    const h = G.hooked;
    drawFish(h.sp, h.x, h.y, h.dir, G.t, {
      phase: h.phase, thrash: h.surging, tilt: h.surging ? 0.14 : -0.05,
    });
  }
  drawLineAndLure();
  drawBoat(G);
  drawWeather(G);
  drawParticles(G);
  drawFrenzy(G, true); /* frenzy timer pill above fish, below HUD */
  ctx.restore();

  drawTopBar(G);
  drawMiniLedger(G);
  drawContracts(G);
  drawDepthMeter(G);
  if (G.state === 'charge') drawPowerMeter(G);
  if (G.state === 'fight' && G.hooked) drawFightBars(G);
  drawFloaters(G);
  drawBanners(G);
  if (G.state === 'landed') drawCatchCard(G);
  if (G.panel === 'stall') drawStall(G);
  if (G.panel === 'album') drawAlbum(G);
  if (G.help) drawHelp(G);
  if (G.state === 'title') drawTitle(G);
  if (G.state === 'over') drawDayEnd(G);
  if (G.paused) {
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('⏸ PAUSED — P to resume', W / 2, H / 2);
  }
  drawHint(G);
}

/* ---------- input ---------- */

function chooseBait(tier) {
  if (tier === 0 || G.baitCount[tier] > 0) {
    G.bait = tier;
    say(BAITS[tier].name + ' on the hook — ' + BAITS[tier].note + '.');
  } else {
    say('No ' + BAITS[tier].name + ' — craft it with B from a catch.');
    sfx.deny();
  }
}

const KEY_ACTIONS = {
  Space: () => pressAction(),
  KeyL: () => { G.panel = G.panel === 'stall' ? null : 'stall'; },
  KeyC: () => { G.panel = G.panel === 'album' ? null : 'album'; },
  Escape: () => { G.panel = null; G.help = false; },
  KeyH: () => { G.help = !G.help; },
  KeyP: () => { G.paused = !G.paused; },
  KeyB: () => craftBait(),
  KeyR: () => {
    startDay();
    say('A new day on the column. The bell rings fresh contracts.');
  },
  Digit1: () => chooseBait(0),
  Digit2: () => chooseBait(1),
  Digit3: () => chooseBait(2),
};

window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat) return;
  G.keys[e.code] = true;
  audioInit();
  const action = KEY_ACTIONS[e.code];
  if (action) action();
});
window.addEventListener('keyup', e => {
  G.keys[e.code] = false;
  if (e.code === 'Space') releaseCast();
});

function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / r.width * W,
    y: (e.clientY - r.top) / r.height * H,
  };
}
function inside(box, p) {
  return !!box && p.x >= box.x && p.x <= box.x + box.w &&
    p.y >= box.y && p.y <= box.y + box.h;
}

function stallClick(p) {
  if (inside(G.ui.sell, p) && G.creel.length) {
    const v = creelValue(G);
    G.coins += v;
    G.creel = [];
    say('Creel sold for ' + v + 'c. The ledger smiles.');
    sfx.coin();
    coinBurst(G, p.x, p.y, 18);
    return;
  }
  for (const box of (G.ui.gear || [])) {
    if (!inside(box, p)) continue;
    const item = GEAR.find(x => x.id === box.id);
    const lvl = G.gear[item.id];
    const price = gearPrice(item, lvl);
    if (lvl >= 5) {
      say(item.name + ' is maxed.');
      sfx.deny();
    } else if (G.coins < price) {
      say('Need ' + price + 'c for ' + item.name +
        ' — sell the creel or fish deeper.');
      sfx.deny();
    } else {
      G.coins -= price;
      G.gear[item.id]++;
      say(item.name + ' upgraded to Lv' + G.gear[item.id] + '.');
      sfx.coin();
    }
    return;
  }
}

cv.addEventListener('mousemove', e => {
  const p = canvasPos(e);
  G.mouse.x = p.x;
  G.mouse.y = p.y;
});
cv.addEventListener('mousedown', e => {
  const p = canvasPos(e);
  G.mouse.x = p.x;
  G.mouse.y = p.y;
  G.mouse.down = true;
  audioInit();
  if (G.panel === 'album') { G.panel = null; return; }
  if (G.panel === 'stall') { stallClick(p); return; }
  pressAction();
});
window.addEventListener('mouseup', () => {
  G.mouse.down = false;
  releaseCast();
});
cv.addEventListener('touchstart', e => {
  e.preventDefault();
  const p = canvasPos(e.touches[0]);
  G.mouse.x = p.x;
  G.mouse.down = true;
  pressAction();
}, { passive: false });
cv.addEventListener('touchend', e => {
  e.preventDefault();
  G.mouse.down = false;
  releaseCast();
}, { passive: false });

/* ---------- boot ---------- */

G = newGame();
spawnAmbient();
G.contracts = [makeContract(0), makeContract(1), makeContract(2)];

let lastTs = 0;
function frame(ts) {
  let dt = Math.min(0.033, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  if (G.slowmo > 0) { G.slowmo -= dt; dt *= 0.22; } /* perfect-hook hit-stop */
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
draw(); /* first paint synchronously, so screenshots never catch a blank */
