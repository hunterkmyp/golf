// node tests/test.js — 표시 거리 · 코스 규칙 · 자동 플레이 시험
const C = require('../js/core.js'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('실패:', m); } };
C.CLUBS.forEach(c => { if (c.putter) return; const v = C.speedFor(c, 1), b = C.launch(0, 0, 0, 0, c, v); let top = 0; while (b.mode === 'fly' || b.mode === 'roll') { C.step(b, C.FLAT, C.FLAT.wind); top = Math.max(top, b.y); }
  const cr = Math.hypot(b.lx, b.lz); ok(Math.abs(cr - c.carry) < 2, c.id + ' 거리 ' + cr); console.log(c.id.padEnd(3), '표시', c.carry, '비행', cr.toFixed(1), '멈춤', (-b.z).toFixed(1), '높이', top.toFixed(1), '속도', v.toFixed(1)); });
const N = +process.argv[2] || 12, res = { 3: [], 4: [], 5: [] }; let ends = {}, ms = 0, tot = [], unfinished = 0;
for (let s = 1; s <= N; s++) { const rd = C.makeRound(s * 37 + 5, 9), r = C.rng(s); let sum = 0;
  rd.pars.forEach((par, i) => { const t0 = Date.now(), h = C.makeHole(rd.seeds[i], par, s % 4); ms += Date.now() - t0;
    ok(h.surface(h.tee.x, h.tee.z) === 'tee', '티 ' + s + '/' + i); ok(h.surface(h.pin.x, h.pin.z) === 'green', '핀 ' + s + '/' + i); ok([...h.H].every(Number.isFinite), 'NaN');
    ok(h.surface(h.at(h.len*.8).x, h.at(h.len*.8).z) !== 'ob', '중심선 OB');
    let p = { x: h.tee.x, z: h.tee.z }, n = 0, done = false, puttN = 0;
    while (n < par + 9 && !done) { let ci = C.recommend(h, p); const d = Math.hypot(h.pin.x - p.x, h.pin.z - p.z); let T = h.pin;
      if (!C.CLUBS[ci].putter && d > C.CLUBS[ci].carry * 1.12) { const q = h.near(p.x, p.z); T = h.at(q[1] + C.CLUBS[ci].carry * 1.02); }
      let aim = Math.atan2(T.x - p.x, -(T.z - p.z)), b0 = null; for (const da of C.CLUBS[ci].putter ? [-.12,-.08,-.05,-.025, 0,.025,.05,.08,.12] : [-.06, 0, .06]) { const q = C.solve(h, p, aim + da, ci, h.wind, T); if (!b0 || q.m < b0.m) b0 = Object.assign(q, { a: aim + da }); }
      const err = (r() + r() + r() - 1.5) * .5, range = C.rangeFor(d), path = [], b = C.shoot(h, p, b0.a + (r()-.5)*.02, C.CLUBS[ci], b0.p * (1 + (r() - .5) * .09), { err, range });
      let k = 0; while (b.mode !== 'stop' && b.mode !== 'in' && k++ < 6000) { C.step(b, h, h.wind, null, true); if (k % 6 === 0) path.push([b.x, b.z]); }
      n++; if (C.CLUBS[ci].putter) puttN++; ends[b.end] = (ends[b.end] || 0) + 1; ok(Number.isFinite(b.x + b.y + b.z), 'NaN 공');
      if (b.mode === 'in') done = true; else if (b.end === 'water') { n++; p = C.dropPoint(h, path, p); ok(h.surface(p.x, p.z) !== 'water', '드롭 물'); } else if (b.end === 'ob') n++; else p = { x: b.x, z: b.z }; }
    if (!done) unfinished++; res[par].push(n); sum += n; }); tot.push(sum); }
const av = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
console.log('홀 생성 평균', (ms / N / 9).toFixed(0), 'ms · 파3', av(res[3]), '파4', av(res[4]), '파5', av(res[5]), '· 9홀(파36) 평균', av(tot), '· 못 끝낸 홀', unfinished, '/', N * 9, ends);
console.log(bad ? bad + '개 실패' : '모두 통과'); process.exit(bad ? 1 : 0);
