/* rank.js — 온라인 순위 (Firebase Firestore REST). 순위를 보거나 올릴 때만 인터넷에 접속 */
(function () {
'use strict';
const BASE = 'https://firestore.googleapis.com/v1/projects/golf-70cfb/databases/(default)/documents';
/* board(순위판 이름): '9-1' = 9홀 보통, '3-0' = 3홀 쉬움, 'day261225-1' = 오늘의 코스 보통 */
const board = (mode, holes, lv, seed) => mode === 'd' ? `day${String(seed).padStart(6, '0')}-${lv}` : `${holes}-${lv}`;
async function call(url, body) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
  try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
const int = v => ({ integerValue: String(v) });
/* e = { n 닉네임, d 파 대비, t 총타수, h 홀 수, lv 난이도, s 코스 번호 } */
const post = (b, e) => window.GolfNet && GolfNet.secure ? GolfNet.score(b, { n: e.n, d: e.d, t: e.t, h: e.h, lv: e.lv, s: e.s }) : call(`${BASE}/rk/${b}/s`, { fields: { n: { stringValue: e.n }, d: int(e.d), t: int(e.t), h: int(e.h), lv: int(e.lv), s: int(e.s) } });
async function top(b) {
  const j = await call(`${BASE}/rk/${b}:runQuery`, { structuredQuery: { from: [{ collectionId: 's' }], orderBy: [{ field: { fieldPath: 'd' }, direction: 'ASCENDING' }], limit: 20 } });
  const H = b.startsWith('day') || b[0] === '3' ? 3 : 9, ok = (d, t) => Number.isInteger(t) && t >= (H === 3 ? 5 : 16) && t <= H * 13 && t - d === H * 4;   // 나올 수 없는 점수는 보여 주지 않음
  const seen = new Set(), out = [];
  for (const x of j) { const f = x.document && x.document.fields; if (!f) continue; const n = String((f.n && f.n.stringValue) || ''), d = Number(f.d && f.d.integerValue), t = Number(f.t && f.t.integerValue); if (!n || seen.has(n) || !ok(d, t)) continue; seen.add(n); out.push({ n, d, t }); if (out.length === 10) break; }
  return out;
}
window.GolfRank = { board, post, top };
})();
