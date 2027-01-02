/* book.js — 저장값 검사 · 누적 통계 · 기록 내보내기와 가져오기 · 오늘 날짜(한국 시각) */
(function () {
'use strict';
const int = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d, num = (v, a, b, d) => typeof v === 'number' && isFinite(v) && v >= a && v <= b ? v : d, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const OPT = { level: [0, 1, 2], vol: [0, .35, .8, 1.3], gfx: [0, 1], full: [0, 1], inv: [0, 1], mus: [0, .25, .5, .85], fit: [-1, 0, 1, 2, 3, 4, 5, 6, 7] };
const TOT = ['r', 'h', 'hio', 'eg', 'bd', 'pr', 'putts', 'fw', 'fwN', 'gir', 'pf', 'long'], ST = ['long', 'putts', 'gir', 'fw', 'fwN', 'pf'];
const pick = (o, ks) => { o = obj(o); const q = {}; for (const k of ks) q[k] = int(o[k], 0, 1e7, 0); return q; };
/* 저장소의 값은 누구나 고칠 수 있으므로 모양이 맞는 것만 받음. 못 쓰는 값이면 null */
/* 저장해 둔 상대(컴퓨터 · 고스트). 홀 수가 맞지 않으면 버림 */
function rival(v, n, ix) { v = obj(v); if (!['cpu', 'ghost'].includes(v.kind) || typeof v.n !== 'string' || !v.n) return null; const g = v.kind === 'ghost', done = g ? n : ix, h = done ? GolfLog.dec(v.log, done) : []; return h && Object.assign({ kind: v.kind, n: v.n.slice(0, 20), fit: int(v.fit, 0, 7, 0), lv: int(v.lv, 0, 2, 0) }, g ? { holes: h } : { done: h }); }
const CHECK = {
  opt(v) { v = obj(v); const q = {}; for (const k in OPT) if (OPT[k].includes(v[k])) q[k] = v[k]; return q; },
  save(v) { v = obj(v); const n = v.n, ix = int(v.ix, 0, n - 1, -1); if (![3, 9].includes(n) || !int(v.seed, 1, 999999, 0) || ![0, 1, 2].includes(v.level) || !['n', 's', 'd', 'w'].includes(v.mode) || ix < 0 || !Array.isArray(v.scores) || v.scores.length !== ix || v.scores.some(s => !int(s, 1, 13, 0))) return null;
    const p = obj(v.pos), ok = num(p.x, -200, 200, null) != null && num(p.z, -900, 900, null) != null; return { seed: v.seed, n, mode: v.mode, level: v.level, ix, scores: v.scores.slice(), stats: pick(v.stats, ST), strokes: ok ? int(v.strokes, 0, 20, 0) : 0, putts: ok ? int(v.putts, 0, 20, 0) : 0, pos: ok ? { x: p.x, z: p.z } : null, log: typeof v.log === 'string' && v.log.length < 2700 && /^[\w.-]*$/.test(v.log) ? v.log : '', rv: rival(v.rv, n, ix), pend: ok && Array.isArray(v.pend) && v.pend.length === 10 && v.pend.every(x => typeof x === 'number' && Math.abs(x) < 1000) && int(v.pend[3], 0, 8, -1) >= 0 ? v.pend.slice() : undefined }; },
  rec(v) { return Array.isArray(v) ? v.map(obj).filter(e => [3, 9].includes(e.n) && int(e.t, e.n === 3 ? 5 : 16, e.n * 13, 0) && e.d === e.t - e.n * 4 && int(e.seed, 1, 999999, 0) && [0, 1, 2].includes(e.lv) && ['n', 's', 'd', 'w'].includes(e.mode) && int(e.day, 20200101, 21001231, 0)).map(({ d, t, n, seed, lv, mode, day }) => ({ d, t, n, seed, lv, mode, day })).slice(0, 60) : []; },
  goals(v) { v = obj(v); const on = obj(v.on), n = obj(v.n), u = obj(v.use), q = { on: {}, n: {}, use: {} }; for (const a of GolfGoals.A) { if (on[a.k] === 1) q.on[a.k] = 1; if (a.m && Array.isArray(n[a.k])) q.n[a.k] = n[a.k].filter(x => int(x, 0, 99, -1) >= 0).slice(0, a.m); } for (const t of ['ball', 'trail', 'wear']) q.use[t] = int(u[t], 0, 20, 0); return q; },
  tot: v => pick(v, TOT), putt: v => ({ b: int(obj(v).b, 0, 999, 0) }), days(v) { v = obj(v); return { last: int(v.last, 0, 21001231, 0), n: int(v.n, 0, 9999, 0), b: int(v.b, 0, 9999, 0) }; },
  bat(v) { v = obj(v); const n = int(v.n, 0, 1e6, 0); return { n, w: int(v.w, 0, n, 0) }; }, room(v) { v = obj(v); return { c: v.c === 9 ? 9 : 3, l: int(v.l, 0, 2, 1) }; },
  nick: v => typeof v === 'string' ? v.slice(0, 12) : '', learned: v => v ? 1 : 0,
  mine: v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && /^(rk|pt)\/[\w-]{1,20}\/s\/[A-Za-z0-9]{10,40}$/.test(x)).slice(-60) : [],
};
/* 닉네임 거르기: 띄어쓰기 · 기호 · 숫자를 빼고, 영어는 비슷한 모양의 숫자를 글자로 바꿔 살핌 */
const KO = ['씨발', '시발', '씨팔', '시팔', '씹', '쉬발', '병신', '븅신', '개새', '새끼', '좆', '좃', '존나', '보지', '자지', '섹스', '창녀', '창놈', '걸레년', '미친년', '미친놈', '썅', '느금', '니애미', '니미럴', '엠창', '애미', '강간', '자살', '야동', 'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅈㄴ', 'ㅄ'], EN = ['fuck', 'shit', 'bitch', 'cunt', 'nigg', 'faggot', 'pussy', 'dick', 'whore', 'slut', 'rape', 'porn', 'sibal', 'hitler'], FINE = ['새끼손', '존나단', '시발점', '시발역', '자지러', '보지마', '보지않', '씹는', 'grape', 'drape', 'dickens', 'scunthorpe'];
function bad(n) { let k = String(n).normalize('NFC').toLowerCase().replace(/[^가-힣ㄱ-ㅎ]/g, ''), e = String(n).normalize('NFKC').toLowerCase().replace(/[013457@$!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' }[c])).replace(/[^a-z]/g, ''); for (const f of FINE) { k = k.split(f).join(' '); e = e.split(f).join(' '); } return KO.some(w => k.includes(w)) || EN.some(w => e.includes(w)); }
const ymd = t => { const d = new Date(t + 9 * 36e5); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
window.GolfName = { bad, show: n => bad(n) ? '골퍼' : n };
window.GolfBook = function (store) {
  for (const k in CHECK) { if (k === 'save') continue; const v = store.get(k); if (v == null) continue; const q = CHECK[k](v); if (q == null) store.del(k); else if (JSON.stringify(q) !== JSON.stringify(v)) store.set(k, q); }
  const B = { save: () => CHECK.save(store.get('save')), bad, week: () => Math.floor((Date.now() + 9 * 36e5 - 4 * 864e5) / 6048e5), today: () => ymd(Date.now()), yesterday: () => ymd(Date.now() - 864e5),
    /* 라운드 하나를 통계에 더함 */
    add(r, scores, s) { const t = CHECK.tot(store.get('tot')); t.r++; t.h += scores.length; scores.forEach((n, i) => { const d = n - r.pars[i]; if (n === 1) t.hio++; if (d <= -2) t.eg++; else if (d === -1) t.bd++; else if (d === 0) t.pr++; }); for (const k of ['putts', 'fw', 'fwN', 'gir', 'pf']) t[k] += s[k] || 0; t.long = Math.max(t.long, s.long || 0); store.set('tot', t); },
    /* 오늘의 코스를 며칠째 이어 쳤는지. 자정을 넘겨 끝내도 그 코스의 날짜로 셈 */
    daily(seed) { const d = CHECK.days(store.get('days')), t = 20000000 + seed, was = ymd(Date.UTC(Math.floor(t / 1e4), Math.floor(t / 100) % 100 - 1, t % 100) - 33 * 36e5); if (t > d.last) { d.n = d.last === was ? d.n + 1 : 1; d.last = t; d.b = Math.max(d.b, d.n); store.set('days', d); } return d; },
    streak() { const d = CHECK.days(store.get('days')); return d.last === B.today() || d.last === B.yesterday() ? d.n : 0; },
    pack() { const o = { app: 'birdie-breeze', v: 1 }; for (const k of ['rec', 'goals', 'tot', 'putt', 'days']) o[k] = CHECK[k](store.get(k)); return JSON.stringify(o); },
    /* 가져오기: 지우지 않고 합침. 같은 기록은 한 번만, 숫자는 큰 쪽 */
    merge(text) { let o; try { o = JSON.parse(text); } catch (e) { return false; } o = obj(o); if (o.app !== 'birdie-breeze' || text.length > 2e5) return false;
      const seen = new Set(), rec = [...CHECK.rec(store.get('rec')), ...CHECK.rec(o.rec)].filter(e => { const k = JSON.stringify(e); return !seen.has(k) && seen.add(k); }).sort((a, b) => a.d - b.d).slice(0, 60); store.set('rec', rec);
      const g = CHECK.goals(store.get('goals')), h = CHECK.goals(o.goals); Object.assign(g.on, h.on); GolfGoals.join(g.n, h.n); for (const a of GolfGoals.A) if (a.m && (g.n[a.k] || []).length >= a.m) g.on[a.k] = 1; store.set('goals', g);
      const a = CHECK.tot(store.get('tot')), b = CHECK.tot(o.tot); store.set('tot', b.h > a.h ? Object.assign(b, { long: Math.max(a.long, b.long) }) : Object.assign(a, { long: Math.max(a.long, b.long) })); store.set('putt', { b: Math.max(CHECK.putt(store.get('putt')).b, CHECK.putt(o.putt).b) }); const d = CHECK.days(store.get('days')), e = CHECK.days(o.days); store.set('days', Object.assign(e.last > d.last ? e : d, { b: Math.max(d.b, e.b) })); return true; },
    html(diff, LV) { const t = CHECK.tot(store.get('tot')), rec = CHECK.rec(store.get('rec')), d = CHECK.days(store.get('days')), pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '-', L = rec.slice().sort((a, b) => b.day - a.day).slice(0, 8), cell = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`, date = v => `${Math.floor(v / 100) % 100}월 ${v % 100}일`;
      return `<header><h2>내 기록</h2><p>이 기기에만 저장돼요</p></header><main class="book"><dl>${cell('끝낸 라운드', t.r)}${cell('홀인원', t.hio)}${cell('이글 이상', t.eg)}${cell('버디', t.bd)}${cell('파', t.pr)}${cell('퍼펙트', t.pf)}${cell('홀당 퍼트', t.h ? (t.putts / t.h).toFixed(1) : '-')}${cell('페어웨이', pc(t.fw, t.fwN))}${cell('제때 그린', pc(t.gir, t.h))}${cell('최장 티샷', t.long + 'm')}${cell('퍼팅 도전', CHECK.putt(store.get('putt')).b + '번')}${cell('오늘의 코스', `최고 ${d.b}일 연속`)}</dl>${t.r ? '' : '<p class="note">통계는 지금부터 끝내는 라운드로 쌓여요.</p>'}${L.length ? `<h3>최근 기록</h3><ul>${L.map(e => `<li><span>${date(e.day)}</span><b>${e.mode === 'd' ? '오늘의 코스' : e.mode === 'w' ? '주간 대회' : `${e.n}홀`} · ${LV[e.lv]}</b><em>${e.t}타 ${diff(e.d)}</em></li>`).join('')}</ul>` : ''}<h3>다른 기기로 옮기기</h3><p class="note" id="bkMsg">내보낸 파일을 다른 기기에서 가져오면 기록과 도전 과제가 합쳐져요.</p><input type="file" id="bkFile" accept=".json,application/json" hidden><div class="btns"><button class="btn" data-a="bkout">내보내기</button><button class="btn" data-a="bkin">가져오기</button><button class="btn main" data-a="titlemenu">확인</button></div></main>`; } };
  return B;
};
})();
