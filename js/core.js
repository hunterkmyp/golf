/* core.js — 코스 생성 · 공 물리 · 클럽. 화면 코드 없음(노드에서도 시험 가능) */
(function (root) {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeNoise(seed) {
  const r = rng(seed), P = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) P[i] = r() * 2 - 1;
  const at = (x, y) => P[((y & 255) << 8) | (x & 255)];
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), v);
  };
  n.fbm = (x, y, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * n(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; };
  return n;
}

/* ───────── 테마 ───────── */
const THEMES = [
  { id: 'alpine', name: '솔바람 고원', sub: '침엽수와 산악 호수', wind: 3.0, hills: 1.25, sea: false, trees: 420 },
  { id: 'coast', name: '갈매기 해안', sub: '바닷바람과 억새', wind: 5.5, hills: .75, sea: true, trees: 120 },
  { id: 'autumn', name: '단풍 호수', sub: '늦가을 오후의 활엽수림', wind: 2.2, hills: .95, sea: false, trees: 400 },
  { id: 'desert', name: '붉은 협곡', sub: '사암 언덕과 오아시스', wind: 3.8, hills: 1.45, sea: false, trees: 200 },
];

/* ───────── 코스 ───────── */
const CELL = 2, W = 360;                  // 높이 격자 2m · 표면 격자 1m
const PARS9 = [4, 5, 3, 4, 4, 3, 5, 4, 4];

function makeRound(seed, holes) {
  const r = rng(seed * 7 + 13);
  let pars = PARS9.slice();
  for (let i = pars.length - 1; i > 1; i--) { const j = 1 + Math.floor(r() * i); const t = pars[i]; pars[i] = pars[j]; pars[j] = t; }
  if (holes === 3) pars = [4, 3, 5];
  return { seed, theme: Math.floor(r() * THEMES.length), pars, seeds: pars.map(() => Math.floor(r() * 1e9)) };
}

function blob(r, cx, cz, rad, wob) {
  return { x: cx, z: cz, r: rad, a: r() * 6.28, b: r() * 6.28, w: wob };
}
function blobSdf(b, x, z) {               // 안쪽이 +
  const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), t = Math.atan2(dz, dx);
  return b.r * (1 + b.w * Math.sin(2 * t + b.a) + b.w * .55 * Math.sin(3 * t + b.b)) - d;
}

function makeHole(seed, par, themeIx) {
  const r = rng(seed), th = THEMES[themeIx], noise = makeNoise(seed ^ 0x51ab);
  const L = par === 3 ? 125 + r() * 65 : par === 4 ? 295 + r() * 100 : 445 + r() * 70;
  // 중심선
  const pts = [[0, 0]]; let dir = 0, bend = r() < .5 ? -1 : 1;
  const legs = par === 3 ? [L] : par === 4 ? [L * .56, L * .44] : [L * .42, L * .33, L * .25];
  legs.forEach((g, i) => {
    if (i) { dir += bend * (.12 + r() * .42); if (r() < .7) bend = -bend; }
    const p = pts[pts.length - 1]; pts.push([p[0] + Math.sin(dir) * g, p[1] - Math.cos(dir) * g]);
  });
  let mn = 1e9, mx = -1e9; pts.forEach(p => { mn = Math.min(mn, p[0]); mx = Math.max(mx, p[0]); });
  const sh = -(mn + mx) / 2; pts.forEach(p => { p[0] += sh; });
  // 모서리를 둥글게(Chaikin)
  let line = pts; for (let k = 0; k < 4; k++) {
    const o = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1];
      if (i) o.push([lerp(a[0], b[0], .25), lerp(a[1], b[1], .25)]);
      if (i < line.length - 2) o.push([lerp(a[0], b[0], .75), lerp(a[1], b[1], .75)]);
    } o.push(line[line.length - 1]); line = o;
  }
  const acc = [0]; for (let i = 1; i < line.length; i++) acc.push(acc[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const len = acc[acc.length - 1];
  const near = (x, z) => {                // 중심선에서 [거리, 진행 거리, 좌우(+오른쪽)]
    let bd = 1e18, bs = 0, side = 1, lat = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], ux = b[0] - a[0], uz = b[1] - a[1], ll = ux * ux + uz * uz;
      const t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / ll, 0, 1);
      const px = x - a[0] - ux * t, pz = z - a[1] - uz * t, d = px * px + pz * pz;
      if (d < bd) { bd = d; bs = acc[i - 1] + Math.sqrt(ll) * t; lat = (ux * (z - a[1]) - uz * (x - a[0])) / Math.sqrt(ll); side = lat >= 0 ? 1 : -1; }
    }
    return [Math.sqrt(bd), bs, side, lat];
  };
  const at = s => { s = clamp(s, 0, len); let i = 1; while (i < acc.length - 1 && acc[i] < s) i++;
    const a = line[i - 1], b = line[i], g = acc[i] - acc[i - 1], t = (s - acc[i - 1]) / g;
    return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), dx: (b[0] - a[0]) / g, dz: (b[1] - a[1]) / g }; };
  const off = (s, o) => { const p = at(s); return [p.x - p.dz * o, p.z + p.dx * o]; };   // o>0 오른쪽

  const tee = { x: line[0][0], z: line[0][1] }, end = line[line.length - 1];
  const green = blob(r, end[0], end[1], 11.5 + r() * 3.5, .12);
  const fwStart = par === 3 ? L - 34 : 62 + r() * 25;
  const wBase = (par === 3 ? 11 : 15) + r() * 3, wPh = r() * 6.28;
  const seaSide = th.sea ? (r() < .5 ? -1 : 1) : 0;

  // 연못
  const ponds = [], ang0 = Math.atan2(line[line.length - 1][1] - line[line.length - 2][1], line[line.length - 1][0] - line[line.length - 2][0]);
  const pondP = th.id === 'desert' ? .45 : .75;
  if (!th.sea && r() < pondP) {
    if (par === 3) { const p = off(L * .52, (r() - .5) * 16); ponds.push(blob(r, p[0], p[1], 17 + r() * 7, .16)); }
    else { const R = 17 + r() * 10, p = off(len * (.45 + r() * .3), (r() < .5 ? -1 : 1) * (wBase + R + 5)); ponds.push(blob(r, p[0], p[1], R, .18)); }
  }
  if (!th.sea && par === 5 && r() < .6) { const R = 14 + r() * 6, p = off(len - 26 - R * .4, (r() < .5 ? -1 : 1) * (R + 15)); ponds.push(blob(r, p[0], p[1], R, .16)); }
  // 벙커
  const bunkers = [], clearB = (x, z, rad) => ponds.every(p => Math.hypot(p.x - x, p.z - z) > p.r * 1.3 + rad + 3) && bunkers.every(p => Math.hypot(p.x - x, p.z - z) > p.r + rad + 3);
  const nb = 2 + Math.floor(r() * 2.6);
  for (let i = 0, k = 0; i < nb && k < 30; k++) {
    const a = ang0 + (r() < .5 ? 1 : -1) * (.75 + r() * 2.1) + Math.PI, R = 3.6 + r() * 2.6;   // 정면 진입로는 비움
    const gr = green.r * 1.12 + R + 2.2, x = green.x + Math.cos(a) * gr, z = green.z + Math.sin(a) * gr;
    if (clearB(x, z, R)) { bunkers.push(blob(r, x, z, R, .2)); i++; }
  }
  if (par > 3) for (let i = 0, k = 0; i < 1 + (r() < .6 ? 1 : 0) && k < 20; k++) {
    const R = 5 + r() * 3, p = off(185 + r() * 60 + (par === 5 && r() < .5 ? 130 : 0), (r() < .5 ? -1 : 1) * (wBase + R * .55));
    if (clearB(p[0], p[1], R)) { bunkers.push(blob(r, p[0], p[1], R, .22)); i++; }
  }

  // 격자
  const minZ = Math.floor((Math.min(...line.map(p => p[1])) - 130) / 4) * 4, maxZ = 96;
  const nx = W / CELL + 1, nz = (maxZ - minZ) / CELL + 1, H = new Float32Array(nx * nz);
  const mx1 = W + 1, mz1 = maxZ - minZ + 1, D = new Float32Array(mx1 * mz1), S = new Float32Array(mx1 * mz1);
  const FW = new Float32Array(mx1 * mz1), GR = new Float32Array(mx1 * mz1), BK = new Float32Array(mx1 * mz1);
  const ox = -W / 2, tilt = r() * 6.28, tiltA = .008 + r() * .014, nn = noise;
  const Dn = new Float32Array(mx1 * mz1);
  for (let j = 0; j < mz1; j++) for (let i = 0; i < mx1; i++) {
    const x = ox + i, z = minZ + j, k = j * mx1 + i, q = near(x, z);
    D[k] = q[0]; S[k] = q[1]; Dn[k] = q[3];
    const w = wBase + 3.2 * Math.sin(q[1] * .021 + wPh) + 2.4 * nn(x * .045, z * .045);
    FW[k] = Math.max(Math.min(w - q[0], q[1] - fwStart + 3 * nn(x * .08, 5)), Math.min(4.6 - Math.abs(x - tee.x), 6.4 - Math.abs(z - tee.z)));
    GR[k] = blobSdf(green, x, z);
    let b = -20; for (const B of bunkers) b = Math.max(b, blobSdf(B, x, z)); BK[k] = Math.min(b, -GR[k] - .8);
  }
  const elev = s => 6.2 + 4.2 * th.hills * nn.fbm(s * .0085 + 3, 1.7, 2) * 1.9 * sstep(0, 40, s + 15);
  const baseAt = (x, z, d, s, lat) => {
    const far = sstep(wBase + 4, 95, d);
    let h = elev(s) + (.9 + far * 9) * th.hills * nn.fbm(x * .013 + 40, z * .013, 4) + far * far * 13 * th.hills;
    h += .28 * nn(x * .09, z * .09);
    if (seaSide) { const m = sstep(wBase + 9, wBase + 30 + 8 * nn(z * .03, 2), lat * seaSide + 5 * nn(x * .06, z * .06)); h = lerp(h, -7, m); }
    return Math.max(h, seaSide ? -7 : 1.7);
  };
  const teeH = Math.max(baseAt(tee.x, tee.z, 0, 0, 0), 3) + .9, grH = Math.max(baseAt(green.x, green.z, 0, len, 0), 2.6) + .7;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = ox + i * CELL, z = minZ + j * CELL, k = j * CELL * mx1 + i * CELL;
    let h = baseAt(x, z, D[k], S[k], Dn[k]);
    h = lerp(teeH, h, sstep(5.5, 15, Math.max(Math.abs(x - tee.x), Math.abs(z - tee.z) * .8)));
    const gs = GR[k], gx = x - green.x, gz = z - green.z;
    const gh = grH + tiltA * (gx * Math.cos(tilt) + gz * Math.sin(tilt)) + .16 * nn(gx * .11 + 9, gz * .11);
    h = lerp(h, gh, sstep(-13, -1.5, gs));
    for (const p of ponds) { const d = blobSdf(p, x, z); h = lerp(h, -.6 - 2.2 * sstep(0, 9, d), sstep(-9, 1, d)); }
    const b = BK[k]; if (b > -2) h += b > 0 ? -.95 * sstep(0, 2.8, b) : .28 * sstep(-2, 0, b);
    H[j * nx + i] = h;
  }

  const hole = { seed, par, theme: themeIx, L: Math.round(len), len, line, tee, green, ponds, bunkers, seaSide, fwStart, wBase,
    H, nx, nz, ox, minZ, maxZ, D, FW, GR, BK, mx1, mz1, near, at, trees: [], rocks: [], pin: null, wind: null };
  const samp = (A, x, z) => { const fx = clamp(x - ox, 0, mx1 - 1.001), fz = clamp(z - minZ, 0, mz1 - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * mx1 + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + mx1] * (1 - u) + A[k + mx1 + 1] * u) * v; };
  hole.height = (x, z) => { const fx = clamp((x - ox) / CELL, 0, nx - 1.001), fz = clamp((z - minZ) / CELL, 0, nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + nx] * (1 - u) + H[k + nx + 1] * u) * v; };
  hole.grad = (x, z, o) => { const e = .7; o[0] = (hole.height(x + e, z) - hole.height(x - e, z)) / (2 * e); o[1] = (hole.height(x, z + e) - hole.height(x, z - e)) / (2 * e); return o; };
  hole.dist = (x, z) => samp(D, x, z);
  hole.surface = (x, z) => {
    if (Math.abs(x) > W / 2 - 2 || z > maxZ - 2 || z < minZ + 2 || samp(D, x, z) > 78) return hole.height(x, z) < 0 ? 'water' : 'ob';
    if (hole.height(x, z) < 0) return 'water';
    if (samp(GR, x, z) > 0) return 'green';
    if (samp(BK, x, z) > 0) return 'bunker';
    if (Math.abs(x - tee.x) < 4 && Math.abs(z - tee.z) < 5) return 'tee';
    if (samp(GR, x, z) > -2.2 || samp(FW, x, z) > 0) return 'fairway';
    return samp(FW, x, z) > -9 || samp(GR, x, z) > -12 ? 'rough' : 'deep';
  };
  // 핀: 경사가 완만한 자리
  let best = null, g2 = [0, 0];
  for (let i = 0; i < 24; i++) { const a = r() * 6.28, d = green.r * (.2 + r() * .4), x = green.x + Math.cos(a) * d, z = green.z + Math.sin(a) * d; hole.grad(x, z, g2);
    const sl = Math.hypot(g2[0], g2[1]); if (!best || sl < best.sl) best = { x, z, sl }; if (sl < .022 && i > 3) break; }
  hole.pin = { x: best.x, z: best.z, y: hole.height(best.x, best.z) };
  // 나무 · 바위
  for (let k = 0; k < th.trees * 14 && hole.trees.length < th.trees; k++) {
    const x = ox + 5 + r() * (W - 10), z = minZ + 5 + r() * (maxZ - minZ - 10), d = samp(D, x, z);
    const gap = wBase + 8 + 9 * (nn(x * .03, z * .03 + 50) + .4);
    if (d < gap || samp(GR, x, z) > -15 || hole.height(x, z) < .7 || samp(BK, x, z) > -5) continue;
    if (Math.hypot(x - tee.x, z - tee.z) < 16 || (z > tee.z - 4 && Math.abs(x - tee.x) < 11)) continue;
    if (nn(x * .022 + 7, z * .022) < (th.id === 'desert' ? .05 : -.18) + r() * .3 - .15) continue;
    const s = .75 + r() * .6; if (hole.trees.some(t => Math.abs(t.x - x) < 3.4 && Math.abs(t.z - z) < 3.4)) continue;
    hole.trees.push({ x, z, y: hole.height(x, z), s, k: r(), rot: r() * 6.28 });
  }
  for (let k = 0; k < 500 && hole.rocks.length < (th.id === 'desert' ? 70 : 34); k++) {
    const x = ox + 5 + r() * (W - 10), z = minZ + 5 + r() * (maxZ - minZ - 10), d = samp(D, x, z);
    if (d < wBase + 11 || samp(GR, x, z) > -16 || Math.hypot(x - tee.x, z - tee.z) < 14) continue;
    const y = hole.height(x, z); if (y < -1.5) continue;
    hole.rocks.push({ x, z, y, s: .4 + r() * r() * 1.9, rot: r() * 6.28, k: r() });
  }
  const wa = r() * 6.28, ws = th.wind * (.15 + r() * 1.05); hole.wind = { x: Math.cos(wa) * ws, z: Math.sin(wa) * ws, v: ws };
  return hole;
}

/* ───────── 클럽 ───────── (carry = 평지 · 무풍 · 100% 비행 거리) */
const CLUBS = [
  { id: '1W', name: '드라이버', carry: 225, deg: 12.5, rpm: 2700 },
  { id: '3W', name: '우드', carry: 200, deg: 12.5, rpm: 3500 },
  { id: '4H', name: '하이브리드', carry: 180, deg: 14, rpm: 4400 },
  { id: '5I', name: '5번 아이언', carry: 160, deg: 15.5, rpm: 5300 },
  { id: '7I', name: '7번 아이언', carry: 138, deg: 18.5, rpm: 6700 },
  { id: '9I', name: '9번 아이언', carry: 114, deg: 23.5, rpm: 8200 },
  { id: 'PW', name: '피칭 웨지', carry: 92, deg: 28, rpm: 8800 },
  { id: 'SW', name: '샌드 웨지', carry: 66, deg: 35, rpm: 9000 },
  { id: 'PT', name: '퍼터', putter: true },
];
const LIE = {
  tee: { n: '티', p: 1, spin: 1 }, fairway: { n: '페어웨이', p: 1, spin: 1 }, green: { n: '그린', p: 1, spin: 1 },
  rough: { n: '러프', p: .86, spin: .55 }, deep: { n: '깊은 러프', p: .72, spin: .4 }, bunker: { n: '벙커', p: .62, spin: .7 },
};
const PUTT_RANGES = [3, 6, 12, 24, 40];

/* ───────── 물리 ───────── */
const R = .0213, G = 9.81, KA = .5 * 1.2 * .00143 / .0459, DT = 1 / 120, CUP = .085, MU_GREEN = .07;
const SURF = {   // e 반발 · t 접선 유지 · mu 구름 저항
  green: { e: .78, t: .82, mu: MU_GREEN }, fairway: { e: .8, t: .8, mu: .16 }, tee: { e: .8, t: .8, mu: .16 },
  rough: { e: .5, t: .55, mu: .5 }, deep: { e: .3, t: .4, mu: .9 }, bunker: { e: .1, t: .25, mu: 1.6 }, ob: { e: .4, t: .5, mu: .6 }, water: { e: 0, t: 0, mu: 9 },
};
const FLAT = { height: () => 0, grad: (x, z, o) => { o[0] = o[1] = 0; return o; }, surface: () => 'fairway', trees: [], rocks: [], pin: null, wind: { x: 0, z: 0, v: 0 } };
const _g = [0, 0];

function aero(b, wind) {
  const hf = clamp((b.y - (b.y0 || 0)) / 12, .35, 1.25);           // 높을수록 바람이 셈
  const rx = b.vx - wind.x * hf, ry = b.vy, rz = b.vz - wind.z * hf, v = Math.hypot(rx, ry, rz) + 1e-6;
  const S = Math.min(.5, b.spin * R / v), cl = .54 * Math.pow(S, .4), cd = .235 + .18 * S;
  const hv = Math.hypot(b.vx, b.vz) + 1e-6, fx = b.vx / hv, fz = b.vz / hv, c = Math.cos(b.tilt), s = Math.sin(b.tilt);
  // 회전축 = 오른쪽 · cos + 위 · sin  (tilt>0 왼쪽으로 휨)
  const ax = -fz * c, ay = s, az = fx * c, ux = rx / v, uy = ry / v, uz = rz / v, k = KA * v * v;
  b.vx += (k * (cl * (ay * uz - az * uy) - cd * ux)) * DT;
  b.vy += (k * (cl * (az * ux - ax * uz) - cd * uy) - G) * DT;
  b.vz += (k * (cl * (ax * uy - ay * ux) - cd * uz)) * DT;
  b.spin *= 1 - DT / 22;
}

/* 한 걸음(1/120초). ev(종류, 값) 로 일어난 일을 알림. b.mode: fly · roll · stop · in */
function step(b, hole, wind, ev, trees) {
  const px = b.x, py = b.y, pz = b.z;
  b.t += DT;
  if (b.mode === 'fly') {
    aero(b, wind);
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (trees) hitTrees(b, hole, ev);
    const h = hole.height(b.x, b.z);
    if (hole.pin && b.y - hole.pin.y < 2.1 && b.y >= h && segDist(px, pz, b.x, b.z, hole.pin.x, hole.pin.z) < .035) {
      b.vx *= -.18; b.vz *= -.18; b.vy *= .4; b.x = px; b.z = pz; ev && ev('pin');
    }
    if (b.y <= h + R) {
      const sf = hole.surface(b.x, b.z), sp = Math.hypot(b.vx, b.vy, b.vz);
      if (!b.landed) { b.landed = true; b.lx = b.x; b.lz = b.z; }
      if (sf === 'water') { b.y = h; b.mode = 'stop'; b.end = 'water'; ev && ev('water', sp); return; }
      b.y = h + R;
      hole.grad(b.x, b.z, _g);
      const nl = Math.hypot(_g[0], 1, _g[1]), nX = -_g[0] / nl, nY = 1 / nl, nZ = -_g[1] / nl;
      const vn = b.vx * nX + b.vy * nY + b.vz * nZ;
      if (vn < 0) {
        const q = SURF[sf], sv = Math.min(20, -vn), e = Math.max(.1, .51 - .0375 * sv + .0009 * sv * sv) * q.e;
        let tx = b.vx - vn * nX, ty = b.vy - vn * nY, tz = b.vz - vn * nZ; const tl = Math.hypot(tx, ty, tz) + 1e-6;
        const nt = (tl * 5 / 7 - b.spin * R * 2 / 7) * q.t, f = nt / tl;       // 백스핀이 크면 뒤로 돌아옴
        tx *= f; ty *= f; tz *= f; const vb = -vn * e;
        b.spin *= .3; b.tilt *= .3;
        ev && ev('bounce', sp, sf);
        b.vx = tx + nX * vb; b.vy = ty + nY * vb; b.vz = tz + nZ * vb;
        if (vb < .55) { b.mode = 'roll'; b.vy = 0; }
      }
    }
  } else if (b.mode === 'roll') {
    const sf = hole.surface(b.x, b.z);
    if (sf === 'water') { b.mode = 'stop'; b.end = 'water'; ev && ev('water', 2); return; }
    hole.grad(b.x, b.z, _g);
    let v = Math.hypot(b.vx, b.vz); const mu = SURF[sf].mu, a = G * 5 / 7;
    const ax = -a * _g[0], az = -a * _g[1], fr = mu * G;
    if (v < .06 && Math.hypot(ax, az) <= fr * 1.05) { b.vx = b.vz = 0; b.mode = 'stop'; b.end = sf === 'ob' ? 'ob' : 'rest'; return; }
    b.vx += ax * DT; b.vz += az * DT; v = Math.hypot(b.vx, b.vz) + 1e-9;
    const nv = Math.max(0, v - fr * DT) / v; b.vx *= nv; b.vz *= nv;
    b.x += b.vx * DT; b.z += b.vz * DT;
    const h = hole.height(b.x, b.z) + R, drop = b.y - h;
    if (drop > .05 && v > 4) { b.mode = 'fly'; b.vy = 0; } else b.y = h;
    if (b.t > 40) { b.mode = 'stop'; b.end = 'rest'; }
  }
  if (hole.pin && b.mode !== 'stop' && b.y - hole.pin.y < .16) {
    const d = segDist(px, pz, b.x, b.z, hole.pin.x, hole.pin.z);
    if (d < CUP) {
      const v = Math.hypot(b.vx, b.vz), lim = 2.7 * (1 - .55 * Math.pow(d / CUP, 2));   // 가운데로 갈수록 빨라도 들어감
      if (v < lim) { b.mode = 'in'; b.end = 'in'; b.x = hole.pin.x; b.z = hole.pin.z; b.y = hole.pin.y - .08; ev && ev('in'); }
      else if (!b.lip) { b.lip = 1; const s = ((b.x - hole.pin.x) * b.vz - (b.z - hole.pin.z) * b.vx) > 0 ? 1 : -1, a = s * .5 * d / CUP, c = Math.cos(a), n = Math.sin(a), x = b.vx * c - b.vz * n; b.vz = (b.vx * n + b.vz * c) * .72; b.vx = x * .72; }
    } else if (b.lip === 1) { b.lip = 2; ev && ev('lip'); }     // 컵을 완전히 벗어난 뒤에만 알림(스친 뒤 들어가면 알리지 않음)
  }
}
function segDist(ax, az, bx, bz, px, pz) { const ux = bx - ax, uz = bz - az, l = ux * ux + uz * uz, t = l > 0 ? clamp(((px - ax) * ux + (pz - az) * uz) / l, 0, 1) : 0; return Math.hypot(px - ax - ux * t, pz - az - uz * t); }

function treeShape(themeIx, t) {          // 화면과 같은 치수
  const id = THEMES[themeIx].id, s = t.s;
  if (id === 'alpine') return { h: 13 * s, r: 2.7 * s, lo: 1.8 * s, cone: true, tr: .24 * s };
  if (id === 'desert') return t.k < .55 ? { h: 4.6 * s, r: 0, lo: 9, tr: .3 * s } : { h: 9.4 * s, r: 2.4 * s, lo: 7 * s, tr: .2 * s };
  if (id === 'coast') return { h: 6.4 * s, r: 2.9 * s, lo: 2 * s, tr: .22 * s };
  return { h: 10.5 * s, r: 3.7 * s, lo: 2.8 * s, tr: .28 * s };
}
function hitTrees(b, hole, ev) {
  for (const t of hole.trees) {
    const dx = b.x - t.x, dz = b.z - t.z; if (dx > 5.5 || dx < -5.5 || dz > 5.5 || dz < -5.5) continue;
    const q = t.q || (t.q = treeShape(hole.theme, t)), y = b.y - t.y, d = Math.hypot(dx, dz); if (y > q.h || y < 0) continue;
    if (d < q.tr + R && y < q.h * .8) {
      const nX = dx / (d || 1), nZ = dz / (d || 1), vn = b.vx * nX + b.vz * nZ;
      if (vn < 0) { b.vx = (b.vx - 1.5 * vn * nX) * .55; b.vz = (b.vz - 1.5 * vn * nZ) * .55; b.x = t.x + nX * (q.tr + R + .01); b.z = t.z + nZ * (q.tr + R + .01); b.spin *= .3; ev && ev('trunk'); }
      return;
    }
    const cr = q.cone ? q.r * clamp(1 - (y - q.lo) / (q.h - q.lo), 0, 1) : q.r * Math.sqrt(Math.max(0, 1 - Math.pow((y - (q.h + q.lo) / 2) / ((q.h - q.lo) / 2), 2)));
    if (y > q.lo && d < cr) {
      const v = Math.hypot(b.vx, b.vy, b.vz); b.leaf = (b.leaf || 0) + v * DT;
      const k = Math.exp(-.16 * v * DT); b.vx *= k; b.vy *= k; b.vz *= k;                    // 잎을 지나는 동안 계속 느려짐
      if (b.leaf > .4 && !b.leafEv) { b.leafEv = true; ev && ev('leaf'); }
    }
  }
}

/* 발사 */
function launch(x, y, z, aim, club, speed, o) {
  o = o || {};
  const b = { x, y: y + R, z, y0: y, vx: 0, vy: 0, vz: 0, spin: 0, tilt: 0, t: 0, mode: 'fly', landed: false, end: null };
  const a = aim + (o.yaw || 0), dx = Math.sin(a), dz = -Math.cos(a);
  if (club.putter) { b.mode = 'roll'; b.vx = dx * speed; b.vz = dz * speed; b.landed = true; return b; }
  const el = (club.deg + (o.loft || 0)) * Math.PI / 180;
  b.vx = dx * Math.cos(el) * speed; b.vz = dz * Math.cos(el) * speed; b.vy = Math.sin(el) * speed;
  b.spin = club.rpm * (o.spin == null ? 1 : o.spin) * 2 * Math.PI / 60; b.tilt = o.tilt || 0; return b;
}
function carryOf(club, v) { const b = launch(0, 0, 0, 0, club, v); while (b.mode === 'fly' && !b.landed && b.t < 15) step(b, FLAT, FLAT.wind); return Math.hypot(b.lx || 0, b.lz || 0); }
CLUBS.forEach(c => { if (c.putter) return; c.v = [0];                 // 10% 간격 속도표 → 표시 거리와 실제가 같아짐
  for (let i = 1; i <= 11; i++) { let lo = 2, hi = 90; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; carryOf(c, m) < c.carry * i / 10 ? lo = m : hi = m; } c.v.push((lo + hi) / 2); } });
function speedFor(club, p) { p = clamp(p, 0, 1.1) * 10; const i = Math.min(10, p | 0); return lerp(club.v[i], club.v[i + 1], p - i); }
const puttSpeed = d => Math.sqrt(2 * MU_GREEN * G * d);

/* 힘 비율 → 공. spin 은 -1(탑) ~ 1(백), curve 는 -1(페이드·오른쪽) ~ 1(드로·왼쪽), err 는 임팩트 어긋남(-1 빠름 ~ 1 늦음) */
function shoot(hole, pos, aim, club, p, o) {
  o = o || {}; const e = o.err || 0, y = hole.height(pos.x, pos.z), lie = LIE[hole.surface(pos.x, pos.z)] || LIE.deep;
  if (club.putter) return launch(pos.x, y, pos.z, aim, club, puttSpeed(o.range * p) * (1 - .06 * Math.abs(e)), { yaw: e * .035 });
  const lp = club.id === 'SW' && lie === LIE.bunker ? .9 : lie.p;
  return launch(pos.x, y, pos.z, aim, club, speedFor(club, p * lp * (1 - .12 * Math.abs(e))), {
    yaw: e * .05 - (o.curve || 0) * -.045, tilt: (o.curve || 0) * .2 - e * .3, spin: lie.spin * (1 + (o.spin || 0) * .4), loft: -(o.spin || 0) * -1.2 });
}
function run(b, hole, wind, trees, ev, max) { let n = 0; max = max || 6000; while (b.mode !== 'stop' && b.mode !== 'in' && n++ < max) step(b, hole, wind, ev, trees); return b; }

/* 물에 빠졌을 때: 공이 건너간 마지막 물가에서 핀과 더 가깝지 않게 */
function dropPoint(hole, path, from) {
  for (let i = path.length - 1; i > 0; i--) {
    const p = path[i], s = hole.surface(p[0], p[1]); if (s === 'water' || s === 'ob') continue;
    for (let k = 1.5; k < 16; k += 1) for (const a of [0, .5, -.5, 1, -1, 1.5, -1.5]) {
      const dx = p[0] - hole.pin.x, dz = p[1] - hole.pin.z, t = Math.atan2(dz, dx) + a, x = p[0] + Math.cos(t) * k, z = p[1] + Math.sin(t) * k, q = hole.surface(x, z);
      if ((q === 'fairway' || q === 'rough' || q === 'deep') && hole.height(x, z) > .5 && Math.hypot(...hole.grad(x, z, [0, 0])) < .5) return { x, z };
    } break;
  }
  return { x: from.x, z: from.z };
}

/* 추천: 핀까지 거리로 클럽 고르기 */
function recommend(hole, pos) {
  const d = Math.hypot(hole.pin.x - pos.x, hole.pin.z - pos.z), s = hole.surface(pos.x, pos.z), lie = LIE[s] || LIE.deep;
  if (s === 'green' || (s === 'fairway' && d < 14)) return CLUBS.length - 1;
  if (s === 'bunker' && d < 80) return 7;
  let from = s === 'tee' ? 0 : 1; if (s === 'deep' || s === 'bunker') from = 3; else if (s === 'rough') from = 2;
  for (let i = 7; i > from; i--) if (CLUBS[i].carry * lie.p >= d * .98) return i;
  return from;
}
const rangeFor = d => PUTT_RANGES.find(r => r >= d * 1.25) || 40;

/* 자동 캐디(시험 · 쉬움 모드의 추천 힘) */
function solve(hole, pos, aim, ci, wind, target, opt) {
  const c = CLUBS[ci], T = target || hole.pin, want = Math.hypot(T.x - pos.x, T.z - pos.z); let best = null;
  const range = rangeFor(want);
  for (let p = .08; p <= 1.001; p += c.putter ? .02 : .04) {
    const b = shoot(hole, pos, aim, c, p, Object.assign({ range }, opt)); run(b, hole, wind, false, null, 2600);
    const m = b.end === 'in' ? 0 : Math.hypot(b.x - T.x, b.z - T.z) + (b.end === 'water' || b.end === 'ob' ? 60 : 0);
    if (!best || m < best.m) best = { p, m, x: b.x, z: b.z, end: b.end };
  }
  return best;
}
/* 퍼트 경사 읽기: 핀을 똑바로 겨눠 핀을 30cm 지나갈 세기로 굴렸을 때 핀 옆으로 벗어나는 거리(m, + 오른쪽)와 높이 차 */
function breakAt(hole, pos) {
  const P = hole.pin, dx = P.x - pos.x, dz = P.z - pos.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, H = Object.create(hole, { pin: { value: null } }), aim = Math.atan2(dx, -dz), PT = CLUBS[CLUBS.length - 1], w = { x: 0, z: 0 };
  const go = v => { const b = launch(pos.x, hole.height(pos.x, pos.z), pos.z, aim, PT, v); let off = null, far = 0, n = 0; while (b.mode !== 'stop' && n++ < 2600) { step(b, H, w, null, false); const s = (b.x - pos.x) * ux + (b.z - pos.z) * uz; far = Math.max(far, s); if (off == null && s >= d) off = (b.x - pos.x) * -uz + (b.z - pos.z) * ux; } return { off, far }; };
  let lo = .2, hi = puttSpeed(d) * 2.2 + 1, r = null; for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2, q = go(m); if (q.far < d + .3) lo = m; else { hi = m; r = q; } }
  return { d, off: r && r.off != null ? r.off : 0, up: P.y - hole.height(pos.x, pos.z), v: hi, flat: hi * hi / (2 * MU_GREEN * G) };
}
root.GolfCore = { breakAt, clamp, lerp, sstep, rng, makeNoise, THEMES, CLUBS, LIE, PUTT_RANGES, DT, R, CUP, W, CELL, makeRound, makeHole, step, run, shoot, launch, dropPoint, recommend, rangeFor, solve, treeShape, carryOf, speedFor, FLAT };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.GolfCore;
