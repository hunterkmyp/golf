/* rival.js — 샷 기록(고스트) 담기 · 풀기, 다시 계산해 확인하기, 컴퓨터 상대, 나란히 치는 상대 그리기
   샷 하나 = 96비트(16글자). 치기 전에 값을 이 눈금에 맞추므로 같은 샷을 다시 계산하면 같은 결과가 나옴 */
(function (root) {
'use strict';
const C = root.GolfCore, { clamp } = C, A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', PT = C.CLUBS.length - 1;
/* [칸 수, 곱, 부호] : x z 조준 클럽 힘 임팩트 휘기 스핀 퍼팅범위 퍼펙트 */
const F = [[17, 100, 1], [18, 100, 1], [16, 1e4, 1], [4, 1, 0], [11, 1000, 0], [8, 100, 1], [8, 100, 1], [7, 50, 1], [6, 1, 0], [1, 1, 0]];
const q = (v, i) => { const [n, k, s] = F[i], m = s ? 2 ** (n - 1) - 1 : 2 ** n - 1; return clamp(Math.round(v * k), s ? -m : 0, m) / k; };
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const snapPos = p => ({ x: q(p.x, 0), z: q(p.z, 1) });
/* 눈금에 맞춘 샷 [x, z, aim, club, p, err, curve, spin, range, pf] */
const snap = s => s.map((v, i) => q(i === 2 ? wrap(v) : v, i));
const encShot = s => { let bits = ''; s.forEach((v, i) => { const [n, k, g] = F[i]; bits += (Math.round(v * k) + (g ? 2 ** (n - 1) : 0)).toString(2).padStart(n, '0'); }); let o = ''; for (let i = 0; i < 96; i += 6) o += A64[parseInt(bits.slice(i, i + 6), 2)]; return o; };
const decShot = t => { let bits = ''; for (const c of t) bits += A64.indexOf(c).toString(2).padStart(6, '0'); let at = 0; return F.map(([n, k, g]) => { const v = parseInt(bits.slice(at, at + n), 2); at += n; return (v - (g ? 2 ** (n - 1) : 0)) / k; }); };
/* 홀 기록 = 타수 한 글자(36진) + 샷들. 홀 사이는 '.' */
const enc = H => H.map(h => h.s.toString(36) + h.shots.map(encShot).join('')).join('.');
function dec(t, holes) {
  if (typeof t !== 'string' || t.length > 2600 || !/^[\w.-]+$/.test(t)) return null; const P = t.split('.'); if (P.length !== holes) return null; const out = [];
  for (const h of P) { const s = parseInt(h[0], 36), b = h.slice(1); if (!(s >= 1 && s <= 13) || !b || b.length % 16 || b.length > 13 * 16) return null; const shots = []; for (let i = 0; i < b.length; i += 16) { const v = decShot(b.slice(i, i + 16)); if (v[3] > PT || Math.abs(v[0]) > 200 || Math.abs(v[1]) > 900 || v[4] > 1.06) return null; shots.push(v); } out.push({ s, shots }); }
  return out;
}
const shoot = (h, s) => C.shoot(h, { x: s[0], z: s[1] }, s[2], C.CLUBS[s[3]], s[4], { err: s[5], curve: s[6], spin: s[7], range: s[8] });
/* 게임과 똑같이 한 샷을 끝까지: 멈춘 곳, 벌타 */
function play(h, s) { const b = shoot(h, s), path = [[s[0], s[1]]]; let n = 0, k = 0; while (b.mode !== 'stop' && b.mode !== 'in' && n++ < 9000) { C.step(b, h, h.wind, null, true); if (++k % 6 === 0) path.push([b.x, b.z]); } const inn = b.mode === 'in', from = { x: s[0], z: s[1] };
  return { b, inn, pen: b.end === 'water' || b.end === 'ob' ? 1 : 0, pos: snapPos(inn ? b : b.end === 'water' ? C.dropPoint(h, path, from) : b.end === 'ob' ? from : b) }; }
/* 기록 확인: 티에서 시작해 샷이 차례로 이어지고 타수가 맞는지 */
function checkHole(h, rec) { let pos = { x: h.tee.x, z: h.tee.z }, n = 0, inn = false; for (const s of rec.shots) { if (inn || Math.hypot(s[0] - pos.x, s[1] - pos.z) > 1.5 || (s[3] === 0 && h.surface(s[0], s[1]) !== 'tee') || ![...C.PUTT_RANGES, 0].includes(s[8]) && s[3] === PT) return false; const r = play(h, s); n += 1 + r.pen; pos = r.pos; inn = r.inn; } const max = h.par + 8; return inn ? Math.min(n, max) === rec.s : n >= max && rec.s === max; }

/* ── 컴퓨터 상대 ── */
const SK = [{ n: '초보', a: .075, p: .13, e: .8, pa: .05, pp: .24, w: 0 }, { n: '보통', a: .034, p: .07, e: .45, pa: .028, pp: .15, w: .6 }, { n: '고수', a: .013, p: .03, e: .18, pa: .011, pp: .07, w: 1 }];
function think(h, pos, k, R) {
  const N = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R()), ci = C.recommend(h, pos), c = C.CLUBS[ci], P = h.pin, d = Math.hypot(P.x - pos.x, P.z - pos.z);
  if (c.putter) { const b = C.breakAt(h, pos), rg = C.rangeFor(Math.max(d, b.flat * .8)), aim = Math.atan2(P.x - pos.x, -(P.z - pos.z)); return snap([pos.x, pos.z, aim - b.off / d + N() * k.pa, ci, clamp(b.flat / rg * (1 + N() * k.pp), .02, 1.05), 0, 0, 0, rg, 0]); }
  let T = P; if (d > c.carry * 1.15) { const v = h.near(pos.x, pos.z); T = h.at(Math.min(h.len, v[1] + c.carry * 1.05)); }
  let aim = Math.atan2(T.x - pos.x, -(T.z - pos.z)); const w = { x: h.wind.x * k.w, z: h.wind.z * k.w }, ln = Math.hypot(T.x - pos.x, T.z - pos.z); let s = C.solve(h, pos, aim, ci, w, T); for (let i = 0; i < 2; i++) { const g = Math.atan2(s.x - pos.x, -(s.z - pos.z)), e = wrap(g - Math.atan2(T.x - pos.x, -(T.z - pos.z))); if (Math.abs(e) < .002) break; aim -= clamp(e, -.2, .2); s = C.solve(h, pos, aim, ci, w, T); }
  return snap([pos.x, pos.z, aim + N() * k.a * (ln < 40 ? 1.4 : 1), ci, clamp(s.p * (1 + N() * k.p), .05, 1.05), clamp(N() * k.e, -1, 1), 0, 0, 0, 0]);
}
/* 한 홀을 한 샷씩 만들어 감(한꺼번에 하면 화면이 멈추므로). next() 가 false 면 끝 */
function cpuHole(h, lv, R) { const H = { s: 0, shots: [] }, max = h.par + 8; let pos = { x: h.tee.x, z: h.tee.z }, n = 0; return { H, done: false, next() { if (this.done) return false; const s = think(h, pos, SK[lv], R), r = play(h, s); H.shots.push(s); n += 1 + r.pen; pos = r.pos; if (r.inn || n >= max || H.shots.length >= 13) { H.s = Math.min(n, max); this.done = true; } return !this.done; } }; }

root.GolfLog = { enc, dec, snap, snapPos, play, shoot, checkHole, cpuHole, SK };

/* ── 나란히 치는 상대 ── */
root.GolfRival = function (X) {
  const { G, W, FX } = X, T = root.THREE, HUE = '#e8a13a', V = new T.Vector3(), D = { on: null }; let o = null, gen = null, hist = [], job = 0;
  function drop() { if (!o) return; W.scene.remove(o.g.g, o.m, o.tr.mesh); o.g.dispose(); o.m.material.dispose(); o.tr.mesh.geometry.dispose(); o.tr.mesh.material.dispose(); o.tag.remove(); o = null; }
  /* d = { kind: 'cpu' | 'ghost', n 이름, fit, lv(컴퓨터 실력), holes(고스트 기록) } */
  function set(d) { clearTimeout(job); drop(); hist = []; gen = null; D.on = d || null; const e = document.getElementById('riv'); if (!d) { if (!(X.battle() && X.battle().on)) e.hidden = true; return; }
    const g = new root.GolfGolfer({ line: !W.low, shadow: !W.low }); g.wear(d.fit); const m = new T.Mesh(W.ball.geometry, new T.MeshStandardMaterial({ color: HUE, roughness: .4, emissive: HUE, emissiveIntensity: .35 })), tr = W.ribbon(170, HUE, .7), tag = document.createElement('div'); tag.innerHTML = '<b></b>'; tag.style.setProperty('--c', HUE); tag.firstChild.textContent = d.n; document.getElementById('tags').append(tag); W.scene.add(g.g, m, tr.mesh); if (d.kind === 'ghost') hist = d.holes.slice(); else if (d.done) hist = d.done.slice(); o = { g, m, tr, tag, k: 0, b: null, pts: [] }; }
  /* k = 이미 친 샷 수(이어하기로 홀 중간에 돌아왔을 때) */
  function hole(k) { if (!D.on) return; clearTimeout(job); const h = G.hole; o.k = 0; o.b = null; o.pts = []; o.wait = 0; if (D.on.kind === 'cpu') { const c = cpuHole(h, D.on.lv, Math.random); gen = c; hist[G.ix] = c.H; const go = () => { if (gen === c && c.next()) job = setTimeout(go, 60); }; job = setTimeout(go, 400); } else { gen = null; hist[G.ix] = D.on.holes[G.ix]; } if (k) { while (gen && !gen.done && shots().length <= k) gen.next(); o.k = Math.min(k, shots().length); } settle(); }
  /* 이어하기용으로 담기. 컴퓨터는 끝낸 홀만 남기고 치던 홀은 다시 만듦 */
  const pack = () => !D.on ? null : { kind: D.on.kind, n: D.on.n, fit: D.on.fit, lv: D.on.lv | 0, log: enc(D.on.kind === 'ghost' ? D.on.holes : hist.slice(0, G.scores.length).filter(h => h && h.s)) };
  const shots = () => hist[G.ix] ? hist[G.ix].shots : [], over = () => o.k >= shots().length && (!gen || gen.done);
  function settle() { const s = shots()[o.k]; o.b = null; if (s) { o.x = s[0]; o.z = s[1]; o.aim = s[2]; o.club = C.CLUBS[s[3]]; } else if (!o.k || !o.club) { o.x = G.hole.tee.x; o.z = G.hole.tee.z; o.aim = G.aim || 0; o.club = C.CLUBS[0]; } o.g.setClub(o.club.id); o.g.lag = false; o.g.pose(0); }
  /* 내가 칠 때마다 상대도 다음 샷을 함께 침 */
  function hit() { if (!o) return; if (o.b) { o.b = null; } if (gen) while (!gen.done && shots().length <= o.k) gen.next(); const s = shots()[o.k]; if (!s) return; settle(); o.s = s; o.b = shoot(G.hole, s); o.t = -.9; o.acc = 0; o.n = 0; o.pts = []; o.hold = 0; o.k++; }
  function score(i) { if (gen && i === G.ix) { let n = 0; while (gen.next() && n++ < 20); } return hist[i] ? hist[i].s : 0; }
  const total = n => { let t = 0; for (let i = 0; i < n; i++) t += score(i) - G.round.pars[i]; return t; };
  let shown = '', bt = 0;
  function frame(dt) {
    if (!o || !G.round || G.state === 'title') { if (o) { o.g.g.visible = o.m.visible = o.tr.mesh.visible = false; o.tag.style.opacity = 0; } return; } const h = G.hole, cam = W.cam, hide = G.state === 'replay' || G.state === 'done'; let b = o.b;
    if (b && !hide) { o.t += dt; const put = o.club.putter, p = o.s[4]; if (o.t < 0) { o.g.lag = o.t > -.3; o.g.pose(o.t < -.3 ? -clamp((o.t + .9) / .6, 0, 1) : o.t / .3, put ? clamp(p, .2, 1) : 1); } else { o.g.lag = false; const u = Math.min(1, o.t / (put ? .5 : .85)); o.g.pose((put ? u : 1 - (1 - u) ** 2.2) * (put ? .8 : 1), put ? .3 + .7 * p : .55 + .45 * p); o.acc += dt; while (o.acc >= C.DT && b.mode !== 'stop' && b.mode !== 'in') { C.step(b, h, h.wind, null, true); o.acc -= C.DT; if (++o.n % 8 === 0 && !put) o.pts.push([b.x, b.y, b.z, Math.min(1, o.pts.length / 40 + .08)]); } if (o.pts.length) o.tr.set(o.pts.slice(-165)); if (b.mode === 'stop' || b.mode === 'in') { o.hold += dt; if (o.hold > 1.2 && (shots()[o.k] || over())) { if (shots()[o.k]) settle(); else { o.b = b = null; } o.pts = []; } } } }
    else if (!b && !o.k && shots()[0] && o.club !== C.CLUBS[shots()[0][3]]) settle();
    b = o.b; const fin = !b && over() && o.k > 0, live = b && o.t >= 0, bx = live ? b.x : o.x, bz = live ? b.z : o.z, by = live ? b.y : h.height(o.x, o.z) + C.R, inn = b ? b.mode === 'in' || b.end === 'water' : fin; let gx = o.x, gz = o.z; if (h.surface(gx, gz) === 'tee' && o.k <= 1) { gx += Math.cos(o.aim) * 2.6 + Math.sin(o.aim) * .6; gz += Math.sin(o.aim) * 2.6 - Math.cos(o.aim) * .6; }
    const y = h.height(gx, gz), cd = Math.hypot(cam.position.x - gx, cam.position.z - gz); o.g.place(gx, y, gz, o.aim); let vis = !hide && !fin && cd > 1.6 && cd < (W.low ? 90 : 170); if (vis && G.pos && (G.state === 'aim' || G.state === 'meter')) { const dx = gx - G.pos.x, dz = gz - G.pos.z, f = dx * Math.sin(G.aim) - dz * Math.cos(G.aim), l = Math.abs(dx * Math.cos(G.aim) + dz * Math.sin(G.aim) - .3); if ((f > 0 && f < 40 && l < .9 + f * .02) || Math.hypot(dx, dz) < 1.5) vis = false; }
    o.g.g.visible = vis; if (vis) { const w = h.wind, ry = o.g.g.rotation.y, c = Math.cos(ry), n = Math.sin(ry); o.g.tick(dt, w.x * c - w.z * n, w.x * n + w.z * c); }
    const d = cam.position.distanceTo(V.set(bx, by, bz)), sc = Math.max(.0235, d * .0021 * (cam.fov / 50)); o.m.visible = !hide && !inn && !(G.pos && Math.hypot(bx - G.pos.x, bz - G.pos.z) < .3 && !b); o.m.scale.setScalar(sc); o.m.position.set(bx, by - C.R + sc, bz); o.tr.face(cam); o.tr.mesh.visible = !hide && o.pts.length > 0; o.bx = bx; o.bz = bz; o.live = !inn && !hide;
    if (vis && !(live && o.t > .9)) V.set(gx - Math.cos(o.aim) * o.g.bz * .9, y + 2.05, gz - Math.sin(o.aim) * o.g.bz * .9); else V.set(bx, by + Math.max(.25, d * .02), bz); V.project(cam); const st = o.tag.style; if (hide || V.z > 1 || Math.abs(V.x) > 1.02 || Math.abs(V.y) > .98 || inn || !document.getElementById('layer').hidden) st.opacity = 0; else { st.opacity = 1; st.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - V.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; }
    if ((bt -= dt) <= 0) { bt = .25; const e = document.getElementById('riv'), sum = a => a.reduce((t, s, i) => t + s - G.round.pars[i], 0), me = sum(G.scores), rv = hist.slice(0, G.scores.length).reduce((t, x, i) => t + x.s - G.round.pars[i], 0), t = `<p>${D.on.kind === 'cpu' ? '컴퓨터 대결' : '고스트 대결'}</p><div class="me"><i style="background:#fff"></i><span>나</span><em>${G.strokes}타</em><b>${X.diffText(me)}</b></div><div><i style="background:${HUE}"></i><span>${X.esc(D.on.n)}</span><em>${fin ? '끝' : o.k + '타'}</em><b>${X.diffText(rv)}</b></div>`; if (t !== shown) { shown = t; e.innerHTML = t; } e.hidden = false; }
  }
  return Object.assign(D, { pack, set, hole, hit, score, total, frame, log: () => hist, map(P, g) { if (o && o.live && G.round) { const a = P(o.bx, o.bz); g.fillStyle = HUE; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(a[0], a[1], 6, 0, 7); g.fill(); g.stroke(); } } });
};
if (typeof module !== 'undefined') module.exports = root.GolfLog;
})(typeof window !== 'undefined' ? window : globalThis);
