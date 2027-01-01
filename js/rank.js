/* rank.js — 온라인 순위 (Firebase Firestore REST). 순위를 보거나 올릴 때만 인터넷에 접속 */
(function () {
'use strict';
const BASE = 'https://firestore.googleapis.com/v1/projects/golf-70cfb/databases/(default)/documents';
/* board(순위판 이름): '9-1' = 9홀 보통, 'day270101-1' = 오늘의 코스 보통, 'wk2974-1' = 주간 대회 보통, 'pt-1' = 퍼팅 도전 보통 */
const board = (mode, holes, lv, seed) => mode === 'q' ? `pt-${lv}` : mode === 'w' ? `wk${seed}-${lv}` : mode === 'd' ? `day${String(seed).padStart(6, '0')}-${lv}` : `${holes}-${lv}`;
const path = b => b.startsWith('pt-') ? ['pt', b.slice(3)] : ['rk', b];
async function call(url, body) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
  try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
/* e = { n 닉네임, d 파 대비, t 총타수, h 홀 수, lv 난이도, s 코스 번호, r 샷 기록 } · 퍼팅은 { n, q 성공 수, lv, s }. 올린 문서 주소를 돌려줌 */
const post = (b, e) => GolfNet.score(...path(b), e);
async function top(b) {
  const [c, k] = path(b), pt = c === 'pt', j = await call(`${BASE}/${c}/${k}:runQuery`, { structuredQuery: { from: [{ collectionId: 's' }], orderBy: [{ field: { fieldPath: pt ? 'q' : 'd' }, direction: pt ? 'DESCENDING' : 'ASCENDING' }], limit: 20 } });
  const H = b.startsWith('day') || b[0] === '3' ? 3 : 9, ok = (d, t) => Number.isInteger(t) && t >= (H === 3 ? 5 : 16) && t <= H * 13 && t - d === H * 4;   // 나올 수 없는 점수는 보여 주지 않음
  const seen = new Set(), out = [], I = v => Number(v && v.integerValue);
  for (const x of j) { const f = x.document && x.document.fields; if (!f) continue; const n = String((f.n && f.n.stringValue) || '').slice(0, 12), d = I(f.d), t = I(f.t), q = I(f.q), s = I(f.s); if (!n || seen.has(n) || (pt ? !(q >= 1 && q <= 200) : !ok(d, t))) continue; seen.add(n);
    const r = f.r && typeof f.r.stringValue === 'string' ? /^([0-7])~([\w.-]+)$/.exec(f.r.stringValue) : null, log = r && GolfLog.dec(r[2], H); out.push({ n: GolfName.show(n), d, t, q, s, h: H, lv: I(f.lv), id: x.document.name.split('/documents/')[1], fit: r ? +r[1] : 0, log: log && log.reduce((a, h) => a + h.s, 0) === t && s > 0 ? log : null }); if (out.length === 10) break; }
  return out;
}
window.GolfRank = { board, post, top };
})();
