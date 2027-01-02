/* game.js — 진행 · 조작 · 화면 표시 */
(function () {
'use strict';
const C = GolfCore, S = GolfSound, { clamp, lerp, sstep } = C, $ = id => document.getElementById(id), TAU = Math.PI * 2;
const touch = matchMedia('(pointer:coarse)').matches, V = new THREE.Vector3(), V2 = new THREE.Vector3();
/* ── 저장 ── */
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('game.golf.' + k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('game.golf.' + k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem('game.golf.' + k); } catch (e) {} } };
const BK = GolfBook(store);
const opt = Object.assign({ level: 1, vol: .8, gfx: touch ? 0 : 1, full: 1, fit: -1, inv: 1, mus: .5 }, store.get('opt', {}));   // level 0 쉬움 · 1 보통 · 2 프로
S.vol(opt.vol); S.musicVol(opt.mus);
let W;
try { W = new GolfWorld($('view'), !opt.gfx); } catch (e) { $('layer').hidden = false; $('layer').innerHTML = '<div class="sheet"><header><h2>3D 화면을 열 수 없어요</h2></header><main>이 기기의 브라우저가 WebGL 2를 지원하지 않거나 꺼 두었어요. 크롬이나 엣지 최신판에서 다시 열어 주세요.</main></div>'; throw e; }

const G = { state: 'title', round: null, ix: 0, scores: [], hole: null, pos: { x: 0, z: 0 }, ball: null, strokes: 0, putts: 0, aim: 0, club: 0, range: 12, curve: 0, spin: 0, m: null, cam: 'address', path: [], prev: null, stats: null, t: 0, wait: 0, orbit: { x: 0, z: 0, yaw: 0, pitch: .7, d: 120 } };
const FX = new GolfFx(W.scene), THEME_FIT = [[0, 6], [2, 4], [1, 7], [3, 5]], CAST = GolfGolfer.CAST;
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const pinD = () => Math.hypot(G.hole.pin.x - G.pos.x, G.hole.pin.z - G.pos.z), club = () => C.CLUBS[G.club], lie = () => G.hole.surface(G.pos.x, G.pos.z);
const diffText = d => d === 0 ? 'E' : d > 0 ? '+' + d : '' + d;
const sumDiff = () => G.scores.reduce((a, s, i) => a + s - G.round.pars[i], 0);

/* ── 라운드 ── */
const dress = () => { suit(); paintLook(); };
const suit = () => W.golfer.wear(opt.fit >= 0 ? opt.fit : G.round && G.round.mode === 'b' ? Math.max(0, BT.pl.indexOf(GolfNet.me)) % 8 : THEME_FIT[G.round ? G.round.theme : G.hole ? G.hole.theme : 0][(G.round ? G.round.seed : G.hole ? G.hole.seed : 0) % 2]);   // -1 이면 코스에 맞춘 골퍼(대결에서는 사람마다 다르게)
let BT = null;
const RV = GolfRival({ G, W, FX, esc: t => esc(t), diffText, battle: () => BT });   // 컴퓨터 · 고스트 상대
const GO = GolfGoals(store); function paintLook() { W.ballColor(GO.color('ball')); W.golfer.tint(GO.color('wear')); }
/* 연습 안내: 짧은 파3 한 홀. 첫 스윙과 첫 퍼트는 게이지가 눌러야 할 곳에서 멈춰 기다려 줌 */
function learn() { G.log = null; G.round = { seed: 0, theme: 0, pars: [3], seeds: [LEARN], mode: 'p', level: 1 }; G.ix = 0; G.scores = []; G.stats = { long: 0, putts: 0, gir: 0, fw: 0, fwN: 0, pf: 0 }; G.combo = 0; G.co = { step: 0, turn: 0, a: null, hold: true, putt: false }; loadHole(); }
const LEARN = 49;
function coach() {
  const e = $('coach'), c = G.co, on = G.round && G.round.mode === 'p' && c && $('layer').hidden && ['intro', 'aim', 'meter', 'fly', 'rest'].includes(G.state); e.hidden = !on; if (!on) return; const put = club().putter, m = G.m; let t = '', nx = false;
  if (G.state === 'aim') { if (c.a == null) c.a = G.aim; else { c.turn += Math.abs(wrap(G.aim - c.a)); c.a = G.aim; }
    if (put && !c.putt) { c.putt = true; c.hold = true; }
    if (c.step === 0) { t = `빨간 과녁이 공이 떨어질 곳이에요. ${touch ? '화면을 좌우로 밀어' : '← → 키를 누르거나 화면을 끌어'} 조준을 움직여 보세요.`; if (c.turn > .05) { c.step = 1; S.good(); aimDefault(); preview(); } else nx = true; }
    else if (put) t = `퍼터로 굴릴 차례예요. ${c.br || ''} ${touch ? '퍼트 단추' : 'Space'}를 누르세요.`;
    else t = c.step === 1 ? `좋아요! 깃발 쪽으로 다시 맞춰 뒀어요. 이제 ${touch ? '스윙 단추' : 'Space'}를 눌러 시작하세요.` : `핀까지 ${dist(pinD())} 남았어요. 같은 방법으로 ${touch ? '스윙 단추' : 'Space'}를 누르세요.`; }
  else if (G.state === 'meter') { const g = goalP(); t = put && c.hold ? (!m.power ? (m.v >= g ? '지금! 이 힘에서 누르세요.' : '알맞은 힘에서 막대가 멈춰 기다립니다.') : m.v <= 0 ? '지금! 흰 칸 가운데에서 누르세요.' : '막대가 돌아옵니다.') : !m.power ? (c.hold && m.v >= g ? '지금! 빨간 깃발 자리에서 한 번 더 누르세요.' : '힘이 차오릅니다. 빨간 깃발에 닿을 때 누르세요.') : c.hold && m.v <= 0 ? '지금! 흰 칸 가운데에서 누르세요.' : '막대가 돌아옵니다. 흰 칸에서 누르세요.'; }
  else if (G.state === 'fly' || G.state === 'rest') t = G.ball && G.ball.mode === 'in' ? '들어갔어요!' : put ? '굴러가는 길을 잘 보세요.' : G.pf ? '금색 줄에 딱 맞아 퍼펙트!' : '세 번 누르기가 한 번의 스윙이에요.';
  else t = '코스를 미리 보여 드려요. 화면을 누르면 넘어갑니다.';
  if (e._t !== t + nx) { e._t = t + nx; e.innerHTML = `<p>${t}</p><div>${nx ? '<button data-a="conext">다음</button>' : ''}<button data-a="coquit">연습 그만</button></div>`; }
}
const goalP = () => clamp((club().putter && G.co && G.co.flat || pinD()) / fullDist(), .06, 1);
/* rv = 상대(없으면 혼자), lv = 난이도(고스트는 기록한 사람과 같은 난이도) */
function start(seed, holes, mode, rv, lv) { if (BT) GolfNet.setBusy(1); G.round = C.makeRound(seed, holes); G.round.mode = mode; G.round.level = lv == null ? opt.level : lv; G.rvd = rv || null; RV.set(G.rvd); G.log = []; G.ix = 0; G.scores = []; G.stats = { long: 0, putts: 0, gir: 0, fw: 0, fwN: 0, pf: 0 }; G.combo = 0; loadHole(); }
function loadHole(save) {
  const r = G.round; closeLayer(); $('rep').hidden = true; if (['b', 'p', 'q'].includes(r.mode) && RV.on) RV.set(null); G.hole = C.makeHole(r.seeds[G.ix], r.pars[G.ix], r.theme); W.setHole(G.hole); dress(); G.strokes = 0; G.putts = 0; G.pos = { x: G.hole.tee.x, z: G.hole.tee.z };
  if (save && save.pos) { G.strokes = save.strokes; G.putts = save.putts; G.pos = save.pos; }
  if (!save || !save.strokes) { if (G.log) G.log[G.ix] = []; } G.pos = GolfLog.snapPos(G.pos);
  $('hud').hidden = false; S.music(r.mode === 'b' ? 'battle' : C.THEMES[r.theme].id); drawMap(); ready(true); RV.hole(save && save.strokes && G.log ? G.log[G.ix].length : 0); S.wind(G.hole.wind.v);
  if (!save || !save.strokes) { intro(); const w = G.hole.wind.v; toast(`${G.ix + 1}번 홀 · 파 ${G.hole.par} · ${G.hole.L}m` + (w > 4 ? ' · 바람이 셉니다' : ''), 2600); } saveRound();
}
function saveRound(pend) { const r = G.round; if (!r) return; if (r.mode === 'b' || r.mode === 'p' || r.mode === 'q') return; store.set('save', { seed: r.seed, n: r.pars.length, mode: r.mode, level: r.level, ix: G.ix, scores: G.scores, stats: G.stats, strokes: G.strokes, putts: G.putts, pos: G.pos, log: logText(), rv: RV.pack(), pend }); }
/* 지금까지의 샷 기록(끝낸 홀 + 치는 홀). 치는 홀은 타수 자리에 0 */
function logText() { return G.log ? G.log.map((h, i) => (G.scores[i] || 0).toString(36) + GolfLog.enc([{ s: 1, shots: h }]).slice(1)).join('.') : ''; }
function logLoad(t, n, ix) { const P = (t || '').split('.'); if (!t || P.length < ix) return null; const out = []; for (let i = 0; i < P.length && i <= ix; i++) { const b = P[i].slice(1); if (!b) { out.push([]); continue; } const h = GolfLog.dec('1' + b, 1); if (!h) return null; out.push(h[0].shots); } return out; }
const fullLog = () => G.log && G.log.length === G.round.pars.length && G.log.every(h => h && h.length) ? GolfLog.enc(G.log.map((shots, i) => ({ s: G.scores[i], shots }))) : '';
/* 퍼팅 도전: 점점 멀어지는 퍼트를 한 번에 넣기. 세 번 놓치면 끝, 5번 넣을 때마다 기회 하나를 돌려받음(최대 3) */
function putting() { G.log = null; const s = rnd(); G.round = { seed: s, theme: s % 4, pars: [3], seeds: [s], mode: 'q', level: opt.level }; G.ix = 0; G.scores = []; G.stats = { long: 0, putts: 0, gir: 0, fw: 0, fwN: 0, pf: 0 }; G.combo = 0; G.q = { n: 0, life: 3, k: 0 }; loadHole({ strokes: 1, putts: 0, pos: qSpot(0) }); toast('한 번에 넣어 보세요 · 기회 3번', 2200); }
function qSpot(n) { const h = C.makeHole(G.round.seeds[0], 3, G.round.theme), P = h.pin, R = Math.random; for (let D = Math.min(1.5 + n * .7, 12), i = 0; ; i++) { const a = R() * TAU, x = P.x + Math.cos(a) * D, z = P.z + Math.sin(a) * D; if (h.surface(x, z) === 'green' && h.surface((x + P.x) / 2, (z + P.z) / 2) === 'green') return { x, z }; if (i % 40 === 39) D *= .92; } }
function qNext() { G.strokes = 1; G.pos = qSpot(G.q.n); ready(true); }
function qShot(inn, far) { const q = G.q; if (inn) { q.n++; if (far > 6) GO.got('putt'); if (q.n >= 8) GO.got('putter'); const up = q.n % 5 === 0 && q.life < 3; if (up) q.life++; toast(`${q.n}번 성공!${up ? ' 기회 +1' : ''}`, 1400); S.good(); if (q.n % 5 === 0) S.clap(60); } else { q.life--; S.bad(); W.golfer.mood(3, 1.5); toast(q.life ? `아까워요 · 기회 ${q.life}번 남음` : '도전 끝', 1400); } hud(); G.next = q.life > 0 ? qNext : qEnd; }
function qEnd() { const n = G.q.n, b = (store.get('putt') || {}).b || 0, best = n > b; if (best) store.set('putt', { b: n }); G.state = 'done'; layout(); S.clap(best ? 110 : 30); news(); open(`<header><h2>퍼팅 도전</h2><p>${LV[G.round.level]}</p></header><main class="res"><div class="big"><div><b style="font-size:46px">${n}번</b><span>${best ? '내 최고 기록!' : `내 최고 ${b}번`}</span></div></div>${n ? rankBox() : ''}<div class="btns"><button class="btn" data-a="title">처음으로</button><button class="btn main" data-a="putting">다시 도전</button></div></main>`, 'side'); G.sent = false; if (n) loadRank(curBoard()); }
function resume() { const s = BK.save(); if (!s) return; G.round = C.makeRound(s.seed, s.n); G.round.mode = s.mode; G.round.level = s.level; G.ix = s.ix; G.scores = s.scores; G.stats = s.stats; G.log = logLoad(s.log, s.n, s.ix); G.rvd = s.rv || null; RV.set(G.rvd); loadHole(s); if (s.pend) again(s.pend); }
/* 공이 날아가는 중에 나갔으면 같은 샷을 다시 날림(나갔다 이어해서 샷을 무르지 못하게) */
function again(sn) { G.state = 'meter'; G.club = sn[3]; G.range = sn[8] || G.range; W.golfer.setClub(club().id); G.m = { power: sn[4], top: sn[4], pf: !!sn[9] }; impact(0, sn); }
function intro() { G.state = 'intro'; G.introT = 0; }
/* 공이 멈추고 다음 샷 준비 */
function ready(snap) {
  G.state = 'aim'; G.cam = 'address'; G.ball = null; G.m = null; G.curve = 0; G.spin = 0; setClub(C.recommend(G.hole, G.pos), true); aimDefault(); W.golfer.g.visible = true; W.golfer.lag = false; W.trail.set([]); G.snap = !!snap; layout(); hud(); preview();
}
function aimDefault() { const h = G.hole, c = club(), d = pinD(); let T = h.pin; if (!c.putter && d > c.carry * 1.15) { const q = h.near(G.pos.x, G.pos.z); T = h.at(Math.min(h.len, q[1] + c.carry * 1.05)); } G.aim = Math.atan2(T.x - G.pos.x, -(T.z - G.pos.z)); G.pull = Math.hypot(T.x - G.pos.x, T.z - G.pos.z); }
function setClub(i, auto) { if (G.round && G.round.mode === 'q' && !auto) return; i = clamp(i, 0, C.CLUBS.length - 1); if (i === 0 && lie() !== 'tee') i = 1; if (!auto && i === G.club) return; G.club = i; G.range = C.rangeFor(pinD()); W.golfer.setClub(club().id); if (!auto) S.club(); preview(); hud(); }
/* 표시용 100% 거리(지금 놓인 곳 기준) */
function fullDist() { const c = club(); if (c.putter) return G.range; const l = C.LIE[lie()] || C.LIE.deep, p = c.id === 'SW' && lie() === 'bunker' ? .9 : l.p; return Math.round(c.carry * p); }
const place = () => { const y = G.hole.height(G.pos.x, G.pos.z); W.golfer.place(G.pos.x, y, G.pos.z, G.aim); };
/* 타점 가이드: 점선 궤적 + 착지 표적 + 거리표. 힘 게이지가 움직이면 표적도 따라감
   쉬움 = 바람 · 경사 포함, 보통 = 바람 빼고, 프로 = 방향만 */
function guideOff() { W.aim.set([]); W.dots.set([]); W.ring.visible = false; G.land = null; }
function preview(force) {
  if (G.state !== 'aim' && G.state !== 'meter' && !force) return; const h = G.hole, c = club(), L = G.round.level, full = fullDist(), d = pinD(), m = G.m; let p = 1;
  if (m) p = m.power || clamp(m.v, .03, 1.05); else if (c.putter) p = Math.min(1, d / G.range); else if (d < full) p = clamp(d / full, .1, 1);
  G.want = p; if (!m) place(); guideOff(); const pts = [], S1 = Math.sin(G.aim), C1 = Math.cos(G.aim), line = (D, up, a0, a1) => { for (let i = 0; i <= 20; i++) { const x = G.pos.x + S1 * D * i / 20, z = G.pos.z - C1 * D * i / 20; pts.push([x, h.height(x, z) + up, z, lerp(a0, a1, i / 20)]); } W.aim.set(pts); };
  if (L === 2) return line(c.putter ? 2 : 14, .04, 1, 0);
  const mark = (x, z, t) => { W.ring.visible = true; W.ring.position.set(x, h.height(x, z) + (c.putter ? .03 : .25), z); G.land = { x, z, t }; };
  if (c.putter && L) { const D = Math.min(G.range * p, 40); line(D, .03, .9, .4); mark(G.pos.x + S1 * D, G.pos.z - C1 * D, `평지 ${dist(D)}`); return; }
  const b = C.shoot(h, G.pos, G.aim, c, p, { curve: G.curve, spin: G.spin, range: G.range }), wd = L ? { x: 0, z: 0 } : h.wind; let n = 0, ax = b.x, ay = b.y, az = b.z; const gap = c.putter ? Math.max(.4, d * .07) : Math.max(1.2, full * p / 34);
  while (b.mode !== 'stop' && b.mode !== 'in' && n++ < 3000 && !(b.landed && !c.putter)) { C.step(b, h, wd, null, false); if (pts.length < 88 && Math.hypot(b.x - ax, b.y - ay, b.z - az) > gap) { pts.push([b.x, b.y + .02, b.z, 1]); ax = b.x; ay = b.y; az = b.z; } }
  pts.forEach((q, i) => { q[3] = 1 - .35 * i / pts.length; }); W.dots.set(pts); if (c.putter) { mark(b.x, b.z, b.mode === 'in' ? '들어감' : `멈춤 ${dist(Math.hypot(b.x - G.pos.x, b.z - G.pos.z))}`); return; }
  const sf = h.surface(b.x, b.z), w = { water: ' · 물!', ob: ' · OB!', bunker: ' · 벙커', green: ' · 그린' }[sf] || ''; mark(b.x, b.z, `낙하 ${dist(Math.hypot(b.x - G.pos.x, b.z - G.pos.z))}${w}`);
}
/* 그린 경사 도우미: 핀을 똑바로 겨눴을 때 얼마나 휘는지. 프로에서는 나오지 않음 */
function slopeTag() {
  const e = $('slope'), on = G.round && G.round.level < 2 && (G.state === 'aim' || G.state === 'meter') && club().putter && G.cam !== 'tour' && $('layer').hidden; e.hidden = !on; if (!on) return;
  const k = [G.pos.x, G.pos.z, G.hole.seed].join(); if (e._k !== k) { e._k = k; const s = C.breakAt(G.hole, G.pos), o = Math.abs(s.off), cm = Math.round(o * 100), R = s.off > 0, side = o < .03 ? '거의 똑바로 굴러요' : `${R ? '오른쪽' : '왼쪽'}으로 ${cm < 100 ? cm + 'cm' : o.toFixed(1) + 'm'} 휘어요`, f = s.flat - s.d, pw = Math.abs(f) < Math.max(.4, s.d * .08) ? '평지처럼' : f > 0 ? `평소보다 세게(${dist(s.flat)} 힘)` : `평소보다 약하게(${dist(Math.max(.3, s.flat))} 힘)`;
    e.innerHTML = `<svg viewBox="0 0 40 40"><path d="${o < .03 ? 'M20 35V8' : R ? 'M13 35C13 20 17 14 28 9' : 'M27 35C27 20 23 14 12 9'}"/><path d="${o < .03 ? 'M13 14L20 6L27 14' : R ? 'M18 6L29 8L25 18' : 'M22 6L11 8L15 18'}"/></svg><p><b>${side}</b><span>${o < .03 ? '컵을 바로 겨누고' : `컵 ${R ? '왼쪽' : '오른쪽'}을 겨누고`} ${pw}</span></p>`;
    if (G.co) G.co.flat = s.flat; if (G.co) G.co.br = o < .03 ? '' : `${R ? '오른쪽' : '왼쪽'}으로 휘니 컵 ${R ? '왼쪽' : '오른쪽'}을 겨누고`; }
}
/* 착지 표적 아래에 붙는 거리표. 깃발 표는 위에 있어 겹치지 않음 */
function landTag() { const e = $('landTag'), l = G.land; if (!l || !W.ring.visible || !$('layer').hidden || (G.state !== 'aim' && G.state !== 'meter')) { e.style.opacity = 0; return; } V.copy(W.ring.position).project(W.cam); if (V.z > 1 || Math.abs(V.x) > 1 || Math.abs(V.y) > 1) { e.style.opacity = 0; return; }
  if (e._t !== l.t) { e._t = l.t; e.lastElementChild.textContent = l.t; e.classList.toggle('bad', /!/.test(l.t)); } const w = e.offsetWidth / 2 + 6, x = clamp((V.x + 1) / 2 * innerWidth, w, innerWidth - w); e.style.opacity = 1; e.style.transform = `translate(${x.toFixed(1)}px,${((1 - V.y) / 2 * innerHeight + (club().putter ? 9 : innerHeight * .021 + 3)).toFixed(1)}px) translate(-50%,0)`; }

/* ── 스윙: 누르기 → 힘 → 임팩트 ── */
function press() {
  if (G.state === 'replay') { if (G.ry.t > -.6) replayEnd(); return; }
  if (G.state === 'intro') { G.state = 'aim'; G.snap = true; layout(); return; }
  if (G.state === 'aim') { if (G.cam === 'tour') return tour(false); G.state = 'meter'; G.m = { v: 0, dir: 1, power: 0 }; W.golfer.lag = false; hint(); return; }
  if (G.state !== 'meter') return; const m = G.m;
  if (!m.power) { if (m.v < .04) return; m.power = m.v; m.dir = -1; m.top = m.v; W.golfer.lag = true; S.set(); hint(); preview(); if (G.round.level === 0) { m.auto = true; m.pf = Math.abs(m.v - (G.goal || 1)) < .022; } return; }
  if (!m.done) { m.pf = Math.abs(m.v) < PF; impact(Math.abs(m.v) < .05 ? 0 : clamp(-Math.sign(m.v) * (Math.abs(m.v) - .05) / .11, -1, 1)); }                    // 0 이 정확, + 는 늦음
}
const PF = .024;   // 흰 칸 가운데 금색 줄 안이면 퍼펙트(쉬움은 깃발 힘에 딱 맞췄을 때)
const SPD = () => club().putter ? .82 : 1.02;
function tickMeter(dt) {
  const m = G.m; if (!m) return; m.v += m.dir * SPD() * (m.dir < 0 ? .92 : 1) * dt * (G.round.level === 2 ? 1.2 : 1);
  if (!m.power && (G.gT = (G.gT || 0) + dt) > .055) { G.gT = 0; S.gauge(clamp(m.v, 0, 1)); }
  if (G.round.mode === 'p' && G.co && G.co.hold) { const g = goalP(); if (!m.power && m.v > g) m.v = g; else if (m.power && m.v < 0) m.v = 0; }   // 연습 첫 스윙은 멈춰서 기다림
  if (m.dir > 0) { if (m.v >= 1.06) { m.v = 1.06; m.dir = -1; m.over = true; } preview(); W.golfer.pose(-clamp(m.v, 0, 1), club().putter ? clamp(m.v, .2, 1) : 1); }
  else if (!m.power) { if (m.v <= 0) { G.state = 'aim'; G.m = null; W.golfer.pose(0); hint(); preview(); return; } preview(); W.golfer.pose(-clamp(m.v, 0, 1)); }
  else { const q = clamp(m.v / m.top, 0, 1), e = Math.pow(q, .55); W.golfer.pose(-e * m.top * (club().putter ? 1 : 1)); if (!m.sw && q < .3) { m.sw = true; if (!club().putter) S.swing(.6 + .4 * m.top); } if (m.auto && m.v <= 0) return impact(0); if (m.v <= -.16) return impact(1); }
}
function impact(err, kept) {
  const m = G.m, pf = G.pf = !!m.pf, c = club(), h = G.hole, sf = lie(); m.done = true; const sc = G.round.level === 2 ? 1.25 : .85;
  /* 값을 기록 눈금에 맞춘 뒤 치므로, 기록만 있으면 똑같은 샷을 다시 만들 수 있음 */
  const sn = kept || GolfLog.snap([G.pos.x, G.pos.z, G.aim, G.club, clamp(m.power, 0, 1.05), err * sc, G.curve, G.spin, c.putter ? G.range : 0, pf ? 1 : 0]), p = sn[4], E = sn[5]; G.aim = sn[2]; G.curve = sn[6]; G.spin = sn[7]; G.k = 0; saveRound(sn); if (G.log && G.log[G.ix]) G.log[G.ix].push(sn); RV.hit();
  G.err = err; G.prev = { x: G.pos.x, z: G.pos.z, sf }; const b = G.ball = C.shoot(h, G.pos, G.aim, c, p, { err: E, curve: G.curve, spin: G.spin, range: G.range }); b.p = p; (G.last = G.last || {})[c.id + (c.putter ? G.range : '')] = p;
  G.strokes++; if (c.putter) G.putts++; G.rp = { pos: { x: G.pos.x, z: G.pos.z }, aim: G.aim, c, p, o: { err: E, curve: G.curve, spin: G.spin, range: G.range }, pf }; if (G.co && G.round.mode === 'p') { G.co.hold = false; G.co.step = 2; } BT.shot({ x: G.pos.x, z: G.pos.z, aim: G.aim, club: G.club, p, err: E, curve: G.curve, spin: G.spin, range: G.range, pf }); G.combo = pf ? (G.combo || 0) + 1 : 0; G.hit = pf ? .13 : 0; G.state = 'fly'; G.cam = c.putter ? 'putt' : 'follow'; G.path = [[G.pos.x, G.pos.z]]; G.trail = []; G.acc = 0; G.swingT = 0; G.carry = 0; G.camT = 0; G.pw = m.top;
  if (c.putter) S.putt(p); else if (sf === 'bunker') { S.sand(1); W.burst(b.x, b.y, b.z, 'sand'); } else if (G.club < 3) S.wood(.55 + .45 * p); else { S.iron(.5 + .5 * p); if (sf !== 'tee') W.burst(b.x, b.y, b.z, 'turf'); }
  W.trail.mesh.material.uniforms.c.value.set(GO.color('trail'));
  if (pf && !kept && G.round.mode !== 'p') { GO.count('pf10'); if (G.combo >= 3) GO.got('pf3'); }
  if (pf) { G.stats.pf = (G.stats.pf || 0) + 1; W.trail.mesh.material.uniforms.c.value.set(FX.perfect(b.x, b.y, b.z, G.combo, c.putter ? .55 : 1)); S.perfect(G.combo); GolfFx.word('퍼펙트!', G.combo > 1 ? G.combo + '번 연속' : ''); W.golfer.mood(2, 2.5); G.punch = 1; }
  if (!c.putter && !pf && !kept) toast(err === 0 ? '정확한 임팩트' : err < 0 ? '빠른 임팩트 · 왼쪽' : '늦은 임팩트 · 오른쪽', 1300); guideOff(); layout(); hud(); if (navigator.vibrate) try { navigator.vibrate(pf ? [18, 40, 45] : 12); } catch (e) {}
}
function ev(k, v, sf) { const b = G.ball; if (k === 'bounce') { if (v > 2) S.bounce(Math.min(1, v / 18), sf); if (sf === 'bunker') { W.burst(b.x, b.y, b.z, 'sand'); S.sand(.4); } } else if (k === 'water') { S.splash(); W.burst(b.x, .05, b.z, 'splash'); } else if (k === 'trunk') { S.trunk(); toast('나무에 맞았어요', 1100); } else if (k === 'leaf') { S.leaf(); W.burst(b.x, b.y, b.z, 'leaf'); } else if (k === 'pin') { S.pin(); toast('깃대를 맞혔어요!', 1200); } else if (k === 'lip') { S.lip(); toast('컵을 돌아 나왔어요', 1300); } else if (k === 'in') { $('toast').classList.remove('on'); S.cup(); W.burst(b.x, b.y + .15, b.z, 'cup'); } }
function tickBall(dt) {
  const b = G.ball; if (G.hit > 0) { G.hit -= dt; dt *= .06; } G.acc += dt; G.swingT += dt; W.golfer.lag = false; const put = club().putter, u = Math.min(1, G.swingT / (put ? .5 : .85)); W.golfer.pose((put ? u : 1 - (1 - u) ** 2.2) * (put ? .8 : 1), put ? .3 + .7 * b.p : .55 + .45 * b.p);
  while (G.acc >= C.DT && b.mode !== 'stop' && b.mode !== 'in') { C.step(b, G.hole, G.hole.wind, ev, true); G.acc -= C.DT; G.k = (G.k || 0) + 1; if (G.k % 6 === 0) { G.path.push([b.x, b.z]); if (!put) { G.trail.push([b.x, b.y, b.z]); } } }
  if (!put) { const n = G.trail.length, q = G.trail.slice(-255); q.forEach((p, i) => { p[3] = Math.min(1, i / 60 + .08); }); W.trail.set(q); if (G.pf && b.mode === 'fly' && (G.sT = (G.sT || 0) + dt) > .016) { G.sT = 0; FX.trail(b.x, b.y, b.z, G.combo); } } else if (G.pf && b.mode === 'roll' && (G.sT = (G.sT || 0) + dt) > .05) { G.sT = 0; FX.star(b.x, b.y + .02, b.z, { c: 0xffe08a, y: .35, l: .6, s: .05, g: .3 }); }
  G.carry = Math.hypot(b.x - G.prev.x, b.z - G.prev.z); const f = $('fly'); f.firstElementChild.textContent = G.carry < 10 ? G.carry.toFixed(1) + 'm' : Math.round(G.carry) + 'm'; f.lastElementChild.textContent = b.mode === 'fly' && !put ? `높이 ${Math.max(0, b.y - b.y0).toFixed(0)}m` : `핀까지 ${dist(Math.hypot(b.x - G.hole.pin.x, b.z - G.hole.pin.z))}`;
  if (b.mode === 'stop' || b.mode === 'in') { G.state = 'rest'; G.wait = b.mode === 'in' ? 1.5 : b.end === 'rest' ? .9 : 1.5; afterShot(); }
}
const dist = d => d < 10 ? d.toFixed(1) + 'm' : Math.round(d) + 'm';
function afterShot() {
  const b = G.ball, h = G.hole; G.next = null;
  if (G.round.mode === 'q') { if (b.mode === 'in') FX.cup(b.x, h.pin.y, b.z, 0); return qShot(b.mode === 'in', Math.hypot(G.prev.x - h.pin.x, G.prev.z - h.pin.z)); }
  if (b.mode === 'in') { const d = G.strokes - h.par; FX.cup(b.x, h.pin.y, b.z, d <= -2 || G.strokes === 1 ? 2 : d === -1 ? 1 : 0); const far = Math.hypot(G.prev.x - h.pin.x, G.prev.z - h.pin.z), put = club().putter; if (G.round.mode !== 'p') { if (put && far > 6) GO.got('putt'); if (!put && G.strokes > 1) GO.got('chip'); if (d <= -1) GO.got('birdie'); if (d <= -2 || G.strokes === 1) GO.got('eagle'); }
    const show = G.strokes === 1 ? '홀인원' : d <= -2 ? NAMES[Math.max(-3, d)] : !put ? '칩인' : far >= 6 ? `${far.toFixed(1)}m 퍼트` : ''; G.next = show && G.round.mode !== 'b' ? () => replay(show) : finish; return; }
  if (b.end === 'water') { G.strokes++; G.pos = C.dropPoint(h, G.path, G.prev); toast('물에 빠졌어요 · 벌타 1', 1900); S.bad(); W.golfer.mood(3, 2.5); }
  else if (b.end === 'ob') { G.strokes++; toast('코스 밖(OB) · 벌타 1, 제자리에서 다시', 2100); S.bad(); W.golfer.mood(3, 2.5); }
  else { const from = G.prev.sf, sf = h.surface(b.x, b.z); G.pos = { x: b.x, z: b.z }; if (from === 'tee' && h.par > 3) { G.stats.fwN++; if (sf === 'fairway' || sf === 'green') G.stats.fw++; } if (from === 'tee' && h.par > 3) { G.stats.long = Math.max(G.stats.long, Math.round(G.carry)); if (G.carry >= 235 && G.round.mode !== 'p') GO.got('long'); }
    if (sf === 'green' && from !== 'green') { if (G.strokes <= h.par - 2) G.stats.gir++; const d = pinD(); toast(d < 3 ? `핀에 붙였어요 · ${dist(d)}` : `그린에 올렸어요 · ${dist(d)}`, 1500); if (d < 3) S.clap(50); } }
  G.pos = GolfLog.snapPos(G.pos); saveRound(); BT.rest(); G.next = G.strokes >= h.par + 8 ? finish : () => ready();
}
const NAMES = { '-3': '앨버트로스', '-2': '이글', '-1': '버디', 0: '파', 1: '보기', 2: '더블 보기', 3: '트리플 보기' };
const mark = d => d <= -2 ? 'b2' : d === -1 ? 'b1' : d === 0 ? '' : d === 1 ? 'o1' : 'o2';
function finish() {
  const h = G.hole, inn = G.ball && G.ball.mode === 'in', max = h.par + 8, n = inn ? Math.min(G.strokes, max) : max, d = n - h.par, putts = G.putts; G.scores[G.ix] = n; G.stats.putts += G.putts; G.state = 'done'; const last = G.ix === G.round.pars.length - 1; const t = !inn ? '여기까지' : n === 1 ? '홀인원!' : NAMES[d] || diffText(d);
  if (d < 0 || n === 1) { S.dip(1.8); S.birdie(d <= -2 || n === 1 ? 2 : 1); S.clap(110); } else if (d === 0) { S.par(); S.clap(40); } else if (d === 1) S.clap(16); else S.bad();
  G.cheer = d <= 0 ? 1 : 0; G.ct = 0; W.golfer.mood(d <= 0 ? 2 : d >= 2 ? 3 : 0, 30, false); if (d < 0) W.golfer.hopT = 1.7;
  if (G.round.mode === 'b') { layout(); BT.holeDone(); return; }
  if (G.round.mode === 'p') { store.set('learned', 1); G.co = null; layout(); open(`<header><h2>연습 끝!</h2><p>${n}타 만에 넣었어요</p></header><main class="res"><p>스윙은 <b>시작 → 힘 → 흰 칸</b>, 세 번 누르기. 보통 난이도에서는 과녁에 바람이 빠져 있으니 바람 부는 만큼 옮겨 치세요.</p><div class="btns"><button class="btn" data-a="learn">한 번 더</button><button class="btn" data-a="title">처음으로</button><button class="btn main" data-a="new3">3홀 라운드</button></div></main>`, 'side'); return; }
  RV.score(G.ix);   // 컴퓨터가 아직 계산 중이면 이 홀을 마저 끝냄(저장에 담기게)
  if (last) record(); else { G.ix++; G.strokes = 0; G.putts = 0; const nh = G.pos; G.pos = null; saveNext(); G.ix--; G.pos = nh; }
  layout(); news(); open(`<header><h2>${G.ix + 1}번 홀</h2><p>파 ${h.par} · ${h.L}m · 퍼트 ${putts}번</p></header><main class="res"><div class="big"><span class="m ${mark(d)}" style="color:${d < 0 ? 'var(--flag)' : 'var(--ink)'}">${n}</span><div><b>${t}</b><span>${inn ? '' : '파보다 8타 많으면 그 홀은 끝나요 · '}합계 ${diffText(sumDiff())}</span></div></div>${rvLine()}${cardHtml()}<div class="btns"><button class="btn main" data-a="${last ? 'result' : 'next'}">${last ? '결과 보기' : '다음 홀'}</button></div></main>`, 'side');
}
/* 상대와 비교 한 줄 */
function rvLine() { if (!RV.on) return ''; const n = G.ix + 1, a = RV.score(G.ix), d = sumDiff() - RV.total(n); return `<p class="vs"><b>${esc(RV.on.n)}</b> 이번 홀 ${a}타 · 합계 ${diffText(RV.total(n))} <em>${d < 0 ? `${-d}타 앞서요` : d > 0 ? `${d}타 뒤져요` : '같아요'}</em></p>`; }
/* 새로 달성한 도전 과제 알림 */
function news() { const a = GO.take(); if (a.length) setTimeout(() => { const m = document.querySelector('#layer .sheet main'); if (!m) return; const e = document.createElement('p'); e.className = 'news'; e.textContent = `도전 달성: ${a.map(x => x.n).join(', ')} · 새 색이 열렸어요`; m.prepend(e); S.good(); }, 300); }
/* ── 멋진 샷 다시보기: 같은 샷을 다시 계산해(결과가 늘 같음) 핀 쪽 카메라로 보여 줌 ── */
function replay(name) {
  const r = G.rp, old = G.ball; G.state = 'replay'; const b = C.shoot(G.hole, r.pos, r.aim, r.c, r.p, r.o); G.ry = { t: -1, b, old, acc: 0, k: 0, end: 0, put: !!r.c.putter, tr: [] }; G.ball = b; G.snap = true; G.hit = 0; W.trail.set([]); W.golfer.place(r.pos.x, G.hole.height(r.pos.x, r.pos.z), r.pos.z, r.aim); W.golfer.setClub(r.c.id); W.golfer.g.visible = true; const e = $('rep'); e.firstElementChild.textContent = name; e.hidden = false; $('toast').classList.remove('on'); layout();
}
function replayEnd() { if (G.state !== 'replay') return; G.ball = G.ry.old; G.ry = null; $('rep').hidden = true; W.trail.set([]); finish(); }
function tickReplay(dt) {
  const y = G.ry, r = G.rp, b = y.b, P = G.hole.pin; if (b.mode === 'in' || b.mode === 'stop') { y.end += dt; if (y.end > 1.4) replayEnd(); return; }
  const d = Math.hypot(b.x - P.x, b.z - P.z), rate = y.t < .5 ? 1 : d < (y.put ? 1.2 : 5) ? .45 : y.put ? 1 : 1.5; y.t += dt * rate; const g = W.golfer;
  if (y.t < 0) { g.lag = y.t > -.32; g.pose(y.t < -.32 ? -Math.min(1, (y.t + 1) / .68) * (y.put ? 1 : r.p > .3 ? 1 : .5) : y.t / .32 * (y.put ? 1 : r.p > .3 ? 1 : .5), y.put ? clamp(r.p, .2, 1) : 1); return; }
  if (!y.hit) { y.hit = 1; if (y.put) S.putt(r.p); else if (r.c.id === '1W' || r.c.id === '3W') S.wood(.9); else S.iron(.8); }
  g.lag = false; const u = Math.min(1, y.t / (y.put ? .5 : .85)); g.pose((y.put ? u : 1 - (1 - u) ** 2.2) * (y.put ? .8 : 1), y.put ? .3 + .7 * r.p : .55 + .45 * r.p); y.acc += dt * rate;
  while (y.acc >= C.DT && b.mode !== 'stop' && b.mode !== 'in') { C.step(b, G.hole, G.hole.wind, ev, true); y.acc -= C.DT; if (++y.k % 6 === 0 && !y.put) y.tr.push([b.x, b.y, b.z]); }
  if (y.tr.length) { const q = y.tr.slice(-200); q.forEach((p, i) => { p[3] = Math.min(1, i / 50 + .08); }); W.trail.set(q); } if (b.mode === 'in') { FX.cup(b.x, P.y, b.z, 1); S.clap(60); }
}
function replayCam() {   // 치는 동안은 앞에서, 날아오면 핀 뒤에서
  const y = G.ry, r = G.rp, h = G.hole, P = h.pin, b = y.b, s = Math.sin(r.aim), c = Math.cos(r.aim); let dx = r.pos.x - P.x, dz = r.pos.z - P.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  if (y.t < .55 && !y.put) { camTo.set(r.pos.x + s * 3.6 + c * 2.6, 0, r.pos.z - c * 3.6 + s * 2.6); camTo.y = h.height(camTo.x, camTo.z) + 1.3; lookTo.set(r.pos.x - c * .4, h.height(r.pos.x, r.pos.z) + .95, r.pos.z - s * .4); y.cut = 0; return 1 - Math.exp(-6 * .016); }
  const port = innerHeight > innerWidth, o = y.put ? (port ? 2.6 : 1.7) : 5.5, e = y.put ? (port ? 1 : .75) : 2; camTo.set(P.x - dx * o - dz * o * .45, 0, P.z - dz * o + dx * o * .45); camTo.y = Math.max(h.height(camTo.x, camTo.z) + e, P.y + e); lookTo.set(b.x, b.y, b.z); if (y.put) lookTo.lerp(V.set(P.x, P.y, P.z), port ? .7 : .45); if (!y.cut) { y.cut = 1; return 1; } return .25;
}
function saveNext() { const r = G.round; store.set('save', { seed: r.seed, n: r.pars.length, mode: r.mode, level: r.level, ix: G.ix, scores: G.scores, stats: G.stats, strokes: 0, putts: 0, pos: null, log: logText(), rv: RV.pack() }); }
function record() { G.sent = false; GO.got('round'); if (G.round.level === 2) GO.got('pro'); if (sumDiff() < 0) GO.got('under'); GO.count('tour', G.round.theme); BK.add(G.round, G.scores, G.stats); if (G.round.mode === 'd' && BK.daily(G.round.seed).n >= 3) GO.got('days'); if (RV.on) { const n = G.round.pars.length; G.vs = sumDiff() - RV.total(n); if (G.vs < 0) GO.got(RV.on.kind === 'ghost' ? 'ghost' : RV.on.lv === 2 ? 'cpu' : ''); } else G.vs = null; store.del('save'); const r = G.round, d = sumDiff(), L = store.get('rec', []), e = { d, t: G.scores.reduce((a, b) => a + b, 0), n: r.pars.length, seed: r.seed, lv: r.level, mode: r.mode, day: today() }; L.push(e); const same = L.filter(x => x.n === e.n && x.lv === e.lv); G.newBest = same.length > 1 && same.every(x => x === e || x.d > e.d); L.sort((a, b) => a.d - b.d); store.set('rec', L.slice(0, 60)); }
function result() { const r = G.round, d = sumDiff(), s = G.stats, v = RV.on; open(`<header><h2>${v ? (G.vs < 0 ? `${esc(v.n)}에게 이겼어요!` : G.vs > 0 ? `${esc(v.n)}에게 졌어요` : '비겼어요') : C.THEMES[r.theme].name}</h2><p>코스 번호 ${r.seed} · ${LV[r.level]}</p></header><main class="res"><div class="big"><div><b style="font-size:46px">${diffText(d)}</b><span>${G.scores.reduce((a, b) => a + b, 0)}타${G.newBest ? ' · 내 최고 기록!' : ''}</span></div></div>${rvLine()}${cardHtml()}<p class="note">가장 긴 티샷 ${s.long}m · 퍼트 ${s.putts}번 · 페어웨이 안착 ${s.fw}/${s.fwN} · 제때 그린에 올린 홀 ${s.gir}/${r.pars.length} · 퍼펙트 ${s.pf || 0}번</p>${rankBox()}<div class="btns"><button class="btn" data-a="share">공유</button><button class="btn" data-a="again">다시 치기</button><button class="btn main" data-a="title">처음으로</button></div></main>`, 'side'); if (d <= 0) { S.dip(1.8); S.birdie(d < 0 ? 2 : 1); } loadRank(curBoard()); }
function cardHtml() { const p = G.round.pars, row = (t, f, s, c) => `<tr class="${c || ''}"><th>${t}</th>${p.map(f).join('')}<td class="sum">${s}</td></tr>`; return `<div class="scroll"><table>${row('홀', (x, i) => `<td>${i + 1}</td>`, '합')}${row('파', x => `<td>${x}</td>`, p.reduce((a, b) => a + b))}${row('타수', (x, i) => { const s = G.scores[i]; return `<td>${s ? `<span class="m ${mark(s - x)}">${s}</span>` : ''}</td>`; }, G.scores.reduce((a, b) => a + b, 0) || '', 'sc')}</table></div>`; }

/* ── 표시 ── */
const LV = ['쉬움', '보통', '프로']; let toastT;
function toast(t, ms) { if (G.round && G.round.mode === 'p') return; const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms || 1500); }
function layout() { const st = G.state, tourOn = G.cam === 'tour'; $('deck').classList.toggle('off', !(st === 'aim' || st === 'meter') || tourOn); $('fly').hidden = st !== 'fly' && st !== 'rest'; $('tour').hidden = !tourOn; $('bView').classList.toggle('on', tourOn); $('hud').classList.toggle('done', st === 'done'); }
function hud() {
  if (!G.round || !G.hole) return; const c = club(), d = pinD(), l = lie(); $('hNo').textContent = `${G.ix + 1}번 홀`; $('hPar').textContent = `파 ${G.hole.par} · ${G.hole.L}m`; $('hStroke').textContent = G.strokes; $('hTotal').textContent = diffText(sumDiff()); const f = C.LIE[l]; $('hLie').textContent = f ? f.n : '';
  const q = G.round.mode === 'q', dt = $('card').querySelectorAll('dt'); if (G._lab !== q) { G._lab = q; (q ? ['성공', '기회', '거리'] : ['타수', '합계', '놓인 곳']).forEach((t, i) => { dt[i].textContent = t; }); } if (q) { $('hNo').textContent = '퍼팅 도전'; $('hPar').textContent = `최고 ${(store.get('putt') || {}).b || 0}번`; $('hStroke').textContent = G.q.n; $('hTotal').textContent = G.q.life; $('hLie').textContent = dist(d); }
  $('wV').textContent = G.hole.wind.v.toFixed(1); const n = $('cNow'); n.firstElementChild.textContent = c.name.length > 5 ? c.id.replace('I', '번 아이언').replace('4H', '하이브리드').replace('PW', '피칭').replace('SW', '샌드') : c.name; n.lastElementChild.textContent = c.putter ? `최대 ${G.range}m` : `${fullDist()}m`;
  $('spin').classList.toggle('off', !!c.putter); const i = $('spin').firstElementChild; i.style.transform = `translate(${-G.curve * 17}px,${G.spin * 17}px)`; hint();
}
function hint() { const m = G.m, h = $('mHint'), b = $('shot').firstElementChild; if (!m) { h.textContent = touch ? '화면을 밀어 조준 · 단추로 스윙' : '끌거나 ← → 조준 · Space 스윙'; b.textContent = club().putter ? '퍼트' : '스윙'; } else if (!m.power) { h.textContent = '원하는 힘에서 누르기'; b.textContent = '힘'; } else { h.textContent = m.auto ? '' : '흰 칸에서 누르기'; b.textContent = '임팩트'; } const full = fullDist(), p = m ? (m.power || Math.max(0, m.v)) : G.want || 1; $('mDist').textContent = dist(full * Math.min(p, 1.05)); }
const mc = $('meter'), mg = mc.getContext('2d'), mp = $('map'), pg = mp.getContext('2d'); let mapBg, mapK;
function drawMeter() {
  const r = Math.min(devicePixelRatio || 1, 2), w = mc.clientWidth, h = mc.clientHeight; if (!w) return; if (mc.width !== Math.round(w * r) || mc.height !== Math.round(h * r)) { mc.width = Math.round(w * r); mc.height = Math.round(h * r); } const g = mg; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
  const X = v => w * (.16 + v * .79), y = 3, bh = h - 21, full = fullDist(), m = G.m; g.fillStyle = '#d9d0b4'; g.fillRect(0, y, w, bh); g.fillStyle = '#c3b893'; g.fillRect(0, y, X(0), bh);
  const v = m ? m.v : 0, pw = m && m.power; if (m) { g.fillStyle = pw ? '#8fae7e' : '#2f6b46'; g.fillRect(X(0), y, X(pw || Math.max(0, v)) - X(0), bh); }
  if (G.round && G.round.level > 0) { g.fillStyle = '#fff'; g.fillRect(X(-.05), y, X(.05) - X(-.05), bh); g.fillStyle = '#f2b632'; g.fillRect(X(-PF), y, X(PF) - X(-PF), bh); }
  g.fillStyle = '#5d6a5c'; g.font = '13px "Malgun Gothic",sans-serif'; g.textAlign = 'center'; for (let i = 1; i <= 4; i++) { const x = X(i / 4); g.fillRect(x - .5, y + bh - 7, 1, 7); g.fillText(Math.round(full * i / 4 * 10) / 10 >= 10 ? Math.round(full * i / 4) : +(full * i / 4).toFixed(1), x, h - 3); }
  const d = pinD() / full; G.goal = d <= 1.04 ? Math.max(.06, d) : 1; if (G.round && G.round.level === 0 && !pw) { g.fillStyle = '#f2b632'; g.fillRect(X(G.goal - .022), y, X(G.goal + .022) - X(G.goal - .022), bh); } if (d <= 1.04) { const x = X(d); g.fillStyle = '#d2402a'; g.fillRect(x - 1, y, 2, bh); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y + 5); g.lineTo(x, y + 10); g.fill(); }
  /* 지난번 같은 클럽으로 친 힘: 아래쪽 파란 세모 */
  const lp = G.last && G.last[club().id + (club().putter ? G.range : '')]; if (lp) { const x = X(Math.min(lp, 1.05)); g.fillStyle = '#2b62b8'; g.fillRect(x - 1, y, 2, bh); g.beginPath(); g.moveTo(x, y + bh - 9); g.lineTo(x + 7, y + bh + 1); g.lineTo(x - 7, y + bh + 1); g.fill(); }
  if (m) { g.fillStyle = '#1c2f25'; g.fillRect(X(v) - 2, 0, 4, bh + 6); }
}
function drawMap() {
  const h = G.hole, l = h.line; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; l.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }); x0 -= 42; x1 += 42; z0 -= 30; z1 += 20; const small = innerHeight < 480, maxH = small ? 108 : innerHeight < 620 ? 128 : innerWidth < 760 ? 190 : Math.min(290, innerHeight * .36), maxW = small ? 96 : innerWidth < 760 ? 104 : 150, k = Math.min(maxH / (z1 - z0), maxW / (x1 - x0)), w = Math.round((x1 - x0) * k), H = Math.round((z1 - z0) * k), r = 2;
  mapK = { x0, z0, k, w, H }; mp.width = w * r; mp.height = H * r; mp.style.width = w + 'px'; mp.style.height = H + 'px'; mapBg = document.createElement('canvas'); mapBg.width = w * r; mapBg.height = H * r; const g = mapBg.getContext('2d'), im = g.createImageData(w * r, H * r), K = GolfLook[C.THEMES[h.theme].id], hex = c => [c >> 16, c >> 8 & 255, c & 255], cc = { water: [70, 122, 142], green: [160, 205, 116], bunker: [240, 228, 190], fairway: hex(K.fw), tee: hex(K.fw), rough: hex(K.ro), deep: hex(K.dp).map(v => v * .88), ob: hex(K.dp).map(v => v * .6) };
  for (let j = 0; j < H * r; j++) for (let i = 0; i < w * r; i++) { const c = cc[h.surface(x0 + i / r / k, z0 + j / r / k)], o = (j * w * r + i) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255; } g.putImageData(im, 0, 0); g.fillStyle = '#0003'; h.trees.forEach(t => { g.beginPath(); g.arc((t.x - x0) * k * r, (t.z - z0) * k * r, 2.6 * k * r, 0, TAU); g.fill(); });
}
function tickMap() { if (!mapK) return; const g = pg, M = mapK, r = 2, h = G.hole, P = (x, z) => [(x - M.x0) * M.k * r, (z - M.z0) * M.k * r]; g.drawImage(mapBg, 0, 0); const b = G.ball && G.state !== 'aim' && G.state !== 'meter' ? G.ball : G.pos; if (!b) return; const q = P(b.x, b.z), p = P(h.pin.x, h.pin.z);
  BT.map(P, g); RV.map(P, g);
  if (G.state === 'aim' || G.state === 'meter') { const d = Math.min(fullDist(), 230), e = G.land ? P(G.land.x, G.land.z) : P(b.x + Math.sin(G.aim) * d, b.z - Math.cos(G.aim) * d); g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(...q); g.lineTo(...e); g.stroke(); g.setLineDash([]); g.lineWidth = 3; g.beginPath(); g.arc(e[0], e[1], 7, 0, TAU); g.stroke(); }
  g.strokeStyle = '#1c2f25'; g.lineWidth = 3; g.beginPath(); g.moveTo(...p); g.lineTo(p[0], p[1] - 20); g.stroke(); g.fillStyle = '#d2402a'; g.beginPath(); g.moveTo(p[0], p[1] - 21); g.lineTo(p[0] + 13, p[1] - 15); g.lineTo(p[0], p[1] - 9); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#1c2f25'; g.beginPath(); g.arc(q[0], q[1], 6, 0, TAU); g.fill(); g.stroke(); }
function pinTag() { const e = $('pinTag'), h = G.hole, show = h && G.round && $('layer').hidden && G.state !== 'title' && (G.state !== 'intro'); if (!show) { e.style.opacity = 0; return; } const d3 = W.cam.position.distanceTo(W.flag.position); V.copy(W.flag.position); V.y += 2.25 * W.flag.scale.x; V.project(W.cam); if (V.z > 1 || Math.abs(V.x) > 1.05 || Math.abs(V.y) > 1 || d3 < 3.5) { e.style.opacity = 0; return; }
  const b = G.ball && G.state !== 'aim' && G.state !== 'meter' ? G.ball : G.pos, d = Math.hypot(b.x - h.pin.x, b.z - h.pin.z), dy = h.pin.y - h.height(b.x, b.z), hs = d < 25 ? (Math.abs(dy) < .04 ? '' : dy > 0 ? ` ▲${(dy * 100).toFixed(0)}cm` : ` ▼${(-dy * 100).toFixed(0)}cm`) : Math.abs(dy) < 1 ? '' : dy > 0 ? ` ▲${dy.toFixed(0)}m` : ` ▼${(-dy).toFixed(0)}m`; e.firstElementChild.textContent = dist(d) + hs; e.style.opacity = 1; let y = (1 - V.y) / 2 * innerHeight; const x = (V.x + 1) / 2 * innerWidth;
  if (G.land && W.ring.visible && !club().putter) { V2.copy(W.ring.position).project(W.cam); const X = (V2.x + 1) / 2 * innerWidth, Y = (1 - V2.y) / 2 * innerHeight, R = innerHeight * .021 + 5; if (V2.z < 1 && Math.abs(X - x) < 85 && Y + R > y - 40 && Y - R < y) y = Y - R; }   // 착지 표적을 가리지 않게 위로 비켜 줌
  e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }

/* ── 카메라 ── */
const look = new THREE.Vector3(), camTo = new THREE.Vector3(), lookTo = new THREE.Vector3();
function camera(dt) {
  const h = G.hole, cam = W.cam, port = innerHeight > innerWidth; let k = 1 - Math.exp(-dt * 5), fov = port ? 62 : 48; if (!h) return;
  if (G.state === 'title' || G.state === 'done') { G.ct = (G.ct || 0) + dt; const g = W.golfer.g, f = g.rotation.y + Math.sin(G.t * .23) * .32 + (G.state === 'done' ? -.25 : 0), q = Math.min(1, G.ct / .35), hop = G.cheer ? sstep(0, 1, q) * (G.state === 'title' ? sstep(2.2, 1.7, G.ct) : 1) : 0; W.golfer.stand(Math.round(hop * 60) / 60, Math.round(Math.sin(G.t * .9) * 40) / 40);
    const el = document.querySelector('#layer .sheet'), R = el && el.getBoundingClientRect(), H = innerHeight, free = R && port ? clamp(R.top / H, .3, 1) : .94, d = Math.min(8, 1.06 / (Math.tan(fov * Math.PI / 360) * free)); G.ox = R ? (port ? 0 : -Math.max(0, Math.min(R.right, innerWidth - 150)) / 2) : 0; G.oy = R && port ? (H - R.top) / 2 : 0;
    const cy = g.position.y + .98 + hop * .06; camTo.set(g.position.x + Math.sin(f) * d, 0, g.position.z + Math.cos(f) * d); camTo.y = Math.max(cy + .12, h.height(camTo.x, camTo.z) + .5); lookTo.set(g.position.x, cy, g.position.z); k = G.snap ? 1 : 1 - Math.exp(-dt * 3.2); }
  else if (G.state === 'intro') { G.introT += dt; const u = clamp(G.introT / 4.6, 0, 1), e = u * u * (3 - 2 * u), s = h.len * (1 - e) - 26, p = h.at(s), f = h.at(Math.min(h.len, s + 45)), y = Math.max(h.height(p.x, p.z), 0); camTo.set(p.x - (s < 0 ? 0 : 0), y + lerp(12, 20, Math.sin(u * 3.14)) - 0, p.z + (s < 0 ? -s : 0)); lookTo.set(f.x, Math.max(0, h.height(f.x, f.z)) + 1, f.z); k = G.introT < .1 ? 1 : 1 - Math.exp(-dt * 6); if (u >= 1) { G.state = 'aim'; G.snap = false; layout(); } }
  else if (G.state === 'replay') k = replayCam();
  else if (G.cam === 'tour') { const o = G.orbit, r = Math.cos(o.pitch) * o.d; camTo.set(o.x + Math.sin(o.yaw) * r, 0, o.z + Math.cos(o.yaw) * r); const gy = Math.max(0, h.height(o.x, o.z)); camTo.y = Math.max(gy + Math.sin(o.pitch) * o.d, Math.max(0, h.height(camTo.x, camTo.z)) + 1.5); lookTo.set(o.x, gy, o.z); k = 1 - Math.exp(-dt * 7); }
  else if (G.state === 'aim' || G.state === 'meter') { const put = club().putter, s = Math.sin(G.aim), c = Math.cos(G.aim), d = put ? (port ? 4.3 : 3.7) : port ? 6.9 : 5.4, side = port ? (put ? -.2 : -.42) : put ? .5 : .45, sh = port ? side : 0, y = h.height(G.pos.x, G.pos.z); camTo.set(G.pos.x - s * d + c * side, 0, G.pos.z + c * d + s * side); camTo.y = Math.max(y + (put ? 1.8 : port ? 1.8 : 2.1), h.height(camTo.x, camTo.z) + .9); const f = put ? clamp(pinD() * .55, 2, 10) : 30, up = h.height(G.pos.x + s * f, G.pos.z - c * f); lookTo.set(G.pos.x + s * f + c * sh, put ? Math.min(y, up) : lerp(y, Math.max(up, 0), .5) + (port ? .4 : -1.4), G.pos.z - c * f + s * sh); }
  else { const b = G.ball; if (!b) return; G.camT += dt; const p = G.prev, put = G.cam === 'putt';
    if (put) { const s = Math.sin(G.aim), c = Math.cos(G.aim), d = 2.6; camTo.set(b.x - s * d + c * .3, 0, b.z + c * d + s * .3); camTo.y = h.height(camTo.x, camTo.z) + 1.35; lookTo.set(b.x + s * .8, b.y, b.z - c * .8); k = 1 - Math.exp(-dt * 3); }
    else if (G.camT < .75) { camTo.copy(cam.position); lookTo.set(b.x, b.y, b.z); k = 1 - Math.exp(-dt * 9); }
    else { let vx = b.x - p.x, vz = b.z - p.z; const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l; const low = b.landed || b.mode !== 'fly', d = low ? 7 : 13; camTo.set(b.x - vx * d + vz * 1.5, 0, b.z - vz * d - vx * 1.5); camTo.y = Math.max(b.y + (low ? 2.6 : 3.4), Math.max(0, h.height(camTo.x, camTo.z)) + 1.6); lookTo.set(b.x, b.y, b.z); k = 1 - Math.exp(-dt * (low ? 2.6 : 3.4)); } }
  if (G.snap) { k = 1; G.snap = false; } cam.position.lerp(camTo, k); look.lerp(lookTo, Math.min(1, k * 1.6)); const gy = Math.max(.35, h.height(cam.position.x, cam.position.z) + .5); if (cam.position.y < gy) cam.position.y = gy; cam.up.set(0, 1, 0); cam.lookAt(look); { const pose = G.state === 'title' || G.state === 'done', on = pose ? G.oy || 0 : G.state === 'aim' || G.state === 'meter' ? (G.cam === 'tour' ? 0 : $('deck').offsetHeight * (port ? .55 : .5)) : 0, ox = pose ? G.ox || 0 : 0; G.vx = Math.abs((G.vx || 0) - ox) < .5 ? ox : lerp(G.vx || 0, ox, G.snap0 ? 1 : 1 - Math.exp(-dt * 5)); G.vo = Math.abs((G.vo || 0) - on) < .5 ? on : lerp(G.vo || 0, on, 1 - Math.exp(-dt * 5)); const key = [innerWidth, innerHeight, Math.round(G.vo), Math.round(G.vx)].join(); if (key !== G.voK) { G.voK = key; if (G.vo || G.vx) cam.setViewOffset(innerWidth, innerHeight, G.vx, G.vo, innerWidth, innerHeight); else cam.clearViewOffset(); } } if (G.punch > 0) { G.punch = Math.max(0, G.punch - dt * 2.4); fov -= 7 * Math.sin(Math.min(1, G.punch * 1.6) * Math.PI / 2) ** 2; } if (Math.abs(cam.fov - fov) > .1) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
}
function tour(on, f) { if (on) { if (G.state === 'intro') G.state = 'aim'; if (G.state !== 'aim') return; G.cam = 'tour'; const h = G.hole, o = G.orbit; if (f === 'tee') { const p = h.at(30); o.x = p.x; o.z = p.z; o.d = 80; } else if (f === 'ball') { o.x = G.pos.x; o.z = G.pos.z; o.d = 45; } else { o.x = h.pin.x; o.z = h.pin.z; o.d = 42; } o.yaw = Math.atan2(G.pos.x - h.pin.x, G.pos.z - h.pin.z); o.pitch = .55; } else { G.cam = 'address'; } layout(); }

/* ── 입력 ── */
const keys = {}, ptr = new Map(); let pinch = 0;
const cv = $('view'); cv.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; if (G.state === 'intro' || G.state === 'replay') press(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; const o = G.orbit;
  if (G.cam === 'tour' && G.state === 'aim') { if (ptr.size >= 2) { const a = [...ptr.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) o.d = clamp(o.d * pinch / d, 8, 320); pinch = d; pan(dx / 2, dy / 2); } else if (e.buttons & 2 || e.shiftKey) pan(dx, dy); else { o.yaw -= dx * .006; o.pitch = clamp(o.pitch + dy * .005, .08, 1.45); } return; }
  if (G.state === 'aim' && ptr.size === 1) { G.aim = wrap(G.aim + dx * (club().putter ? .0011 : .0019)); preview(); } });
function pan(dx, dy) { const o = G.orbit, k = o.d * .0016, s = Math.sin(o.yaw), c = Math.cos(o.yaw); o.x = clamp(o.x - (c * dx + s * dy) * k, -170, 170); o.z = clamp(o.z + (s * dx - c * dy) * k, G.hole.minZ + 10, G.hole.maxZ - 10); }
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { ptr.delete(e.pointerId); pinch = 0; }); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); if (G.cam === 'tour') G.orbit.d = clamp(G.orbit.d * Math.exp(e.deltaY * .001), 8, 320); else if (G.state === 'aim') setClub(G.club + Math.sign(e.deltaY)); }, { passive: false });
$('deck').addEventListener('contextmenu', e => e.preventDefault());
$('shot').addEventListener('pointerdown', e => { e.preventDefault(); if (e.button > 0) return; unlock(); press(); });
const tap = (id, f) => $(id).addEventListener('click', e => { unlock(); e.currentTarget.blur(); f(); });
tap('cPrev', () => G.state === 'aim' && setClub(G.club - 1)); tap('cNext', () => G.state === 'aim' && setClub(G.club + 1)); tap('cNow', () => G.state === 'aim' && clubMenu()); tap('spin', () => G.state === 'aim' && !club().putter && spinMenu()); tap('bView', () => tour(G.cam !== 'tour')); tap('bMenu', () => pause());
$('tour').addEventListener('click', e => { const f = e.target.dataset.f; if (f) f === 'back' ? tour(false) : tour(true, f); });
$('mapBox').addEventListener('pointerdown', e => { if (G.state !== 'aim' || G.cam === 'tour') return; const r = mp.getBoundingClientRect(), M = mapK, x = M.x0 + (e.clientX - r.left) / M.k, z = M.z0 + (e.clientY - r.top) / M.k; if (Math.hypot(x - G.pos.x, z - G.pos.z) < 1) return; G.aim = Math.atan2(x - G.pos.x, -(z - G.pos.z)); S.tick(); preview(); });
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') { if (e.key === 'Enter') act(e.target.id === 'nickIn' ? 'send' : e.target.id === 'btName' ? 'b:name' : 'seedgo'); return; } if (e.ctrlKey || e.altKey || e.metaKey) return; const c = e.code; if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(c) && $('layer').hidden) e.preventDefault(); if (e.repeat) return; keys[c] = 1; unlock();
  if (c === 'Escape') { if (!$('layer').hidden) { if (G.closable) closeLayer(); } else if (G.cam === 'tour') tour(false); else pause(); return; } if (!$('layer').hidden) { if ((c === 'Space' || c === 'Enter') && e.target.tagName !== 'BUTTON') { const m = document.querySelector('#layer .main'); if (m) { e.preventDefault(); m.click(); } } return; }
  if (c === 'Space') press(); else if (G.state === 'aim') { if (c === 'ArrowUp' && G.cam !== 'tour') setClub(G.club - 1); else if (c === 'ArrowDown' && G.cam !== 'tour') setClub(G.club + 1); else if (c === 'KeyF') { aimDefault(); preview(); } else if (c === 'KeyV' || c === 'Tab') tour(G.cam !== 'tour'); else if (c === 'KeyQ') { G.curve = clamp(G.curve + .25, -1, 1); hud(); preview(); } else if (c === 'KeyE') { G.curve = clamp(G.curve - .25, -1, 1); hud(); preview(); } } });
addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; ptr.clear(); });
document.addEventListener('visibilitychange', () => { S.mute(document.hidden); last = 0; });
/* 소리는 첫 입력 뒤에만 켤 수 있음. 폰은 이때 전체화면도 함께 */
function unlock() { S.init(); S.vol(opt.vol); if (G.hole) S.wind(G.hole.wind.v); if (touch && opt.full && !document.fullscreenElement) { const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) try { const p = f.call(el, { navigationUI: 'hide' }); p && p.catch && p.catch(() => {}); } catch (e) {} } }
addEventListener('pointerup', unlock);

/* ── 창 ── */
function open(html, cls, closable) { S.open(); $('pf').className = ''; $('toast').classList.remove('on'); const l = $('layer'); l.className = cls || ''; l.innerHTML = `<div class="sheet">${closable ? '<button class="x" data-a="close" aria-label="닫기">×</button>' : ''}${html}</div>`; l.hidden = false; G.closable = !!closable; }
function closeLayer() { $('layer').hidden = true; $('layer').innerHTML = ''; }
const today = BK.today;   // 한국 날짜: 어느 나라에서 열어도 같은 오늘의 코스
/* ── 코스 보내기: 주소 뒤에 ?c=번호-홀수 (오늘의 코스는 ?c=d) ── */
const HOME = 'https://hunterkmyp.github.io/golf/';
function share() { const r = G.round, d = sumDiff(), dy = r.mode === 'd', wk = r.mode === 'w', lg = fullLog(), url = HOME + (dy ? '?c=d' : wk ? '?c=w' : `?c=${r.seed}-${r.pars.length}`) + (lg ? `#g=${r.seed}~${r.level}~${W.golfer.fit}~${encodeURIComponent(GolfName.show(store.get('nick', '') || '친구'))}~${lg}` : ''), text = `버디 브리즈 ${dy ? '오늘의 코스' : wk ? '주간 대회' : `${r.pars.length}홀 코스 ${r.seed}`} · ${G.scores.reduce((a, b) => a + b, 0)}타(${diffText(d)}) · ${LV[r.level]}. ${lg ? '내 고스트와 겨뤄 봐요!' : '같은 코스에서 겨뤄요!'}`, say = t => { const e = document.querySelector('[data-a=share]'); if (e) e.textContent = t; };
  const copy = () => navigator.clipboard ? navigator.clipboard.writeText(text + ' ' + url).then(() => say('복사했어요'), () => say('복사하지 못했어요')) : say('복사하지 못했어요');
  if (touch && navigator.share) navigator.share({ title: '버디 브리즈', text, url }).catch(e => { if (e.name !== 'AbortError') copy(); }); else copy(); }
function invited() { const q = new URLSearchParams(location.search).get('c') || '', m = /^(?:[dw]|([1-9]\d{0,5})-([39]))$/.exec(q), hs = location.hash; if (location.search || hs) try { history.replaceState(null, '', location.pathname); } catch (e) {} if (!m) return;
  const g = ghostIn(hs, m[1] ? +m[2] : q === 'w' ? 9 : 3, +m[1] || 0); if (g) return ghostAsk(g, g.seed === today() % 1000000 && q === 'd' ? 'd' : g.seed === BK.week() && q === 'w' ? 'w' : 's');
  G.inv = m[1] ? [+m[1], +m[2], 's'] : q === 'w' ? [-1, 9, 'w'] : [0, 3, 'd']; open(`<header><h2>친구가 보낸 코스</h2><p>${m[1] ? `코스 번호 ${m[1]} · ${m[2]}홀` : q === 'w' ? '주간 대회 · 9홀' : '오늘의 코스 · 3홀'} · ${LV[opt.level]}</p></header><main><p class="note">같은 코스에서 누가 더 적게 치는지 겨뤄 보세요.</p><div class="btns"><button class="btn" data-a="titlemenu">나중에</button><button class="btn main" data-a="invgo">시작</button></div></main>`, 'title'); }
/* 주소에 담긴 고스트 풀기: #g=번호~난이도~캐릭터~이름~기록. 모양이 조금이라도 틀리면 버림 */
function ghostIn(hs, holes, seed) { const m = /^#g=([1-9]\d{0,5})~([0-2])~([0-7])~([^~]{1,120})~([\w.-]{17,2600})$/.exec(hs); if (!m || (seed && +m[1] !== seed)) return null; let n; try { n = decodeURIComponent(m[4]).slice(0, 12); } catch (e) { return null; } const log = GolfLog.dec(m[5], holes); return log && { seed: +m[1], lv: +m[2], fit: +m[3], n: GolfName.show(n), log, h: holes, t: log.reduce((a, h) => a + h.s, 0) }; }
function ghostAsk(g, mode) { G.gh = [g, mode]; open(`<header><h2>${esc(g.n)}의 고스트</h2><p>코스 번호 ${g.seed} · ${g.h}홀 · ${LV[g.lv]}</p></header><main><div class="big"><div><b style="font-size:40px">${diffText(g.t - g.h * 4)}</b><span>${g.t}타</span></div></div><p class="note">이 기록을 친 그대로 옆에서 함께 칩니다. 더 적은 타수로 이겨 보세요.</p><div class="btns"><button class="btn" data-a="titlemenu">나중에</button><button class="btn main" data-a="ghgo">겨루기</button></div></main>`, 'title'); }
function ghostGo() { const [g, mode] = G.gh; busy(() => start(g.seed, g.h, mode, { kind: 'ghost', n: g.n, fit: g.fit, holes: g.log }, g.lv)); }
/* ── 컴퓨터 상대 ── */
let cpuH = 3;
function cpuMenu() { const t = ['공이 자주 빗나가요', '파를 지키는 편이에요', '버디를 자주 노려요']; open(`<header><h2>컴퓨터 대결</h2><p>인터넷 없이도 할 수 있어요</p></header><main><div class="seg">${[3, 9].map(n => `<button data-a="cpuh${n}" class="${cpuH === n ? 'on' : ''}">${n}홀</button>`).join('')}</div><div class="list" style="margin-top:10px">${GolfLog.SK.map((s, i) => `<button data-a="cpu${i}">${s.n}<span>${t[i]}</span></button>`).join('')}</div><div class="btns"><button class="btn main" data-a="titlemenu">뒤로</button></div></main>`, 'title'); }
function cpuGo(lv) { busy(() => { const s = rnd(), r = C.makeRound(s, cpuH), me = opt.fit >= 0 ? opt.fit : THEME_FIT[r.theme][s % 2], fit = (me + 1 + Math.floor(Math.random() * 7)) % 8; start(s, cpuH, 's', { kind: 'cpu', lv, fit, n: `${CAST[fit].name}(${GolfLog.SK[lv].n})` }); }); }
function roundMenu() { const rec = store.get('rec', []), b = n => { const r = rec.find(x => x.n === n && x.lv === opt.level); return r ? `최고 ${diffText(r.d)}` : '기록 없음'; }; open(`<header><h2>혼자 치기</h2><p>${LV[opt.level]}</p></header><main class="list"><button data-a="new3">3홀 라운드<span>${b(3)}</span></button><button data-a="new9">9홀 라운드<span>${b(9)}</span></button><button data-a="seed">코스 번호 넣기<span>친구와 같은 코스</span></button><button data-a="titlemenu">뒤로<span></span></button></main>`, 'title'); }
/* ── 내 기록 ── */
function bookMenu(msg) { open(BK.html(diffText, LV), 'title'); const f = $('bkFile'); if (msg) $('bkMsg').textContent = msg; f.onchange = () => { const x = f.files[0]; if (!x) return; if (x.size > 2e5) return bookMenu('버디 브리즈 기록 파일이 아니에요.'); x.text().then(t => { const ok = BK.merge(t); if (ok) { GO.load(); paintLook(); } bookMenu(ok ? '기록을 합쳤어요.' : '버디 브리즈 기록 파일이 아니에요.'); }, () => bookMenu('파일을 읽지 못했어요.')); }; }
function bookSave() { const u = URL.createObjectURL(new Blob([BK.pack()], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `버디브리즈-기록-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); $('bkMsg').textContent = '파일로 저장했어요. 다른 기기에서 가져오기를 누르세요.'; }
function title() {
  G.state = 'title'; if (BT) GolfNet.setBusy(0); G.round = null; RV.set(null); G.ball = null; G.m = null; G.cam = 'address'; $('hud').hidden = $('rep').hidden = true; guideOff(); W.trail.set([]); const th = Math.floor(Math.random() * 4); G.hole = C.makeHole(Math.floor(Math.random() * 1e6), 4, th); W.setHole(G.hole); dress(); G.ct = 0; G.cheer = 0; W.golfer.mood(0, 0); W.golfer.setClub('1W'); S.music('title'); S.calm(); { const t = G.hole.tee, p = G.hole.at(60); G.yaw = Math.atan2(p.x - t.x, -(p.z - t.z)) + Math.PI / 2; W.golfer.place(t.x, G.hole.height(t.x, t.z), t.z, G.yaw); W.golfer.g.visible = true; } G.snap = true; G.t = Math.random() * 60; titleMenu(); }
const won = () => { if ((store.get('bat') || {}).w > 0) GO.got('win'); };
function goalMenu() { won(); open(GO.html(), 'title'); }
const dayText = rec => { const t = today() % 1000000, r = rec.filter(x => x.mode === 'd' && x.seed === t).sort((a, b) => a.d - b.d)[0], n = BK.streak(); return r ? `오늘 ${diffText(r.d)}${n > 1 ? ` · ${n}일 연속` : ''}` : n ? `${n}일째 이어 가는 중` : '모두 같은 코스 · 3홀'; };
function titleMenu() { won(); const s = BK.save(), rec = store.get('rec', []), wk = BK.week(), wb = rec.filter(x => x.mode === 'w' && x.seed === wk && x.lv === opt.level).sort((a, b) => a.d - b.d)[0];
  open(`<header><h1>버디 브리즈</h1><p>번호 하나로 만들어지는 아홉 홀</p></header><main class="list two">${store.get('learned') ? '' : '<button class="hot" data-a="learn">연습 홀<span>처음이면 여기부터</span></button>'}<button class="hot" data-a="b:menu">실시간 대결<span>접속한 사람과 2~6명</span></button>${s ? `<button data-a="resume">이어하기<span>${s.ix + 1}번 홀부터</span></button>` : ''}<button data-a="cpum">컴퓨터 대결<span>초보 · 보통 · 고수</span></button><button data-a="rounds">혼자 치기<span>3홀 · 9홀 · 번호</span></button><button data-a="daily">오늘의 코스<span>${dayText(rec)}</span></button><button data-a="weekly">주간 대회<span>${wb ? `이번 주 ${diffText(wb.d)}` : '일주일 같은 9홀'}</span></button><button data-a="putting">퍼팅 도전<span>최고 ${(store.get('putt') || {}).b || 0}번</span></button><button data-a="rank">온라인 순위<span>${LV[opt.level]}</span></button><button data-a="goals">도전 과제<span>${GO.A.filter(a => GO.S.on[a.k]).length}/${GO.A.length} 달성</span></button><button data-a="book">내 기록<span>통계 · 옮기기</span></button><button data-a="cast">캐릭터<span>${opt.fit < 0 ? '코스마다 다르게' : CAST[opt.fit].name}</span></button><button data-a="set0">난이도 · 설정<span>${LV[opt.level]}</span></button><button data-a="help0">하는 법<span></span></button></main>`, 'title'); }
const seg = (k, a) => `<div class="seg">${a.map(([v, t]) => `<button data-o="${k}" data-v="${v}" class="${opt[k] === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
/* 캐릭터 고르기: 뒤 화면의 골퍼가 바로 바뀜 */
function castMenu() { open(`<header><h2>캐릭터</h2><p>능력은 모두 같아요</p></header><main id="cast"><div class="cast">${CAST.map((c, i) => `<button data-o="fit" data-v="${i}" class="${opt.fit === i ? 'on' : ''}"><i style="background:linear-gradient(135deg,${c.hair[1]} 50%,${c.hair[2]} 50%)"></i><b>${c.name}</b><small>${c.sub}</small></button>`).join('')}<button data-o="fit" data-v="-1" class="${opt.fit < 0 ? 'on' : ''}"><i style="background:conic-gradient(${CAST.map((c, i) => `${c.hair[1]} ${i * 12.5}% ${i * 12.5 + 12.5}%`).join(',')})"></i><b>자동</b><small>코스마다 다르게</small></button></div><div class="btns"><button class="btn main" data-a="titlemenu">확인</button></div></main>`, 'title'); }
let back = null;
function settings(b) { back = b || back; open(`<header><h2>설정</h2></header><main class="set"><div class="opt"><span>난이도</span>${seg('level', [[0, '쉬움'], [1, '보통'], [2, '프로']])}<span>효과음</span>${seg('vol', [[0, '끔'], [.35, '작게'], [.8, '보통'], [1.3, '크게']])}<span>음악</span>${seg('mus', [[0, '끔'], [.25, '작게'], [.5, '보통'], [.85, '크게']])}<span>캐릭터</span>${(n => `<div class="seg pick"><button data-o="fit" data-v="${(opt.fit + n) % n - 1}" aria-label="앞 캐릭터">‹</button><b>${opt.fit < 0 ? '자동' : CAST[opt.fit].name}</b><button data-o="fit" data-v="${(opt.fit + 2) % n - 1}" aria-label="다음 캐릭터">›</button></div>`)(CAST.length + 1)}<span>화질</span>${seg('gfx', [[0, '가볍게'], [1, '높음']])}${touch ? `<span>전체화면</span>${seg('full', [[0, '끔'], [1, '켬']])}` : ''}<span>대결 신청</span>${seg('inv', [[1, '받기'], [0, '안 받기']])}</div><p class="note">쉬움: 임팩트 자동, 예상선에 바람과 경사까지 들어감<br>보통: 임팩트를 직접, 예상선에 바람과 경사가 빠짐<br>프로: 게이지가 빠르고 방향만 보임<br>캐릭터 자동: 코스마다 다른 골퍼가 나옴<br>난이도는 새 라운드부터, 화질은 다시 열 때 바뀝니다.</p><div class="btns"><button class="btn main" data-a="back">확인</button></div></main>`); }
function help(b) { back = b || back; open(`<header><h2>하는 법</h2></header><main><p><b>스윙은 세 번 누르기예요.</b> 한 번 눌러 시작하고, 원하는 힘에서 또 누르고, 막대가 흰 칸으로 돌아왔을 때 마지막으로 누릅니다. 빠르면 왼쪽, 늦으면 오른쪽으로 휩니다. 흰 칸 가운데 <b>금색 줄</b>에 맞추면 퍼펙트! 쉬움에서는 힘을 금색 줄에 맞추세요.</p><p style="margin:10px 0 14px">게이지의 빨간 깃발은 평지 기준 핀까지의 힘입니다. 오르막과 맞바람은 더 세게, 내리막과 뒷바람은 약하게 치세요. 그린에서는 노란 점이 내리막 쪽으로 흐릅니다.</p><p style="margin:0 0 14px"><b>타점 가이드:</b> 점선은 공이 날아갈 길, 빨간 과녁은 떨어질 곳이에요. 힘을 정하는 동안 과녁도 함께 움직입니다. 보통에서는 바람이 빠져 있으니 바람만큼 옮겨 치고, 프로에서는 방향만 보입니다. 게이지의 <b style="color:#2b62b8">파란 세모</b>는 같은 클럽으로 지난번에 친 힘입니다.</p>${touch ? '<div class="keys"><b>화면 밀기</b><span>조준</span><b>지도 누르기</b><span>그쪽으로 조준</span><b>눈 단추</b><span>둘러보기 (한 손가락 돌리기, 두 손가락 확대·이동)</span><b>흰 공</b><span>휘기 · 백스핀</span></div>' : '<div class="keys"><b>Space</b><span>스윙 · 힘 · 임팩트</span><b>← → · 끌기</b><span>조준</span><b>↑ ↓ · 휠</b><span>클럽</span><b>Q E</b><span>왼쪽 · 오른쪽으로 휘기</span><b>F</b><span>추천 방향</span><b>V</b><span>코스 둘러보기 (WASD 이동, 휠 확대)</span><b>Esc</b><span>메뉴</span></div>'}<div class="btns">${b === 't' ? '<button class="btn" data-a="learn">연습 홀 가기</button>' : ''}<button class="btn main" data-a="back">확인</button></div></main>`); }
function pause() { if (!$('layer').hidden || !G.round || G.state === 'done') return; if (G.round.mode === 'q') return open(`<header><h2>퍼팅 도전</h2><p>${G.q.n}번 성공 · 기회 ${G.q.life}번</p></header><main><div class="list two"><button data-a="close">계속하기</button><button data-a="qend">여기서 끝내기</button></div></main>`, '', true); if (G.round.mode === 'p') return open(`<header><h2>연습 홀</h2></header><main><div class="list two"><button data-a="close">계속하기</button><button data-a="title">연습 그만</button></div></main>`, '', true); if (G.round.mode === 'b') return open(`<header><h2>대결 중</h2><p>창을 열어도 시간은 계속 갑니다</p></header><main>${cardHtml()}<div class="list two" style="margin-top:10px"><button data-a="close">계속하기</button><button data-a="help1">하는 법</button><button data-a="set1">설정</button><button data-a="b:quit">대결 나가기<span>다시 들어올 수 없어요</span></button></div></main>`, '', true); open(`<header><h2>${C.THEMES[G.round.theme].name}</h2><p>코스 번호 ${G.round.seed} · ${LV[G.round.level]}</p></header><main>${cardHtml()}<div class="list two" style="margin-top:10px"><button data-a="close">계속하기</button><button data-a="help1">하는 법</button><button data-a="set1">설정</button><button data-a="title">처음으로<span>이어하기로 다시 할 수 있어요</span></button></div></main>`, '', true); }
function clubMenu() { const n = lie(), l = C.LIE[n] || C.LIE.deep; open(`<header><h2>클럽</h2><p>핀까지 ${dist(pinD())} · 거리는 지금 놓인 곳(${l.n}) 기준</p></header><main><div class="clubs">${C.CLUBS.map((c, i) => i === 0 && n !== 'tee' ? '' : `<button data-c="${i}" class="${i === G.club ? 'on' : ''}"><b>${c.putter ? '퍼터' : Math.round(c.carry * (c.id === 'SW' && n === 'bunker' ? .9 : l.p)) + 'm'}</b>${c.putter ? '굴리기' : c.name}</button>`).join('')}</div></main>`, '', true); }
function spinMenu() { open(`<header><h2>공 맞히는 곳</h2><p>오른쪽을 맞히면 왼쪽으로, 왼쪽을 맞히면 오른쪽으로 휩니다. 아래쪽은 더 뜨고 빨리 섭니다.</p></header><main><div id="pad"><i></i></div><div class="btns"><button class="btn" data-a="mid">가운데</button><button class="btn main" data-a="close">확인</button></div></main>`, '', true); const p = $('pad'), i = p.firstElementChild, put = () => { i.style.left = 50 + G.curve * 34 + '%'; i.style.top = 50 + G.spin * 34 + '%'; hud(); preview(); }; const mv = e => { const r = p.getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width - .5) / .34, y = ((e.clientY - r.top) / r.height - .5) / .34; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } G.curve = Math.abs(x) < .1 ? 0 : x; G.spin = Math.abs(y) < .1 ? 0 : y; put(); }; p.onpointerdown = e => { p.setPointerCapture(e.pointerId); mv(e); }; p.onpointermove = e => { if (e.buttons) mv(e); }; p.reset = () => { G.curve = G.spin = 0; put(); }; put(); }
function seedMenu(msg) { open(`<header><h2>코스 번호</h2><p>같은 번호는 언제나 같은 코스예요</p></header><main><input type="text" inputmode="numeric" maxlength="6" id="seedIn" placeholder="1 ~ 999999" aria-label="코스 번호"><p class="note">${msg || ''}</p><div class="btns"><button class="btn" data-a="rounds">뒤로</button><button class="btn main" data-a="seedgo">9홀 시작</button></div></main>`); if (!touch) $('seedIn').focus(); }
const rnd = () => 1 + Math.floor(Math.random() * 999999);
function act(a) { S.tick(); if (a.startsWith('b:')) return BT.act(a.slice(2));
  ({ ghgo: ghostGo, cpum: cpuMenu, cpuh3: () => { cpuH = 3; cpuMenu(); }, cpuh9: () => { cpuH = 9; cpuMenu(); }, cpu0: () => cpuGo(0), cpu1: () => cpuGo(1), cpu2: () => cpuGo(2), rounds: roundMenu, weekly: () => busy(() => start(BK.week(), 9, 'w')), rankw: () => rankMenu('w'), rankq: () => rankMenu('q'), putting: () => busy(putting), qend: () => { closeLayer(); qEnd(); }, share, book: () => bookMenu(), bkout: bookSave, bkin: () => $('bkFile').click(), invgo: () => busy(() => start(G.inv[0] < 0 ? BK.week() : G.inv[0] || today() % 1000000, G.inv[1], G.inv[2])), learn: () => busy(learn), goals: goalMenu, conext: () => { G.co.step = 1; }, coquit: () => { store.set('learned', 1); busy(title); }, cast: castMenu, rank: () => rankMenu('9'), rank9: () => rankMenu('9'), rank3: () => rankMenu('3'), rankday: () => rankMenu('d'), send, resume, new9: () => busy(() => start(rnd(), 9, 'n')), new3: () => busy(() => start(rnd(), 3, 'n')), daily: () => busy(() => start(today() % 1000000, 3, 'd')), seed: () => seedMenu(), seedgo() { const v = parseInt($('seedIn').value.replace(/\D/g, ''), 10); v > 0 ? busy(() => start(v, 9, 's')) : seedMenu('1부터 999999까지의 숫자를 넣어 주세요.'); }, set0: () => settings('t'), set1: () => settings('p'), help0: () => help('t'), help1: () => help('p'), back() { if (back === 't') titleMenu(); else { closeLayer(); pause(); } }, titlemenu: titleMenu, close: closeLayer, mid: () => $('pad').reset(), next: () => busy(() => { G.ix++; loadHole(); }), result, again: () => busy(() => { if (G.rvd) delete G.rvd.done; start(G.round.seed, G.round.pars.length, G.round.mode, G.rvd, G.round.level); }), title: () => busy(title) })[a](); }
function busy(f) { const m = document.querySelector('#layer .sheet main'); if (m) m.innerHTML = '<p style="padding:14px 0">코스를 만드는 중…</p>'; requestAnimationFrame(() => setTimeout(f, 20)); }
$('layer').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) { if (e.target === $('layer') && G.closable) closeLayer(); return; } unlock(); if (b.dataset.g) { const [t, i] = b.dataset.g.split(':'); if (GO.use(t, +i)) { paintLook(); S.tick(); const l = document.querySelector('#goals'), y = l.scrollTop; $('layer').querySelector('.looks').outerHTML = new DOMParser().parseFromString(GO.html(), 'text/html').querySelector('.looks').outerHTML; l.scrollTop = y; if (t === 'wear') { G.cheer = 1; G.ct = 0; W.golfer.mood(2, 1.6); } } } else if (b.dataset.a) act(b.dataset.a); else if (b.dataset.h) { const x = G.top[+b.dataset.h], m = $('rankList').dataset.b; if (x && x.log) { S.tick(); ghostAsk({ seed: x.s, lv: x.lv, fit: x.fit, n: x.n, log: x.log, h: x.h, t: x.t }, m.startsWith('day') ? 'd' : m.startsWith('wk') ? 'w' : 's'); } } else if (b.dataset.d) unsend(b); else if (b.dataset.c) { closeLayer(); setClub(+b.dataset.c); } else if (b.dataset.o) { opt[b.dataset.o] = +b.dataset.v; store.set('opt', Object.assign({}, store.get('opt', opt), { [b.dataset.o]: opt[b.dataset.o] })); S.vol(opt.vol); S.musicVol(opt.mus); dress(); if (b.dataset.o === 'fit') { G.cheer = 1; G.ct = 0; W.golfer.mood(2, 1.6); } if (b.dataset.o === 'inv') BT.invChanged(); if ($('cast')) castMenu(); else settings(); S.tick(); } });

$('coach').addEventListener('click', e => { const a = e.target.dataset.a; if (a) { unlock(); act(a); } }); $('rep').addEventListener('click', replayEnd);

/* ── 온라인 순위 ── */
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const curBoard = () => GolfRank.board(G.round.mode, G.round.pars.length, G.round.level, G.round.seed);
const rankBox = () => `<div class="rank">${G.sent ? '<p class="note">순위에 올렸어요</p>' : `<div class="send"><input type="text" id="nickIn" maxlength="12" placeholder="닉네임" aria-label="닉네임" value="${esc(store.get('nick', ''))}"><button class="btn" data-a="send">순위에 올리기</button></div>`}<p class="note" id="rankMsg"></p><div id="rankList" data-b=""></div></div>`;
function loadRank(b) {
  const el = $('rankList'); if (!el) return; el.dataset.b = b; el.innerHTML = '<p class="note">순위를 불러오는 중…</p>';
  GolfRank.top(b).then(a => { if (el.dataset.b !== b) return; G.top = a; const my = store.get('mine', []); a.forEach(x => { x.my = my.includes(x.id); }); el.innerHTML = a.length ? `<ol>${a.map((x, i) => `<li><b>${esc(x.n)}</b><i data-v="${i}"></i>${x.my ? `<button class="mini" data-d="${i}">지우기</button>` : x.log ? `<button class="mini" data-h="${i}">겨루기</button>` : ''}<span>${Number.isFinite(x.t) ? x.t + '타' : ''}</span><em>${Number.isFinite(x.t) ? diffText(x.d) : x.q + '번'}</em></li>`).join('')}</ol>${a.some(x => x.log) ? '<p class="note">✓ 샷 기록을 다시 계산해 맞은 점수</p>' : ''}` : '<p class="note">아직 기록이 없어요</p>'; })
    .then(() => verify(el, b)).catch(() => { if (el.dataset.b === b) el.innerHTML = '<p class="note">순위를 불러올 수 없어요. 인터넷 연결을 확인해 주세요.</p>'; });
}
/* 점수 확인: 위 3명의 샷 기록을 이 기기에서 처음부터 다시 쳐 보고, 타수가 맞으면 ✓ 표시(홀 하나씩 나눠서 계산) */
const proof = new Map();
async function verify(el, b) { const a = (G.top || []).filter(x => x.log).slice(0, 3); for (const x of a) { if (!proof.has(x.id)) { let ok = true; const r = C.makeRound(x.s, x.h); for (let i = 0; i < x.h && ok; i++) { await new Promise(r => setTimeout(r, G.state === 'done' ? 400 : 120)); if (el.dataset.b !== b || !el.isConnected) return; ok = GolfLog.checkHole(C.makeHole(r.seeds[i], r.pars[i], r.theme), x.log[i]); } proof.set(x.id, ok); } const e = el.querySelector(`[data-v="${G.top.indexOf(x)}"]`); if (e && proof.get(x.id)) { e.textContent = '✓'; e.title = '샷 기록을 다시 계산해 확인한 점수'; } } }
/* 한 번 더 눌러야 지움 */
function unsend(btn) { const x = G.top[+btn.dataset.d]; if (!x) return; if (!btn.dataset.ok) { btn.dataset.ok = 1; btn.textContent = '정말 지우기'; return; } btn.disabled = true; btn.textContent = '지우는 중'; GolfNet.unscore(x.id).then(() => { store.set('mine', store.get('mine', []).filter(p => p !== x.id)); loadRank($('rankList').dataset.b); }, () => { btn.textContent = '못 지웠어요'; }); }
function send() {
  const inp = $('nickIn'), msg = $('rankMsg'); if (!inp || G.sent || G.sending) return; const n = inp.value.trim().slice(0, 12); if (!n) { msg.textContent = '닉네임을 넣어 주세요.'; return; }
  if (GolfName.bad(n)) { msg.textContent = '쓸 수 없는 말이 들어 있어요. 다른 닉네임을 넣어 주세요.'; return; }
  const r = G.round, b = curBoard(), lg = r.mode === 'q' ? '' : fullLog(); G.sending = true; store.set('nick', n); msg.textContent = '올리는 중…';
  GolfRank.post(b, r.mode === 'q' ? { n, q: G.q.n, lv: r.level, s: r.seed } : Object.assign({ n, d: sumDiff(), t: G.scores.reduce((a, x) => a + x, 0), h: r.pars.length, lv: r.level, s: r.seed }, lg ? { r: `${W.golfer.fit}~${lg}` } : {}))
    .then(p => { G.sent = true; store.set('mine', [...store.get('mine', []), p].slice(-60)); msg.textContent = '순위에 올렸어요'; const f = inp.closest('.send'); if (f) f.remove(); loadRank(b); })
    .catch(e => { msg.textContent = e && e.code === 'permission-denied' ? '방금 올린 기록이 있어요. 30초 뒤에 다시 해 주세요.' : '올리지 못했어요. 잠시 뒤 다시 해 주세요.'; })
    .finally(() => { G.sending = false; });
}
function rankMenu(tab) {
  const t = (a, k, v) => `<button data-a="${a}" class="${tab === k ? 'on' : ''}">${v}</button>`;
  open(`<header><h2>온라인 순위</h2><p>난이도 ${LV[opt.level]} · 설정에서 바꿀 수 있어요</p></header><main><div class="seg">${t('rank9', '9', '9홀')}${t('rank3', '3', '3홀')}${t('rankday', 'd', '오늘')}${t('rankw', 'w', '주간')}${t('rankq', 'q', '퍼팅')}</div><div class="rank"><div id="rankList" data-b=""></div></div><div class="btns"><button class="btn main" data-a="titlemenu">뒤로</button></div></main>`);
  loadRank(GolfRank.board(tab === 'd' || tab === 'w' || tab === 'q' ? tab : 'n', tab === '3' ? 3 : 9, opt.level, tab === 'w' ? BK.week() : today() % 1000000));
}

/* ── 돌리기 ── */
let last = 0, run = true, hT = 0;
function frame(dt) {
  G.t += dt; const paused = !$('layer').hidden && G.state !== 'title' && G.state !== 'done' && !(G.round && G.round.mode === 'b'); BT.frame(dt);
  if (!paused) {
    if (G.state === 'aim' && G.cam !== 'tour') { const a = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); if (a) { G.turn = Math.min(1, (G.turn || .15) + dt); G.aim = wrap(G.aim + a * dt * G.turn * (club().putter ? .28 : .7)); preview(); } else G.turn = .15; W.golfer.pose(0); }
    if (G.cam === 'tour') { const x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); if (x || y) pan(-x * dt * 520, -y * dt * 520); }
    if (G.state === 'meter') { tickMeter(dt); hint(); } else if (G.state === 'fly') tickBall(dt); else if (G.state === 'replay') tickReplay(dt); else if (G.state === 'rest') { G.wait -= dt; W.trail.mesh.material.uniforms.o.value = Math.max(0, .75 * G.wait); if (G.wait <= 0) { W.trail.mesh.material.uniforms.o.value = .75; G.next(); } }
    camera(dt);
  }
  RV.frame(paused ? 0 : dt);
  const gr = G.round && club().putter && (G.state === 'aim' || G.state === 'meter'); W.u.uGrid.value += ((gr ? 1 : 0) - W.u.uGrid.value) * Math.min(1, dt * 6); if (gr) { const p = G.hole.pin; W.u.uGridC.value.set((p.x + G.pos.x) / 2, (p.z + G.pos.z) / 2, Math.max(4, pinD() * .75 + 2)); }
  coach(); slopeTag(); const moving = G.state === 'fly' || G.state === 'replay', b = G.ball || (G.pos && G.round ? { x: G.pos.x, y: G.hole.height(G.pos.x, G.pos.z) + C.R, z: G.pos.z } : { x: 0, y: -50, z: 0 }); W.setBall(b, !!G.round && !(G.ball && (G.ball.mode === 'in' || G.ball.end === 'water'))); W.tees.visible = true; if (W.ring.visible) { const d = W.cam.position.distanceTo(W.ring.position); if (club().putter) { W.ring.rotation.set(-Math.PI / 2, 0, 0); W.ring.scale.setScalar(clamp(d * .03, .1, .5)); } else { W.ring.quaternion.copy(W.cam.quaternion); W.ring.scale.setScalar(Math.max(.5, d * Math.tan(W.cam.fov * Math.PI / 360) * .036)); } }
  { const w = G.hole.wind, y = W.golfer.g.rotation.y, c = Math.cos(y), n = Math.sin(y); if (W.golfer.g.visible) W.golfer.tick(dt, w.x * c - w.z * n, w.x * n + w.z * c); } FX.update(dt, innerHeight * W.r.getPixelRatio());
  W.update(dt, G.t, b, moving); pinTag(); landTag();
  if (G.round) { drawMeter(); hT -= dt; if (hT <= 0 || moving || G.state === 'aim') { hT = .1; tickMap(); W.cam.getWorldDirection(V2); const a = Math.atan2(G.hole.wind.x, -G.hole.wind.z) - Math.atan2(V2.x, -V2.z); $('wArrow').style.transform = `rotate(${(a * 57.3).toFixed(1)}deg)`; } }
  S.birds(dt, !paused);
}
/* 느린 기기: 4초쯤 재어 초당 30장이 안 되면 그리는 점 수를 한 단계씩 줄임(세 번까지) */
let qa = 0, qn = 0, qk = 0;
function pace(ms) { if (ms > 250 || qk > 2) return; qa += ms; if (++qn < 120) return; const a = qa / qn; qa = qn = 0; if (a < 34) return; qk++; const r = W.r.getPixelRatio(); if (r > .8) { W.r.setPixelRatio(Math.max(.8, r * .8)); size(); } }
function loop(t) { if (!run) return; requestAnimationFrame(loop); if (last && !document.hidden) pace(t - last); const dt = last ? Math.min(.05, (t - last) / 1000) : .016; last = t; frame(dt); W.render(); }
function size() { W.size(innerWidth, innerHeight); if (G.hole && G.round) drawMap(); } addEventListener('resize', size);
/* 실시간 대결 연결 */
BT = GolfBattle({ look: GO.look, G, W, S, FX, opt, store, esc, toast, open, closeLayer, diffText, dist, title, titleMenu, busy,
  startRound(seed, holes, level, back) { GolfNet.setBusy(2); G.log = null; G.round = C.makeRound(seed, holes); G.round.mode = 'b'; G.round.level = level; G.ix = 0; G.scores = []; G.stats = { long: 0, putts: 0, gir: 0, fw: 0, fwN: 0, pf: 0 }; G.combo = 0;
    if (back && back.s) { const n = G.round.pars.length; G.scores = back.s.c.slice(0, back.f); while (G.scores.length < back.f) G.scores.push(G.round.pars[G.scores.length] + 8); BT.f = back.f; BT.q = back.s.q; G.ix = Math.min(n - 1, back.f); if (back.f >= n) { loadHole(); G.state = 'done'; G.ix = n - 1; layout(); BT.holeDone(); return; } const v = back.s, h = v.h, air = v.m && h && v.i === back.f && v.k > 0;   // 공이 날아가던 중: 보낸 타수에는 그 샷이 이미 들어 있음
      loadHole(v.i === back.f ? { strokes: v.k - (air ? 1 : 0), putts: 0, pos: { x: v.x, z: v.z } } : null); if (air) again([h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], h[8], v.m === 2 ? 1 : 0]); } else loadHole(); },
  nextHole: () => busy(() => { if (!G.round || G.round.mode !== 'b') return; G.ix++; BT.left = 40; loadHole(); BT.sync(); }),
  autoShot() { if (G.cam === 'tour') G.cam = 'address'; if (G.state === 'intro') G.state = 'aim'; if (!(G.m && G.m.power)) { G.m = null; G.state = 'aim'; setClub(C.recommend(G.hole, G.pos), true); aimDefault(); preview(); const p = clamp(G.want || .5, .1, 1); G.state = 'meter'; G.m = { v: 0, dir: -1, power: p, top: p }; } impact(clamp((Math.random() - .5) * 1.2, -1, 1)); } });
size(); title(); invited(); requestAnimationFrame(loop);
if (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.golfTest = { RV, fullLog, cpuGo, pace, putting, qSpot, BK, GO, BT, G, W, C, frame, press, start, stop() { run = false; }, go() { run = true; last = 0; requestAnimationFrame(loop); }, act, ready, finish, impact };   // 자동 시험용
})();
