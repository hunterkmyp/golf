/* goals.js — 도전 과제와 꾸미기(공 색 · 공 꼬리 색 · 옷 색). 이 기기에만 저장되고 능력에는 영향이 없음 */
(function () {
'use strict';
const A = [   // k 이름표 · n 제목 · t 조건 · r [종류, 번호]
  { k: 'round', n: '첫 라운드', t: '라운드를 끝까지 치기', r: ['ball', 1] },
  { k: 'birdie', n: '첫 버디', t: '버디 이상 하기', r: ['ball', 2] },
  { k: 'pf3', n: '백발백중', t: '퍼펙트 3번 연속', r: ['ball', 3] },
  { k: 'win', n: '첫 승리', t: '실시간 대결에서 1등', r: ['ball', 4] },
  { k: 'pro', n: '프로 데뷔', t: '프로 난이도로 라운드 끝내기', r: ['ball', 5] },
  { k: 'pf10', n: '손맛', t: '퍼펙트 모두 10번', r: ['trail', 1], m: 10 },
  { k: 'long', n: '장타자', t: '티샷 235m 넘기기', r: ['trail', 2] },
  { k: 'tour', n: '코스 여행', t: '네 가지 풍경에서 모두 라운드 끝내기', r: ['trail', 3], m: 4 },
  { k: 'putt', n: '긴 퍼트', t: '6m 넘는 퍼트 넣기', r: ['wear', 1] },
  { k: 'chip', n: '칩인', t: '그린 밖에서 바로 넣기', r: ['wear', 2] },
  { k: 'under', n: '언더파', t: '라운드를 언더파로 끝내기', r: ['wear', 3] },
  { k: 'eagle', n: '이글', t: '이글 이상 하기', r: ['wear', 4] },
  { k: 'putter', n: '퍼팅 달인', t: '퍼팅 도전에서 8번 성공', r: ['trail', 4] },
  { k: 'cpu', n: '고수 잡기', t: '컴퓨터 고수를 이기기', r: ['ball', 7] },
  { k: 'ghost', n: '고스트 사냥', t: '고스트를 이기기', r: ['trail', 5] },
  { k: 'days', n: '개근상', t: '오늘의 코스 3일 연속', r: ['ball', 6] },
];
const LOOK = {
  ball: ['공 색', [['기본', '#ffffff'], ['노랑', '#ffe14a'], ['분홍', '#ff8fc0'], ['금색', '#ffb52e'], ['하늘', '#6cc8ff'], ['검정', '#3a3f4a'], ['민트', '#7df0c8'], ['보라', '#b184ff']]],
  trail: ['공 꼬리', [['기본', '#fff3c4'], ['하늘', '#7fd4ff'], ['불꽃', '#ff9040'], ['새싹', '#9cf07a'], ['보라', '#c79bff'], ['분홍', '#ff9fcf']]],
  wear: ['옷 색', [['기본', '#ffffff'], ['민트', '#a5ecd2'], ['라벤더', '#cdb8ff'], ['코랄', '#ffb0a0'], ['하늘', '#a8d4ff']]],
};
/* 센 것 합치기: 풍경은 서로 다른 것을 모두, 횟수는 많은 쪽 */
const join = (a, b) => { for (const k in b || {}) { const x = a[k] || [], y = b[k]; a[k] = k === 'tour' ? [...new Set([...x, ...y])] : y.length > x.length ? y.slice() : x; } return a; };
window.GolfGoals = function (store) {
  const S = Object.assign({ on: {}, n: {}, use: { ball: 0, trail: 0, wear: 0 } }, store.get('goals', {})), fresh = [];
  /* 창을 두 개 켜면 다른 창이 달성한 것이 있을 수 있으므로, 쓰기 전에 저장소의 값과 합침 */
  const pull = () => { const q = store.get('goals', {}); Object.assign(S.on, q.on); join(S.n, q.n); return q; }, save = () => { pull(); store.set('goals', S); };
  const has = (t, i) => !i || A.some(a => a.r[0] === t && a.r[1] === i && S.on[a.k]);
  return { A, LOOK, S, has, load() { pull(); },
    got(k) { const a = A.find(x => x.k === k); if (!a || S.on[k]) return; S.on[k] = 1; fresh.push(a); save(); },
    count(k, v) { const a = A.find(x => x.k === k); if (S.on[k]) return; const s = S.n[k] || (S.n[k] = []); if (v == null) s.push(1); else if (!s.includes(v)) s.push(v); save(); if (S.n[k].length >= a.m) this.got(k); },
    take() { return fresh.splice(0); }, color(t) { return LOOK[t][1][has(t, S.use[t]) ? S.use[t] : 0][1]; },
    look: () => ['ball', 'wear', 'trail'].map(t => has(t, S.use[t]) ? S.use[t] : 0),
    use(t, i) { if (LOOK[t] && LOOK[t][1][i] && has(t, i)) { S.use[t] = i; save(); return true; } return false; },
    html() { const n = A.filter(a => S.on[a.k]).length; return `<header><h2>도전 과제</h2><p>${n} / ${A.length} 달성 · 달성하면 색이 열려요</p></header><main id="goals"><div class="looks">${Object.entries(LOOK).map(([t, [name, L]]) => `<div><span>${name}</span><p>${L.map(([q, c], i) => `<button data-g="${t}:${i}" class="${S.use[t] === i ? 'on' : ''}" ${has(t, i) ? '' : 'disabled'} aria-label="${name} ${q}${has(t, i) ? '' : ' 잠김'}"><i style="background:${c}"></i></button>`).join('')}</p></div>`).join('')}</div><ul class="goals">${A.map(a => `<li class="${S.on[a.k] ? 'on' : ''}"><i style="background:${LOOK[a.r[0]][1][a.r[1]][1]}"></i><b>${a.n}</b><span>${a.t}${a.m && !S.on[a.k] ? ` (${(S.n[a.k] || []).length}/${a.m})` : ''}</span><em>${S.on[a.k] ? '달성' : LOOK[a.r[0]][0] + ' ' + LOOK[a.r[0]][1][a.r[1]][0]}</em></li>`).join('')}</ul><div class="btns"><button class="btn main" data-a="titlemenu">확인</button></div></main>`; } };
};
window.GolfGoals.A = A; window.GolfGoals.join = join;
window.GolfGoals.hex = (t, i) => { const c = LOOK[t][1][i]; return c ? c[1] : LOOK[t][1][0][1]; };   // 상대가 보낸 번호 → 색
})();
