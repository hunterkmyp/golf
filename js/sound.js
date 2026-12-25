/* sound.js — 모든 소리를 그 자리에서 만듦(파일 없음) */
(function () {
'use strict';
let ac, out, nb, amb = null, vol = .8, windG, windF, birdT = 0;
function init() { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = vol; out.connect(c); c.connect(ac.destination);
  nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ac.createBufferSource(); n.buffer = nb; n.loop = true; windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 320; windF.Q.value = .5; windG = ac.createGain(); windG.gain.value = 0; n.connect(windF).connect(windG).connect(out); n.start(); }
const env = (g, t, a, p, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function noise(type, f, q, p, d, t0, f2) { const t = ac.currentTime + (t0 || 0), n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; env(g, t, .002, p, d); n.connect(b).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + d + .1); }
function tone(type, f, p, d, t0, f2, a) { const t = ac.currentTime + (t0 || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, a || .003, p, d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .1); }
const S = {
  tick() { tone('sine', 1150, .06, .04); },
  swing() { noise('bandpass', 500, 1.2, .25, .22, 0, 2400); },
  wood(p) { tone('triangle', 1900, .28 * p, .09, 0, 1100); tone('sine', 3400, .12 * p, .16); noise('bandpass', 3200, .9, .5 * p, .05); tone('sine', 190, .35 * p, .08, 0, 90); },
  iron(p) { noise('bandpass', 2600, .8, .5 * p, .045); tone('triangle', 1250, .2 * p, .06, 0, 700); noise('lowpass', 700, .5, .55 * p, .13, .012); },
  sand(p) { noise('lowpass', 1500, .4, .75 * p, .28); noise('highpass', 3200, .4, .16, .4, .04); },
  putt(p) { tone('triangle', 900, .16 + .12 * p, .05, 0, 620); noise('bandpass', 1700, 1, .12, .03); },
  bounce(p) { tone('sine', 150, .3 * p, .09, 0, 70); noise('lowpass', 600, .5, .3 * p, .07); },
  leaf() { for (let i = 0; i < 4; i++) noise('bandpass', 2600 + i * 500, .8, .16, .12, i * .05); },
  trunk() { tone('triangle', 420, .5, .12, 0, 210); noise('bandpass', 900, 1.4, .5, .07); },
  splash() { noise('lowpass', 2200, .4, .8, .5, 0, 400); tone('sine', 420, .25, .22, .08, 130); noise('highpass', 2600, .3, .14, .6, .1); },
  pin() { tone('triangle', 720, .3, .3); tone('sine', 1480, .16, .35); },
  lip() { tone('triangle', 520, .25, .06); },
  cup() { [0, .09, .16, .21].forEach((t, i) => { tone('triangle', 330 - i * 28, .4 - i * .08, .07, t); noise('bandpass', 900, 2, .14, .04, t); }); },
  clap(n) { for (let i = 0; i < n; i++) noise('bandpass', 1100 + Math.random() * 900, 1.1, .05 + Math.random() * .07, .035, .25 + Math.pow(Math.random(), .8) * (n / 90)); },
  good() { [523, 659, 784, 1047].forEach((f, i) => { tone('sine', f, .13, .5, i * .11, 0, .01); tone('triangle', f, .05, .3, i * .11); }); },
  bad() { [330, 294].forEach((f, i) => tone('sine', f, .13, .4, i * .16, 0, .01)); },
};
const API = { init, vol(v) { vol = v; if (out) out.gain.value = v; }, wind(v) { if (windG) { windG.gain.setTargetAtTime(.012 + v * .010, ac.currentTime, .6); windF.frequency.setTargetAtTime(250 + v * 45 + Math.random() * 80, ac.currentTime, 1.2); } },
  birds(dt, on) { if (!ac || !on) return; birdT -= dt; if (birdT > 0) return; birdT = 3 + Math.random() * 7; const f = 2400 + Math.random() * 1800, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) tone('sine', f * (1 + Math.random() * .1), .018, .09, i * .13, f * (Math.random() < .5 ? 1.25 : .8), .01); }, mute(b) { if (!ac) return; b ? ac.suspend() : ac.resume(); } };
for (const k in S) API[k] = (...a) => { if (ac && ac.state === 'running') S[k](...a); };
window.GolfSound = API;
})();
