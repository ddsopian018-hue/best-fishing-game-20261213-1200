'use strict';
/* ============================================================
   audio.js — every sound is synthesized; the game ships no
   audio files. Waves breathe under everything, the reel clicks
   faster as the fish tires, the line creaks before it snaps,
   and a squall rolls thunder over the sonar pings.
   ============================================================ */
let AC = null, masterGain = null, waveGain = null;
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = AC.createGain(); masterGain.gain.value = 0.5; masterGain.connect(AC.destination);
    /* looping filtered noise = the sea */
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    waveGain = AC.createGain(); waveGain.gain.value = 0.10;
    const lfo = AC.createOscillator(), lfoG = AC.createGain();
    lfo.frequency.value = 0.11; lfoG.gain.value = 0.05;
    lfo.connect(lfoG); lfoG.connect(waveGain.gain);
    src.connect(filt); filt.connect(waveGain); waveGain.connect(masterGain);
    src.start(); lfo.start();
  } catch (e) { AC = null; }
}
function tone(freq, dur, type, vol, slideTo, delay) {
  if (!AC) return;
  const t0 = AC.currentTime + (delay || 0);
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol || 0.2, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(masterGain); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, freq, vol, type) {
  if (!AC) return;
  const len = Math.max(1, AC.sampleRate * dur | 0), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq;
  const g = AC.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(masterGain); src.start();
}
const sfx = {
  cast()     { noiseBurst(0.35, 1400, 0.10, 'highpass'); tone(620, 0.3, 'sine', 0.05, 240); },
  splash(big){ noiseBurst(big ? 0.7 : 0.4, big ? 500 : 900, big ? 0.5 : 0.28, 'lowpass'); },
  ping()     { tone(1180, 0.5, 'sine', 0.045, 1170); },
  bite()     { tone(880, 0.12, 'square', 0.10); tone(1320, 0.16, 'square', 0.10, null, 0.09); },
  perfect()  { [784, 988, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, null, i * 0.07)); },
  hook()     { noiseBurst(0.12, 2400, 0.22, 'highpass'); tone(196, 0.25, 'triangle', 0.22, 98); },
  reel()     { noiseBurst(0.03, 3200, 0.06, 'highpass'); },
  creak()    { tone(rr(140, 190), 0.28, 'sawtooth', 0.05, rr(90, 120)); },
  surge()    { tone(110, 0.5, 'sawtooth', 0.14, 55); noiseBurst(0.5, 380, 0.2, 'lowpass'); },
  snap()     { noiseBurst(0.1, 3800, 0.3, 'highpass'); tone(880, 0.4, 'sine', 0.12, 110); },
  land()     { sfx.splash(true); [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.15, null, 0.08 + i * 0.09)); },
  coin()     { tone(1568, 0.12, 'square', 0.07); tone(2093, 0.24, 'square', 0.07, null, 0.08); },
  craft()    { noiseBurst(0.2, 700, 0.16, 'bandpass'); tone(440, 0.18, 'triangle', 0.1, 660, 0.1); },
  thunder()  { noiseBurst(1.6, 90, 0.5, 'lowpass'); tone(48, 1.4, 'sine', 0.3, 32); },
  boss()     { [98, 98, 147, 196].forEach((f, i) => tone(f, 0.7, 'sawtooth', 0.13, f * 0.94, i * 0.22)); },
  deny()     { tone(220, 0.16, 'square', 0.08, 185); },
  bell()     { [1319, 1319, 1760].forEach((f, i) => tone(f, 0.55, 'sine', 0.16, f * 0.99, i * 0.16));
               tone(2637, 0.7, 'sine', 0.05, 2600, 0.32); },
  frenzy()   { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.13, null, i * 0.06));
               noiseBurst(0.5, 900, 0.12, 'bandpass'); },
};
function audioWeather(frontId) {
  if (waveGain) waveGain.gain.value = frontId === 'squall' ? 0.22 : frontId === 'breeze' ? 0.15 : 0.10;
}
